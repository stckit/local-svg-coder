import { ApiError, createProviderStore, publicProvider } from './providers.mjs';
import { parseReferenceImage } from './reference-image.mjs';
import { callModel } from './model-client.mjs';

const maxRequestBytes = 3 * 1024 * 1024;

export function localHost(req, port) {
  return req.headers.host === `127.0.0.1:${port}` || req.headers.host === `localhost:${port}`;
}

function send(res, status, data) {
  if (res.destroyed) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(data));
}

async function json(req) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new ApiError(415, '请求须使用 JSON。');
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > maxRequestBytes) {
      req.resume();
      throw new ApiError(413, '发送内容超过 3 MiB，请缩小 SVG 或减少一同发送的内容。');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(400, '请求 JSON 无法解析。');
  }
}

export function createApi({ port, store = createProviderStore() }) {
  return async (req, res, next) => {
    const path = req.url?.split('?')[0];
    if (!path?.startsWith('/api/')) return next();
    try {
      const origin = `http://${req.headers.host}`;
      const fetchSite = req.headers['sec-fetch-site'];
      if (!localHost(req, port) || (fetchSite && fetchSite !== 'same-origin') ||
        (req.headers.origin && req.headers.origin !== origin) ||
        (req.method !== 'GET' && req.headers.origin !== origin)) {
        throw new ApiError(403, '请通过本地工作台访问接口。');
      }
      if (path === '/api/providers') {
        if (req.method === 'GET') return send(res, 200, (await store.list()).map(publicProvider));
        if (req.method === 'POST') return send(res, 201, await store.save(await json(req)));
      }
      const entry = /^\/api\/providers\/([a-f0-9-]+)$/.exec(path);
      if (entry && req.method === 'PUT') return send(res, 200, await store.save(await json(req), entry[1]));
      if (entry && req.method === 'DELETE') {
        await store.remove(entry[1]);
        return send(res, 200, {});
      }
      if ((path === '/api/generate' || path === '/api/test') && req.method === 'POST') {
        const test = path === '/api/test';
        const input = await json(req);
        const provider = (await store.list()).find(({ id }) => id === input?.providerId);
        if (!provider) throw new ApiError(404, '请选择已保存的模型配置。');
        if (provider.baseUrl !== input.baseUrl || provider.protocol !== input.protocol || provider.model !== input.model) {
          throw new ApiError(409, '模型配置已更新。请刷新页面，确认当前模型后重新发送。');
        }
        if (!test && (typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > 16_000 ||
          (input.svg !== undefined && typeof input.svg !== 'string'))) {
          throw new ApiError(400, '请输入有效的编辑指令，最多 16,000 个字符。');
        }
        const image = test ? undefined : parseReferenceImage(input.image, provider);
        const controller = new AbortController();
        res.once('close', () => controller.abort());
        const text = await callModel(provider, { prompt: input.prompt, svg: test ? undefined : input.svg, image, test, signal: controller.signal });
        return send(res, 200, test ? { ok: true } : { text });
      }
      throw new ApiError(404, '接口不存在。');
    } catch (error) {
      if (error instanceof ApiError) return send(res, error.status, { error: error.message });
      send(res, 500, { error: '本地配置无法读取或保存，请检查数据目录和文件权限。' });
    }
  };
}

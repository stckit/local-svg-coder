import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultPath = fileURLToPath(new URL('../../.local/providers.json', import.meta.url));

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function publicProvider({ apiKey, ...provider }) {
  return { ...provider, supportsImages: provider.supportsImages === true, hasKey: Boolean(apiKey) };
}

function field(value, label, max, required = true) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new ApiError(400, `请填写有效的${label}。`);
  }
  return value.trim();
}

function baseUrl(value) {
  let url;
  try {
    url = new URL(field(value, 'API 地址', 2048));
  } catch {
    throw new ApiError(400, '请输入完整的 HTTP 或 HTTPS API 地址。');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new ApiError(400, 'API 地址应使用 HTTP 或 HTTPS，且省略凭据、查询参数和片段。');
  }
  return url.href.replace(/\/+$/, '');
}

function validateProvider(input, previous) {
  if (!input || !['openai', 'anthropic'].includes(input.protocol)) {
    throw new ApiError(400, '请选择支持的 API 协议。');
  }
  const name = field(input.name, '配置名称', 100);
  const model = field(input.model, '模型 ID', 300);
  const url = baseUrl(input.baseUrl);
  const sameEndpoint = previous?.baseUrl === url && previous.protocol === input.protocol;
  const apiKey = input.apiKey === undefined
    ? (sameEndpoint ? previous.apiKey : '')
    : field(input.apiKey, 'API 密钥', 4096, false);
  if (/[^\x21-\x7e]/.test(apiKey)) throw new ApiError(400, 'API 密钥包含无效字符。');
  if (input.supportsImages !== undefined && typeof input.supportsImages !== 'boolean') {
    throw new ApiError(400, '图像输入设置无效。');
  }
  const supportsImages = input.supportsImages ?? (previous?.supportsImages === true);
  return { id: previous?.id ?? randomUUID(), name, model, baseUrl: url, apiKey, protocol: input.protocol, supportsImages };
}

export function createProviderStore(path = resolve(process.env.EDITSVG_DATA_DIR || dirname(defaultPath), 'providers.json')) {
  let pendingWrite = Promise.resolve();

  async function list() {
    try {
      const data = JSON.parse(await readFile(path, 'utf8'));
      if (data.version !== 1 || !Array.isArray(data.providers)) throw new Error('Unexpected storage format');
      return data.providers;
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  function update(apply) {
    const operation = pendingWrite.then(async () => {
      const providers = await list();
      const result = apply(providers);
      await mkdir(dirname(path), { recursive: true, mode: 0o700 });
      const temporary = `${path}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporary, JSON.stringify({ version: 1, providers }, null, 2), { mode: 0o600, flag: 'wx' });
        await rename(temporary, path);
      } finally {
        await rm(temporary, { force: true });
      }
      return result;
    });
    pendingWrite = operation.catch(() => {});
    return operation;
  }

  return {
    list,
    save(input, id) {
      return update((providers) => {
        const index = id ? providers.findIndex((entry) => entry.id === id) : providers.length;
        if (index < 0) throw new ApiError(404, '模型配置已删除。');
        if (index >= 50) throw new ApiError(400, '最多可保存 50 个模型配置。');
        const provider = validateProvider(input, providers[index]);
        providers[index] = provider;
        return publicProvider(provider);
      });
    },
    remove(id) {
      return update((providers) => {
        const index = providers.findIndex((entry) => entry.id === id);
        if (index < 0) throw new ApiError(404, '模型配置已删除。');
        providers.splice(index, 1);
      });
    },
  };
}

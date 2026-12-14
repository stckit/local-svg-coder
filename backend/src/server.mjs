import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { createApi, localHost } from './api.mjs';
import { contentSecurityPolicy, host, port } from './local-config.mjs';

const dist = new URL('../../frontend/dist/', import.meta.url);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

async function staticFile(req, res) {
  const path = req.url.split('?')[0];
  const isAsset = /^\/assets\/[\w.-]+$/.test(path);
  const file = path === '/' ? 'index.html' : path === '/editsvgcode-logo.svg' || isAsset ? path.slice(1) : null;
  if (!file || !['GET', 'HEAD'].includes(req.method) || !types[extname(file)]) {
    res.writeHead(404).end();
    return;
  }
  const url = new URL(file, dist);
  const info = await stat(url).catch(() => null);
  if (!info?.isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': types[extname(file)],
    'Content-Length': info.size,
    'Content-Security-Policy': contentSecurityPolicy(),
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(url).on('error', () => res.destroy()).pipe(res);
}

const build = await stat(new URL('index.html', dist)).catch(() => null);
if (!build?.isFile()) {
  console.error('前端尚未构建，请先运行 npm run build。');
  process.exit(1);
}

const api = createApi({ port });
const server = createServer((req, res) => {
  if (!localHost(req, port)) return res.writeHead(403).end();
  void api(req, res, () => staticFile(req, res)).catch(() => {
    if (res.headersSent) res.destroy();
    else res.writeHead(500).end();
  });
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? `端口 ${port} 正在使用，请关闭占用程序或指定 EDITSVG_PORT。`
    : `本地服务器启动失败（${error.code || '未知错误'}）。`);
  process.exitCode = 1;
});

function close(signal) {
  server.close((error) => {
    if (error) {
      console.error(`关闭本地服务器失败（${error.code || '未知错误'}）。`);
      process.exitCode = 1;
    }
    process.exit(error ? 1 : 0);
  });
  setTimeout(() => process.exit(0), 2_000).unref();
  if (signal) console.log(`正在停止本地服务器（${signal}）。`);
}

process.once('SIGINT', () => close('SIGINT'));
process.once('SIGTERM', () => close('SIGTERM'));
process.once('SIGHUP', () => close('SIGHUP'));
server.listen(port, host, () => console.log(`Local SVG Coder · http://${host}:${port}`));

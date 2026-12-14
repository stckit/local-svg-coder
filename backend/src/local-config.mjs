export const port = Number(process.env.EDITSVG_PORT || 4173);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('EDITSVG_PORT 必须是 1024 至 65535 之间的整数。');
}

export const host = '127.0.0.1';

export function contentSecurityPolicy(development = false) {
  const connect = development ? `'self' ws://127.0.0.1:${port} ws://localhost:${port}` : "'self'";
  return [
    "default-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
    development ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "worker-src 'self' blob:",
    `connect-src ${connect}`,
  ].join('; ');
}

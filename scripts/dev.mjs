import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findAvailablePort } from './find-port.mjs';

const host = '127.0.0.1';
const requestedPort = process.env.EDITSVG_PORT;
const port = requestedPort ? Number(requestedPort) : await findAvailablePort({ host });

if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('EDITSVG_PORT 必须是 1024 至 65535 之间的整数。');
}

const child = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev', '-w', '@editsvgcode/frontend'], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  env: { ...process.env, EDITSVG_PORT: String(port) },
  stdio: 'inherit',
});

let stopping = false;
function stop(signal) {
  if (stopping) return;
  stopping = true;
  child.kill(signal);
}

process.once('SIGINT', () => stop('SIGINT'));
process.once('SIGTERM', () => stop('SIGTERM'));
process.once('SIGHUP', () => stop('SIGHUP'));

child.once('exit', (code, signal) => {
  process.removeAllListeners('SIGINT');
  process.removeAllListeners('SIGTERM');
  process.removeAllListeners('SIGHUP');
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});


import net from 'node:net';

const DEFAULT_MIN_PORT = 41000;
const DEFAULT_MAX_PORT = 49000;

function canListen(port, host) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.listen({ port, host }, () => {
      probe.close(() => resolve(true));
    });
  });
}

export async function findAvailablePort({
  host = '127.0.0.1',
  minimum = DEFAULT_MIN_PORT,
  maximum = DEFAULT_MAX_PORT,
} = {}) {
  const span = maximum - minimum + 1;
  const start = minimum + Math.floor(Math.random() * span);

  for (let offset = 0; offset < span; offset += 1) {
    const port = minimum + ((start - minimum + offset) % span);
    if (await canListen(port, host)) return port;
  }

  throw new Error(`无法在 ${minimum}-${maximum} 范围内找到可用端口。`);
}

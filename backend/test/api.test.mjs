import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createApi } from '../src/api.mjs';
import { createProviderStore } from '../src/providers.mjs';

async function listen(t, listener) {
  const server = createServer(listener);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const { port } = server.address();
  return { port, url: `http://127.0.0.1:${port}` };
}

async function setup(t) {
  const directory = await mkdtemp(join(tmpdir(), 'editsvgcode-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const config = join(directory, 'providers.json');
  const store = createProviderStore(config);
  let api;
  const { port, url } = await listen(t, (req, res) => api(req, res, () => res.writeHead(404).end()));
  api = createApi({ port, store });
  async function request(path, method = 'GET', body, headers = {}) {
    const response = await fetch(`${url}/api/${path}`, {
      method,
      headers: { Origin: url, 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }

  return { request, config, store };
}

const config = {
  protocol: 'openai',
  name: 'Sample model',
  model: 'sample-model',
  baseUrl: 'http://127.0.0.1:1234/v1',
  apiKey: 'sample-key',
};

function target(provider) {
  const { id, protocol, model, baseUrl } = provider;
  return { providerId: id, protocol, model, baseUrl };
}

test('model settings persist, protect keys, and serialize updates', async (t) => {
  const { request, config: path, store } = await setup(t);
  const results = await Promise.all(Array.from({ length: 5 }, (_, index) =>
    request('providers', 'POST', { ...config, name: `Model ${index}` }),
  ));
  for (const { status, data } of results) {
    assert.equal(status, 201);
    assert.equal(data.hasKey, true);
    assert.equal('apiKey' in data, false);
  }
  const listed = await request('providers');
  assert.equal(listed.data.length, 5);
  assert.equal(listed.data.some((provider) => 'apiKey' in provider), false);
  if (process.platform !== 'win32') assert.equal((await stat(path)).mode & 0o777, 0o600);
  const { id } = results[0].data;
  const { apiKey, ...input } = config;
  const entry = `providers/${id}`;
  assert.equal((await request(entry, 'PUT', { ...input, name: 'Renamed' })).data.hasKey, true);
  assert.equal((await request(entry, 'PUT', { ...input, baseUrl: 'https://example.invalid/v1' })).data.hasKey, false);
  assert.equal((await createProviderStore(path).list()).find((item) => item.id === id).apiKey, '');
  assert.equal((await request(entry, 'DELETE')).status, 200);
  assert.equal((await store.list()).some((item) => item.id === id), false);
});

test('model requests stay on the selected endpoint and include only the supplied document', async (t) => {
  const observed = [];
  const { url } = await listen(t, async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const input = JSON.parse(Buffer.concat(chunks).toString());
    observed.push({ path: req.url, headers: req.headers, input });
    if (input.model === 'redirect') return res.writeHead(307, { Location: '/unexpected' }).end();
    if (input.model === 'too-long') return res.end(JSON.stringify({ choices: [{ finish_reason: 'length' }] }));
    const answer = req.url.endsWith('/messages')
      ? { content: [{ type: 'text', text: 'OK' }] }
      : { choices: [{ message: { content: 'Example SVG' } }] };
    res.end(JSON.stringify(answer));
  });
  const { request } = await setup(t);
  const baseUrl = `${url}/v1`;
  const { data: openai } = await request('providers', 'POST', { ...config, baseUrl });
  const { data: anthropic } = await request('providers', 'POST', { ...config, baseUrl, protocol: 'anthropic' });
  const prompt = 'Change the fill';
  const svg = '<svg><!-- private sample --></svg>';

  assert.deepEqual(await request('generate', 'POST', { ...target(openai), prompt }),
    { status: 200, data: { text: 'Example SVG' } });
  assert.equal(observed[0].input.messages[1].content, prompt);
  assert.equal(observed[0].path, '/v1/chat/completions');
  assert.equal(observed[0].headers.authorization, 'Bearer sample-key');

  assert.equal((await request('generate', 'POST', { ...target(anthropic), prompt, svg })).status, 200);
  assert.equal(observed[1].path, '/v1/messages');
  assert.equal(observed[1].headers['x-api-key'], 'sample-key');
  assert.equal(observed[1].headers['anthropic-version'], '2023-06-01');
  assert.ok(observed[1].input.messages[0].content.includes(svg));

  assert.deepEqual(await request('test', 'POST', target(anthropic)), { status: 200, data: { ok: true } });
  assert.equal(observed[2].input.messages[0].content, 'Reply with OK.');
  assert.equal((await request('generate', 'POST', { ...target(openai), baseUrl: 'http://localhost:9999', prompt, svg })).status, 409);
  assert.equal((await request('generate', 'POST', { ...target(openai), prompt, svg }, { Origin: 'https://example.invalid' })).status, 403);
  assert.equal((await request('generate', 'POST', { ...target(openai), prompt, svg: 'a'.repeat(3 * 1024 * 1024) })).status, 413);
  assert.equal(observed.length, 3);

  for (const model of ['redirect', 'too-long']) {
    const { data: failing } = await request('providers', 'POST', { ...config, model, baseUrl });
    assert.equal((await request('generate', 'POST', { ...target(failing), prompt })).status, 502);
  }
  assert.equal(observed.length, 5);
  assert.ok(observed.every(({ path }) => path.startsWith('/v1/')));
});

test('vision requests use the configured protocol and reject invalid image inputs', async (t) => {
  const observed = [];
  const { url } = await listen(t, async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    observed.push(JSON.parse(Buffer.concat(chunks).toString()));
    res.end(JSON.stringify(req.url.endsWith('/messages')
      ? { content: [{ type: 'text', text: '<svg/>' }] }
      : { choices: [{ message: { content: '<svg/>' } }] }));
  });
  const { request, config: path } = await setup(t);
  const image = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV9sAAAAASUVORK5CYII=';
  const prompt = 'Trace this reference';
  for (const protocol of ['openai', 'anthropic']) {
    const { data: provider } = await request('providers', 'POST', {
      ...config, protocol, baseUrl: `${url}/v1`, supportsImages: true,
    });
    assert.equal(provider.supportsImages, true);
    assert.equal((await request('generate', 'POST', { ...target(provider), prompt, image })).status, 200);
    const body = observed.at(-1);
    assert.deepEqual(body.messages.at(-1).content, [
      { type: 'text', text: prompt },
      protocol === 'openai'
        ? { type: 'image_url', image_url: { url: `data:image/png;base64,${image}` } }
        : { type: 'image', source: { type: 'base64', media_type: 'image/png', data: image } },
    ]);
    const system = protocol === 'openai' ? body.messages[0].content : body.system;
    assert.ok(system.includes('1 × 1'));
    assert.equal((await request('test', 'POST', { ...target(provider), image, svg: 'private' })).status, 200);
    assert.deepEqual(observed.at(-1).messages, [{ role: 'user', content: 'Reply with OK.' }]);
    const tooWide = Buffer.from(image, 'base64');
    tooWide.writeUInt32BE(1537, 16);
    for (const invalid of ['', 'invalid', image + '\n', tooWide.toString('base64'), 'a'.repeat(2800000)]) {
      assert.equal((await request('generate', 'POST', { ...target(provider), prompt, image: invalid })).status, 400);
    }
  }
  const { data: textOnly } = await request('providers', 'POST', { ...config, baseUrl: `${url}/v1` });
  assert.equal(textOnly.supportsImages, false);
  assert.equal((await request('generate', 'POST', { ...target(textOnly), prompt, image })).status, 400);
  assert.equal(observed.length, 4);
  const stored = await readFile(path, 'utf8');
  assert.equal(stored.includes(image), false);
  const legacy = JSON.parse(stored);
  for (const provider of legacy.providers) delete provider.supportsImages;
  await writeFile(path, JSON.stringify(legacy));
  assert.ok((await request('providers')).data.every((provider) => provider.supportsImages === false));
});

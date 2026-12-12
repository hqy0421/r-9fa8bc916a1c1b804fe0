import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { request } from 'node:http';
import { test } from 'node:test';
import { listenBench } from '../transport/main.mjs';
import { localJson } from './browser-support.mjs';

function wire(url) {
  return new Promise((resolve, reject) => {
    request(url, { headers: { 'Accept-Encoding': 'gzip' } }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ response, body: Buffer.concat(chunks) }));
      response.on('error', reject);
    }).on('error', reject).end();
  });
}

test('loopback stage, compressed script and registry are reachable', async t => {
  const { origin, server } = await listenBench(0);
  t.after(() => server.close());
  const run = await localJson(origin, '/api/runs', { scenario: 'compact' });
  const stage = await fetch(origin + run.stage);
  assert.equal(stage.status, 200);
  assert.match(await stage.text(), /vocabulary.js/);
  const { response, body } = await wire(origin + '/exhibits/' + run.id + '/vocabulary.js');
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['content-encoding'], 'gzip');
  assert.ok(gunzipSync(body).length > body.length * 4);
  const log = await localJson(origin, '/api/runs/' + run.id);
  assert.equal(log.requests[0].bytes, body.length);
});

test('unknown scene and unknown local proof give usable messages', async t => {
  const { origin, server } = await listenBench(0);
  t.after(() => server.close());
  await assert.rejects(localJson(origin, '/api/runs', { scenario: 'elsewhere' }), /400/);
  assert.equal((await fetch(origin + '/print/none')).status, 404);
});

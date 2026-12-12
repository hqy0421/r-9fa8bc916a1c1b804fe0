import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listenBench } from '../transport/main.mjs';
import { browser, localJson, until } from './browser-support.mjs';

test('a Chromium visit selects a side panel, verifies its year and produces a printable proof', async t => {
  const { origin, server } = await listenBench(0);
  t.after(() => server.close());
  const page = await browser();
  t.after(() => page.close());
  await page.navigate(origin + '/');
  await until(() => page.evaluate('document.querySelector("#scene option[value=standard]")?.value'), 'scene list');
  await page.click('#launch');
  const getRun = 'document.querySelector("#run-state")?.dataset.run';
  const id = await until(() => page.evaluate(getRun), 'visible run');
  const frame = 'iframe[data-run="' + id + '"]';
  const capabilities = `document.querySelector('${frame}')?.contentDocument.body?.dataset.capabilities`;
  await until(() => page.evaluate(`${capabilities}?.includes("verify")`), 'visitor controls ready');
  await page.click('[data-choose=jetty]', frame);
  await page.click('#verify', frame);
  assert.match(await page.evaluate(`document.querySelector('${frame}').contentDocument.querySelector("#result").innerText`),
    /1956 年/);
  await until(() => page.evaluate('document.querySelector("#metrics").innerText.includes("栈桥侧板")'), 'new stage snapshot');
  await page.click('#save');
  const receipt = await until(() => page.evaluate('document.querySelector("#proof-spot article")?.dataset.proof'),
    'saved printed proof');
  const proof = await localJson(origin, '/api/proofs/' + receipt);
  assert.equal(proof.run, id);
  assert.equal(proof.checkedPanel, 'jetty');
  assert.equal(proof.actions.at(-1).action, 'verify');
  const print = await fetch(origin + '/print/' + receipt);
  assert.match(await print.text(), /技术处理单/);
  await page.click('#proof-spot button');
  await until(() => page.evaluate('document.querySelector("#proof-spot table")?.innerText.includes("reader.js")'),
    'proof inventory');
  await page.click('#timeline summary');
  await until(() => page.evaluate('document.querySelector("#timeline button[data-band]")'), 'native resource timeline');
  await page.click('#timeline button[data-band]');
  assert.match(await page.evaluate('document.querySelector(".timeline-detail").innerText'), /ms/);
  t.diagnostic(page.version + ' · same-origin iframe, actual script inputs, timeline, printable proof and inventory');
});

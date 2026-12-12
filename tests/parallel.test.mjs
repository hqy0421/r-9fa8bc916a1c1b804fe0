import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listenBench } from '../transport/main.mjs';
import { browser, localJson, until } from './browser-support.mjs';

const frameSel = id => 'iframe[data-run="' + id + '"]';
const q = value => JSON.stringify(value);

function setSelectExpression(id, value) {
  return `(() => {
    const select = document.getElementById(${q(id)});
    select.value = ${q(value)};
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return select.value;
  })()`;
}

async function launchScene(page, sceneId, beforeId = null) {
  await page.evaluate(setSelectExpression('scene', sceneId));
  await page.click('#launch');
  return until(
    () => page.evaluate(`(() => {
      const id = document.querySelector('#run-state')?.dataset.run || null;
      return id && id !== ${q(beforeId)} ? id : null;
    })()`),
    'launched run id for ' + sceneId
  );
}

async function waitCapability(page, runId, name, limit = 12000) {
  await until(() => page.evaluate(
    `document.querySelector(${q(frameSel(runId))})?.contentDocument?.body?.dataset?.capabilities?.includes(${q(name)})`
  ), runId + ' capability ' + name, limit);
}

async function clickFrame(page, runId, selector) {
  await page.click(selector, frameSel(runId));
}

async function frameText(page, runId, selector) {
  return page.evaluate(
    `document.querySelector(${q(frameSel(runId))}).contentDocument.querySelector(${q(selector)})?.innerText ?? ''`
  );
}

test('回看选回慢启场后交卷，存出的必须是慢启而不是最后完成的梭影', async t => {
  const { origin, server } = await listenBench(0);
  t.after(() => server.close());
  const page = await browser();
  t.after(() => page.close());
  await page.navigate(origin + '/');
  await until(() => page.evaluate('document.querySelector("#scene option[value=early]")?.value'), 'early option');

  const runA = await launchScene(page, 'early');
  await until(() => page.evaluate('!document.querySelector("#save").disabled'), 'slow-start snapshot ready');

  const runB = await launchScene(page, 'fast', runA);
  await until(() => page.evaluate(`(() => {
    const options = [...document.querySelectorAll('#visit-history option')].map(o => o.value).filter(Boolean);
    return options.length === 2 ? document.querySelector('#run-state')?.dataset.run : null;
  })()`), 'shuttle run opened with two history entries');
  assert.notEqual(runA, runB);

  await until(() => page.evaluate('document.querySelector("#run-state")?.textContent.includes("浏览器已完成")'),
    'shuttle shadow settles first');

  // 按用户路径：从“回看排演”选回慢启选板，再存正式校样。
  const selected = await page.evaluate(setSelectExpression('visit-history', runA));
  assert.equal(selected, runA);
  await until(() => page.evaluate(`document.querySelector('#run-state')?.dataset.run === ${q(runA)}`),
    'desk shows the selected slow-start run');
  await page.click('#save');
  const receipt = await until(() => page.evaluate('document.querySelector("#proof-spot article")?.dataset.proof'),
    'proof receipt for the selected run');
  const proof = await localJson(origin, '/api/proofs/' + receipt);
  assert.equal(proof.run, runA, '校样必须绑定提交瞬间指定的慢启排演');
  assert.equal(proof.scenarioId, 'early');
  assert.equal(proof.revision, '潮痕初校');
  assert.notEqual(proof.revision, '梭影校一');
  const print = await fetch(origin + '/print/' + receipt).then(response => response.text());
  assert.match(print, /潮痕初校/);
  assert.doesNotMatch(print, /梭影校一/);
});

test('并排两场各自操作、交换左右不串场，逐场交卷的版次动作台账互不混入', async t => {
  const { origin, server } = await listenBench(0);
  t.after(() => server.close());
  const page = await browser();
  t.after(() => page.close());
  await page.navigate(origin + '/');
  await until(() => page.evaluate('document.querySelector("#scene option[value=early]")?.value'), 'scene list');

  const runA = await launchScene(page, 'early'); // 慢启选板：reader 延迟 2600ms
  await until(() => page.evaluate(
    `!document.querySelector('.run-pane[data-run=${q(runA)}] [data-action=save]').disabled`
  ), 'A pane save ready');
  const runB = await launchScene(page, 'fast', runA); // 梭影换场：快速完成
  await until(() => page.evaluate(`[...document.querySelectorAll('.run-pane')].length === 2`), 'two side panes');

  const sideOf = id => page.evaluate(`document.querySelector('.run-pane[data-run=${q(id)}]')?.dataset.side ?? null`);
  assert.equal(await sideOf(runA), 'left');
  assert.equal(await sideOf(runB), 'right');
  assert.equal(await page.evaluate(`document.querySelector('#swap-sides').disabled`), false, 'swap enabled with two sides');

  // 梭影场（右）：选织纹侧板并校读，留下 1972 年访客确认。
  await waitCapability(page, runB, 'reader');
  await clickFrame(page, runB, '[data-choose=weave]');
  await clickFrame(page, runB, '#verify');
  assert.match(await frameText(page, runB, '#result'), /1972 年/);
  await until(() => page.evaluate(
    `document.querySelector('.run-pane[data-run=${q(runB)}] [data-role=board]')?.textContent?.includes('织纹侧板')`
  ), 'B board label synced');

  // 慢启场（左）：等延迟的 reader 到达后选栈桥侧板并校读，留下 1956 年确认。
  await waitCapability(page, runA, 'reader', 14000);
  await clickFrame(page, runA, '[data-choose=jetty]');
  await clickFrame(page, runA, '#verify');
  assert.match(await frameText(page, runA, '#result'), /1956 年/);
  await until(() => page.evaluate(
    `document.querySelector('.run-pane[data-run=${q(runA)}] [data-role=board]')?.textContent?.includes('栈桥侧板')`
  ), 'A board label synced');

  // 交换左右：只换视觉位置与槽位顺序，iframe 窗口与其中状态必须保持。
  await page.evaluate(`document.querySelector(${q(frameSel(runA))}).contentWindow.__benchMark = 'A-keep'`);
  await page.click('#swap-sides');
  assert.equal(await sideOf(runA), 'right');
  assert.equal(await sideOf(runB), 'left');
  assert.equal(await page.evaluate(`document.querySelector(${q(frameSel(runA))}).contentWindow.__benchMark`),
    'A-keep', 'swap must not recreate the slow-start iframe');
  assert.match(await frameText(page, runA, '#result'), /1956 年/, 'A visitor result survives swap');
  assert.match(await frameText(page, runB, '#result'), /1972 年/, 'B visitor result survives swap');
  const boxes = await page.evaluate(`[...document.querySelectorAll('.run-pane')].map(p => {
    const r = p.getBoundingClientRect();
    return { id: p.dataset.run, width: Math.round(r.width), height: Math.round(r.height) };
  })`);
  for (const box of boxes) {
    assert.ok(box.width > 300 && box.height > 300, `pane ${box.id} is visibly operable: ${JSON.stringify(box)}`);
  }

  // 交换后 A 位于右场：用 A 自己的“存正式校样”交卷。
  await page.click(`.run-pane[data-run="${runA}"] [data-action="save"]`);
  const receiptA = await until(() => page.evaluate('document.querySelector("#proof-spot article")?.dataset.proof'),
    'proof A receipt');
  assert.equal(await page.evaluate('document.querySelector("#proof-target").value'), runA,
    'target picker follows the submitted side');
  const proofA = await localJson(origin, '/api/proofs/' + receiptA);
  const registerA = await localJson(origin, '/api/runs/' + runA);
  assert.equal(proofA.run, runA);
  assert.equal(proofA.scenarioId, 'early');
  assert.equal(proofA.revision, '潮痕初校');
  assert.equal(proofA.checkedPanel, 'jetty');
  assert.ok(proofA.actions.some(a => a.action === 'verify' && a.panel === '栈桥侧板'));
  assert.ok(!proofA.actions.some(a => /织纹|机杼/.test(a.panel)), 'A actions must not contain loom panels');
  assert.equal(proofA.reports.transport, registerA.count, 'A proof request basis is A ledger only');
  const printA = await fetch(origin + '/print/' + receiptA).then(r => r.text());
  assert.match(printA, /潮痕初校/);
  assert.match(printA, /栈桥侧板/);
  assert.match(printA, new RegExp('来源排演 ' + runA));
  assert.match(printA, new RegExp(proofA.reports.transport + ' 本机请求'));
  assert.doesNotMatch(printA, /梭影校一/);
  assert.doesNotMatch(printA, /织纹侧板/);

  // 交换后 B 位于左场：用 B 自己的存校样按钮交卷。
  await page.click(`.run-pane[data-run="${runB}"] [data-action="save"]`);
  const receiptB = await until(() => page.evaluate(`(() => {
    const id = document.querySelector('#proof-spot article')?.dataset.proof;
    return id && id !== ${q(receiptA)} ? id : null;
  })()`), 'proof B receipt');
  const proofB = await localJson(origin, '/api/proofs/' + receiptB);
  const registerB = await localJson(origin, '/api/runs/' + runB);
  assert.equal(proofB.run, runB);
  assert.equal(proofB.scenarioId, 'fast');
  assert.equal(proofB.revision, '梭影校一');
  assert.equal(proofB.checkedPanel, 'weave');
  assert.ok(proofB.actions.some(a => a.action === 'verify' && a.panel === '织纹侧板'));
  assert.ok(!proofB.actions.some(a => /栈桥|盐迹/.test(a.panel)), 'B actions must not contain tide panels');
  assert.equal(proofB.reports.transport, registerB.count, 'B proof request basis is B ledger only');
  const printB = await fetch(origin + '/print/' + receiptB).then(r => r.text());
  assert.match(printB, /梭影校一/);
  assert.match(printB, /织纹侧板/);
  assert.match(printB, new RegExp('来源排演 ' + runB));
  assert.doesNotMatch(printB, /潮痕初校/);
  assert.doesNotMatch(printB, /栈桥侧板/);

  // 专用“交卷指定场次”下拉选回 A，再用全局存校样按钮，仍只出 A 的校样。
  await page.evaluate(setSelectExpression('proof-target', runA));
  await page.click('#save');
  const receiptA2 = await until(() => page.evaluate(`(() => {
    const id = document.querySelector('#proof-spot article')?.dataset.proof;
    return id && id !== ${q(receiptB)} ? id : null;
  })()`), 'second proof A via target picker');
  const proofA2 = await localJson(origin, '/api/proofs/' + receiptA2);
  assert.equal(proofA2.run, runA);
  assert.equal(proofA2.revision, '潮痕初校');
});

test('指定场次仍在装载时也能立即交卷，不等待另一场的慢资源结束', async t => {
  const { origin, server } = await listenBench(0);
  t.after(() => server.close());
  const page = await browser();
  t.after(() => page.close());
  await page.navigate(origin + '/');
  await until(() => page.evaluate('document.querySelector("#scene option[value=early]")?.value'), 'scene list');

  const runA = await launchScene(page, 'early'); // reader 延迟 2600ms
  const runC = await launchScene(page, 'close', runA); // chronicle 延迟 6000ms
  await until(() => page.evaluate(`[...document.querySelectorAll('.run-pane')].length === 2`), 'two panes');
  await until(() => page.evaluate(
    `!document.querySelector('.run-pane[data-run=${q(runA)}] [data-action=save]').disabled`
  ), 'A has an immediate mounted snapshot');
  await until(() => page.evaluate(
    `!document.querySelector('.run-pane[data-run=${q(runC)}] [data-action=save]').disabled`
  ), 'C has an immediate mounted snapshot');

  const started = Date.now();
  await page.click(`.run-pane[data-run="${runA}"] [data-action="save"]`);
  const receipt = await until(() => page.evaluate('document.querySelector("#proof-spot article")?.dataset.proof'),
    'immediate proof receipt');
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 4000, '交卷不应等待慢装载，实际 ' + elapsed + ' ms');
  const proof = await localJson(origin, '/api/proofs/' + receipt);
  assert.equal(proof.run, runA);
  assert.equal(proof.scenarioId, 'early');
  assert.equal(proof.revision, '潮痕初校');
});

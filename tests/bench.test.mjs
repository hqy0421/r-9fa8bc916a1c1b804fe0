import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scenarios } from '../config/scenarios.mjs';
import { RunShelf } from '../capture/runs.mjs';

function open(shelf, id, planId, contentWindow = {}) {
  const frame = { contentWindow };
  const item = shelf.start({ id, stage: '/stage/' + id, plan: scenarios[planId] }, frame);
  return { item, frame };
}

function deliver(shelf, item, frame, snapshot = { id: item.id }, extra = {}) {
  return shelf.onStage({
    id: item.id,
    revision: item.revision + 1,
    snapshot,
    settled: false,
    ...extra
  }, frame.contentWindow);
}

test('两个排演自动占据左右位，交换只换槽位顺序不换身份', () => {
  const shelf = new RunShelf();
  const a = open(shelf, 'run-a', 'early');
  const b = open(shelf, 'run-b', 'fast');
  assert.deepEqual(shelf.slots, ['run-a', 'run-b']);
  assert.equal(shelf.sideOf('run-a'), 'left');
  assert.equal(shelf.sideOf('run-b'), 'right');
  shelf.swapSides();
  assert.deepEqual(shelf.slots, ['run-b', 'run-a']);
  assert.equal(shelf.sideOf('run-a'), 'right');
  assert.equal(shelf.sideOf('run-b'), 'left');
  // 槽位交换后，按 id 取回的仍是同一份排演状态。
  assert.equal(shelf.read('run-a').plan.id, 'early');
  assert.equal(shelf.read('run-b').plan.id, 'fast');
  assert.equal(shelf.current().id, 'run-b');
});

test('交卷来源由明确指定的场次决定，不被最后完成的场次顶替', () => {
  const shelf = new RunShelf();
  const a = open(shelf, 'slow-start', 'early');
  deliver(shelf, a.item, a.frame, { id: 'slow-start', stage: { selected: 'salt' } });
  const b = open(shelf, 'shuttle', 'fast');
  deliver(shelf, b.item, b.frame, { id: 'shuttle', stage: { selected: 'shuttle' } }, { settled: true });

  // 梭影先完成并成为 lastSettled；用户从回看排演选回慢启。
  assert.equal(shelf.lastSettled, 'shuttle');
  shelf.select('slow-start');
  assert.equal(shelf.current().id, 'slow-start');

  const chosen = shelf.proofSource('slow-start');
  assert.ok(chosen?.snapshot);
  assert.equal(chosen.id, 'slow-start');
  // 旧的隐式“最近完成场”选择也已改为跟随显式焦点场。
  assert.equal(shelf.closestProofSource().id, 'slow-start');
  assert.equal(shelf.proofSource('shuttle').snapshot.stage.selected, 'shuttle');
  assert.equal(shelf.proofSource('missing'), null);
  shelf.select('shuttle');
  assert.equal(shelf.closestProofSource().id, 'shuttle');
});

test('快照消息仍按窗口来源与单调版本号隔离', () => {
  const shelf = new RunShelf();
  const a = open(shelf, 'one', 'standard');
  const otherWindow = {};
  assert.equal(shelf.onStage({ id: 'one', revision: 1, snapshot: {} }, otherWindow), null);
  const message = { id: 'one', revision: 3, snapshot: { ok: true }, settled: true };
  assert.equal(shelf.onStage(message, a.frame.contentWindow).settled, true);
  assert.equal(shelf.onStage({ ...message, revision: 2 }, a.frame.contentWindow), null);
  assert.equal(a.item.snapshot.ok, true);
});

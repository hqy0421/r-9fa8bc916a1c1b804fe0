import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listClosure } from '../config/catalog.mjs';
import { programs } from '../config/program.mjs';
import { scenarios } from '../config/scenarios.mjs';
import { renderStage } from '../stage/document.mjs';
import { RunShelf } from '../capture/runs.mjs';
import { bandsInView, intervalPosition, timeBands, timeWindow } from '../capture/timeline.mjs';
import { coverageRows } from '../capture/coverage.mjs';
import { proofComparison } from '../proof/handoff.mjs';

test('declared module dependencies close over a shared leaf once', () => {
  assert.deepEqual(listClosure(['deep', 'reader']), ['deep', 'deep-notes', 'deep-common', 'reader']);
});

test('rendered stage uses native tags and a same-run URL', () => {
  const output = renderStage({ id: 'rack-one', plan: scenarios.crowd });
  assert.match(output, /src="\/exhibits\/rack-one\/reader.js" data-exhibit="reader" defer/);
  assert.match(output, /src="\/exhibits\/rack-one\/dates.mjs" data-exhibit="dates" type="module"/);
  assert.match(output, /src="\/exhibits\/rack-one\/voice.js" data-exhibit="voice" async/);
  assert.match(output, /<h1>潮痕陈列<\/h1>/);
});

test('stage snapshots require the same window and advance monotonically', () => {
  const shelf = new RunShelf();
  const frame = { contentWindow: {} };
  const descriptor = { id: 'first', plan: scenarios.standard };
  shelf.start(descriptor, frame);
  assert.equal(shelf.onStage({ id: 'first', revision: 1 }, {}), null);
  const message = { id: 'first', revision: 3, snapshot: {}, settled: true };
  assert.equal(shelf.onStage(message, frame.contentWindow).settled, true);
  assert.equal(shelf.onStage({ ...message, revision: 2 }, frame.contentWindow), null);
});

test('declared material remains inspectable before the timing entry arrives', () => {
  const rows = coverageRows(scenarios.deep, { resources: [] }, { requests: [
    { asset: 'deep-notes', status: null }
  ] });
  assert.equal(rows.find(row => row.asset === 'deep-notes').state, '响应在途');
  assert.equal(rows.find(row => row.asset === 'deep-common').mode, '间接依赖');
  assert.equal(programs.tide.panels.length, 2);
});

test('measurement windows retain actual long requests across the clip boundary', () => {
  const resource = { path: '/exhibits/a/dates.mjs', initiator: 'script', start: 40, response: 540,
    label: '年代模块', file: 'dates.mjs', encoded: 180 };
  const { span, rows } = timeBands({
    events: [{ type: 'document-ready', number: 1, at: 30, label: '文档就绪' }],
    resources: [resource]
  });
  const window = timeWindow(span, 250, 200);
  const picked = bandsInView(rows, window, new Set(['resources']), '年代');
  assert.equal(picked.length, 1);
  assert.deepEqual(intervalPosition(picked[0], window), { left: 0, width: 100, clipped: true });
  assert.equal(timeWindow(span, 250, 999).end, span);
});

test('handoff keeps missing opening time unresolved', () => {
  const first = { references: [{ asset: 'reader' }], opening: { at: null },
    repair: [], manifest: { total: 300 }, reports: { transport: 4 } };
  const next = { ...first, opening: { at: 100 }, manifest: { total: 350 } };
  const result = proofComparison(first, next);
  assert.equal(result.delta.opening, null);
  assert.equal(result.delta.press, 50);
});

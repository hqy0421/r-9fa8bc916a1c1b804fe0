import { RunShelf } from '../capture/runs.mjs';
import { makeElement, writeText } from '../stage/markup.mjs';
import { call, readRegister, saveProof, startRun, stopRun } from './client.mjs';
import { TimelineDesk } from './timeline.mjs';
import { ProofDesk } from './proofs.mjs';
import { TraceDesk, renderMetrics } from './records.mjs';
import { BenchDesk } from './bench.mjs';

const node = id => document.getElementById(id);
const shelf = new RunShelf();
const report = message => { node('notice').textContent = message; };
const trace = new TraceDesk(node('trace-tabs'), node('trace-filters'), node('trace-body'));
const timeline = new TimelineDesk(node('timeline-body'));
node('timeline').addEventListener('toggle', () => timeline.update(shelf.current()));
const proofs = new ProofDesk({
  form: node('handoff-form'),
  spot: node('proof-spot'),
  first: node('first-proof'),
  next: node('next-proof'),
  compare: node('compare'),
  result: node('handoff-result')
}, report);

let plans = [];
let saving = false;
let historyKey = '';
let targetKey = '';

const bench = new BenchDesk(node('frame-desk'), node('swap-sides'), {
  onFocus: id => focusRun(id),
  onSave: id => void archiveProof(id),
  onStop: id => void stopStage(id),
  onSwap: () => {
    shelf.swapSides();
    updateDesk();
    report('已交换左右位置：两场的选板、装载与校样归属仍各属其场。');
  }
});

function scenarioDetails() {
  const plan = plans.find(item => item.id === node('scene').value);
  const label = plan ?
    [plan.purpose, '开场线 ' + plan.cutoff + ' ms', plan.note].filter(Boolean).join(' · ') :
    '请先选择场次。';
  writeText(document, '#plan-description', label);
}

function updateHistory() {
  const visits = shelf.list();
  const key = visits.map(item => [item.id, shelf.statusOf(item)].join(':')).join('|');
  const select = node('visit-history');
  if (key !== historyKey) {
    historyKey = key;
    select.replaceChildren();
    for (const item of visits) {
      select.add(new Option(item.plan.label + ' · ' + shelf.statusOf(item), item.id));
    }
  }
  select.disabled = !visits.length;
  select.value = shelf.active ?? '';
  const recent = shelf.recentUpdates();
  node('run-history-status').textContent = recent.length ?
    '记录架中有 ' + recent.length + ' 个可回看的场次' : '';
}

function syncTarget() {
  const select = node('proof-target');
  const visits = shelf.list();
  const key = visits.map(item => [item.id, shelf.statusOf(item)].join(':')).join('|');
  if (key !== targetKey) {
    targetKey = key;
    const previous = select.value || shelf.active || '';
    select.replaceChildren(new Option('选择要交卷的排演', ''));
    for (const item of visits) {
      select.add(new Option(
        item.plan.label + ' · ' + item.plan.revision + ' · ' + shelf.statusOf(item),
        item.id
      ));
    }
    select.value = visits.some(item => item.id === previous) ? previous : (shelf.active ?? '');
  }
  select.disabled = !visits.length;
  if (shelf.active && shelf.read(shelf.active)) {
    select.value = shelf.active;
  }
}

function updateDesk() {
  const current = shelf.current();
  bench.sync(shelf, shelf.active, saving);

  const state = current ? current.plan.label + ' · ' + shelf.statusOf(current) : '尚未打开';
  node('run-state').textContent = state;
  node('run-state').dataset.run = current?.id ?? '';
  node('trace-focus').textContent = current ?
    '记录焦点：' + current.plan.label + '（' + current.plan.revision + '）——下方记录表与时间轴只显示此场。' :
    '';
  node('inspect').disabled = !current;
  node('stop').disabled = !current || current.stopped;

  const targetId = node('proof-target').value || shelf.active;
  const targetItem = shelf.read(targetId);
  node('save').disabled = saving || !targetItem?.snapshot;

  renderMetrics(node('metrics'), current?.snapshot);
  trace.update(current);
  timeline.update(current);
  updateHistory();
  syncTarget();
}

function openFrame(descriptor) {
  const frame = makeElement('iframe', undefined, 'stage-frame');
  frame.title = descriptor.plan.label + '现场排演';
  frame.src = descriptor.stage;
  frame.dataset.run = descriptor.id;
  const item = shelf.start(descriptor, frame);
  bench.attach(item);
  updateDesk();
}

async function chooseScene(event) {
  event.preventDefault();
  const input = node('scene');
  const submit = node('launch');
  submit.disabled = true;
  try {
    const descriptor = await startRun(input.value);
    openFrame(descriptor);
    report('已打开 ' + descriptor.plan.label + '，可与另一场并排核对。');
  } catch (error) {
    report(error.message);
  } finally {
    submit.disabled = false;
  }
}

function focusRun(id) {
  if (!shelf.select(id)) {
    return;
  }
  updateDesk();
}

async function inspectCurrent() {
  const current = shelf.current();
  if (!current) {
    return;
  }
  try {
    current.register = await readRegister(current.id);
    node('trace-tabs').querySelector('[data-tab=register]').click();
    report('已读取 ' + current.register.count + ' 次本机请求');
    updateDesk();
  } catch (error) {
    report(error.message);
  }
}

async function stopStage(id) {
  const item = shelf.read(id);
  if (!item) {
    return;
  }
  if (shelf.active !== id) {
    shelf.select(id);
  }
  node('stop').disabled = true;
  try {
    item.register = await stopRun(item.id);
    item.stopped = true;
    report('已收起 ' + item.plan.label);
  } catch (error) {
    report(error.message);
  }
  updateDesk();
}

// 向指定展板索取一次最新快照，保证交卷载荷就是点击瞬间该场的状态。
function refreshSnapshot(item) {
  return new Promise(resolve => {
    let finished = false;
    const timer = setTimeout(finish, 700);
    function finish() {
      if (finished) {
        return;
      }
      finished = true;
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      resolve();
    }
    function onMessage(event) {
      if (event.data?.kind === 'script-order:stage' &&
        event.data.id === item.id && event.data.reason === 'requested') {
        finish();
      }
    }
    window.addEventListener('message', onMessage);
    try {
      item.frame.contentWindow.postMessage(
        { kind: 'script-order:take', id: item.id }, location.origin);
    } catch {
      finish();
    }
  });
}

async function archiveProof(explicitId) {
  const targetId = explicitId || node('proof-target').value || shelf.active;
  const source = shelf.proofSource(targetId);
  if (saving || !source) {
    return;
  }
  saving = true;
  shelf.select(source.id);
  updateDesk();
  try {
    await refreshSnapshot(source);
    const proof = await saveProof(source.id, source.snapshot);
    source.archived.push(proof.id);
    proofs.show(proof);
    report('已存 ' + source.plan.label + '（' + source.plan.revision + '）正式校样 ' + proof.id);
  } catch (error) {
    report(error.message);
  } finally {
    saving = false;
    updateDesk();
  }
}

window.addEventListener('message', event => {
  if (event.origin === location.origin && event.data?.kind === 'script-order:stage') {
    if (shelf.onStage(event.data, event.source)) {
      updateDesk();
    }
  }
});

node('launch-form').addEventListener('submit', chooseScene);
node('scene').addEventListener('change', scenarioDetails);
node('visit-history').addEventListener('change', event => focusRun(event.target.value));
node('proof-target').addEventListener('change', event => focusRun(event.target.value));
node('inspect').addEventListener('click', inspectCurrent);
node('stop').addEventListener('click', () => void stopStage(shelf.active));
node('save').addEventListener('click', () => void archiveProof());

async function init() {
  updateDesk();
  node('launch').disabled = true;
  try {
    plans = await call('/api/scenarios');
    for (const plan of plans) {
      node('scene').add(new Option(plan.label, plan.id));
    }
    scenarioDetails();
    node('launch').disabled = false;
    await proofs.load();
  } catch (error) {
    report(error.message);
  }
}

await init();

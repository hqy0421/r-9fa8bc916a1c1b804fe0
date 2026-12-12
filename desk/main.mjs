import { RunShelf } from '../capture/runs.mjs';
import { makeElement, writeText } from '../stage/markup.mjs';
import { call, readRegister, saveProof, startRun, stopRun } from './client.mjs';
import { TimelineDesk } from './timeline.mjs';
import { ProofDesk } from './proofs.mjs';
import { TraceDesk, renderMetrics } from './records.mjs';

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

function updateDesk() {
  const current = shelf.current();
  for (const item of shelf.list()) {
    item.frame.hidden = item !== current;
  }
  const state = current ? current.plan.label + ' · ' + shelf.statusOf(current) : '尚未打开';
  node('run-state').textContent = state;
  node('run-state').dataset.run = current?.id ?? '';
  node('inspect').disabled = !current;
  node('stop').disabled = !current || current.stopped;
  node('save').disabled = saving || !shelf.closestProofSource()?.snapshot;
  node('empty-preview').hidden = Boolean(current);
  renderMetrics(node('metrics'), current?.snapshot);
  trace.update(current);
  timeline.update(current);
  updateHistory();
}

function openFrame(descriptor) {
  const frame = makeElement('iframe', undefined, 'stage-frame');
  frame.title = descriptor.plan.label + '现场排演';
  frame.src = descriptor.stage;
  frame.dataset.run = descriptor.id;
  shelf.start(descriptor, frame);
  node('frame-desk').append(frame);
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
    report('已打开 ' + descriptor.plan.label);
  } catch (error) {
    report(error.message);
  } finally {
    submit.disabled = false;
  }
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

async function hideStage() {
  const current = shelf.current();
  if (!current) {
    return;
  }
  node('stop').disabled = true;
  try {
    current.register = await stopRun(current.id);
    current.stopped = true;
    report('已收起 ' + current.plan.label);
  } catch (error) {
    report(error.message);
  }
  updateDesk();
}

async function archiveProof() {
  const source = shelf.closestProofSource();
  if (saving || !source?.snapshot) {
    return;
  }
  saving = true;
  updateDesk();
  try {
    const proof = await saveProof(source.snapshot);
    source.archived.push(proof.id);
    proofs.show(proof);
    report('已存校样 ' + proof.id);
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
node('visit-history').addEventListener('change', event => {
  shelf.select(event.target.value);
  updateDesk();
});
node('inspect').addEventListener('click', inspectCurrent);
node('stop').addEventListener('click', hideStage);
node('save').addEventListener('click', archiveProof);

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

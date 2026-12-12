import { assets } from '../config/catalog.mjs';
import { programs } from '../config/program.mjs';
import { publicScenario } from '../config/scenarios.mjs';
import { escapeHtml, htmlData } from './markup.mjs';

function assetPath(plan, run, id) {
  const scope = plan.cache ?? run;
  return '/exhibits/' + scope + '/' + assets[id].file;
}

function scriptTag(plan, run, tag) {
  const mode = {
    parser: '',
    defer: ' defer',
    async: ' async',
    module: ' type="module"'
  }[tag.mode];
  const panel = tag.panel ? ' data-panel="' + escapeHtml(tag.panel) + '"' : '';
  return '<script src="' + assetPath(plan, run, tag.id) + '" data-exhibit="' +
    escapeHtml(tag.id) + '"' + panel + mode + '></script>';
}

function prefetchTag(plan, run, link) {
  const source = assetPath(plan, run, link.id);
  const as = link.rel === 'preload' ? ' as="script"' : '';
  return '<link rel="' + escapeHtml(link.rel) + '" href="' + source + '"' + as + '>';
}

function shortPanel(panel, index) {
  return `<button class="tab" type="button" data-choose="${escapeHtml(panel.id)}"
    aria-pressed="${index === 0}">
    <span>${escapeHtml(panel.name)}</span><small>${escapeHtml(panel.reference)}</small>
  </button>`;
}

function stageBody(program, plan) {
  const panel = program.panels[0];
  return `
    <header class="stage-title">
      <div><p class="eyebrow">${escapeHtml(program.venue)}</p><h1>${escapeHtml(program.label)}</h1></div>
      <div class="stamp">${escapeHtml(program.stamp)}</div>
    </header>
    <p class="stage-intro">${escapeHtml(program.intro)}</p>
    <nav aria-label="展板选取" class="tabs">${program.panels.map(shortPanel).join('')}</nav>
    <main id="panel" class="panel" data-panel="${escapeHtml(panel.id)}">
      <p class="object-code" id="reference">${escapeHtml(panel.reference)}</p>
      <h2 id="panel-name">${escapeHtml(panel.name)}</h2>
      <p id="excerpt">${escapeHtml(panel.excerpt)}</p>
      <figure class="figcaption">
        <p id="caption">${escapeHtml(panel.caption)}</p>
        <figcaption id="annotated"></figcaption>
      </figure>
    </main>
    <div class="tools" aria-label="展板操作">
      <button id="verify" type="button">校读年代</button>
      <button id="deep" type="button">打开深读</button>
      <button id="voice" type="button">听读说明</button>
    </div>
    <p aria-live="polite" id="stage-status">正文已送达，等待装载</p>
    <section id="result" class="result" aria-label="访客操作结果" hidden></section>
    <footer><span>${escapeHtml(plan.revision)}</span><span id="mount-stamp">展板预览</span></footer>
  `;
}

export function renderStage({ id, plan }) {
  const program = programs[plan.program];
  const data = {
    id,
    program,
    plan: publicScenario(plan),
    buffer: plan.buffer ?? 200
  };
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(program.label)} · ${escapeHtml(plan.label)}</title>
  <link rel="stylesheet" href="/stage/style.css">
  <script type="application/json" id="stage-data">${htmlData(data)}</script>
  <script src="/stage/bootstrap.js"></script>
  ${plan.preload.map(link => prefetchTag(plan, id, link)).join('\n')}
  ${plan.tags.map(tag => scriptTag(plan, id, tag)).join('\n')}
  <script type="module" src="/stage/main.mjs"></script>
</head>
<body>${stageBody(program, plan)}</body>
</html>`;
}

import { escapeHtml as h, listMarkup } from '../stage/markup.mjs';

function cells(values, cell = 'td') {
  return values.map(value => '<' + cell + '>' + h(value) + '</' + cell + '>').join('');
}

function table(labels, rows, empty) {
  if (!rows.length) {
    return '<p>' + h(empty) + '</p>';
  }
  return '<table><thead><tr>' + cells(labels, 'th') +
    '</tr></thead><tbody>' + rows.map(row => '<tr>' + cells(row) + '</tr>').join('') +
    '</tbody></table>';
}

function time(value) {
  return value === null ? '未记录' : value + ' ms';
}

function renderActions(record) {
  return table(['访客动作', '展板', '材料', '确认时点'],
    record.actions.map(item => [item.action, item.panel, item.asset, time(item.time)]),
    '本次未记录实际操作');
}

function renderMaterial(record) {
  const quotes = record.references.map(item => [item.title, item.file, item.role]);
  const lines = record.manifest.lines.map(item => [item.title, item.file, item.panel, item.bytes + ' B']);
  return `<section>
  <h2>用料引文</h2>
  ${table(['材料', '文件', '分工'], quotes, '没有可用引文')}
  <h2>印装清单</h2>
  <p>${h(record.manifest.action)} · ${h(record.manifest.total)} / ${h(record.manifest.limit)} B</p>
  ${table(['料名', '文件', '展板', '估值'], lines, '没有执行材料')}
</section>`;
}

function renderOpening(record) {
  return `<section class="opening">
  <h2>开场记录</h2>
  <dl>
    <dt>开场状态</dt><dd>${h(record.opening.mark)}</dd>
    <dt>开放校读</dt><dd>${h(time(record.opening.at))}</dd>
    <dt>首次操作</dt><dd>${h(time(record.opening.actionAt))}</dd>
    <dt>资源观测</dt><dd>${h(record.reports.observed)} 浏览器条目 / ${h(record.reports.transport)} 本机请求</dd>
  </dl>
</section>`;
}

function renderRepair(record) {
  const issues = record.repair.map(item => [item.line, item.title, item.kind, item.owner, item.detail]);
  return table(['项次', '材料', '交接工种', '责任组', '处理'], issues, '无需补开处理单');
}

export function renderProof(record) {
  const selected = record.selected;
  const credits = record.credits.map(item => item.role + ' ／ ' + item.line);
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${h(record.title)}</title>
  <link rel="stylesheet" href="/proof/style.css">
</head>
<body>
  <main>
    <header>
      <p class="folio">${h(record.venue)} · ${h(record.id)}</p>
      <h1>${h(record.title)}</h1>
      <p>${h(record.scenario)} · ${h(record.revision)} · ${h(record.grade)}</p>
    </header>
    <section class="selected">
      <h2>${h(selected.name)}</h2><p>${h(selected.copy)}</p>
      <p>${h(selected.paper)}</p>
    </section>
    ${renderOpening(record)}
    ${renderMaterial(record)}
    <section><h2>访客动作</h2>${renderActions(record)}</section>
    <section><h2>语音附注</h2>${record.notes.voice.length ? listMarkup(record.notes.voice) : '<p>没有语音附注</p>'}</section>
    <section><h2>技术处理单</h2>${renderRepair(record)}</section>
    <footer>${listMarkup(credits)}<p>来源排演 ${h(record.run)} · ${h(record.createdAt)}</p></footer>
  </main>
</body>
</html>`;
}

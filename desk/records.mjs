import { coverageExtras, coverageRows } from '../capture/coverage.mjs';
import { makeElement } from '../stage/markup.mjs';

const mark = (value, unit) => value === null || value === undefined ? '—' : value + unit;
const ms = value => mark(value, ' ms');
const bytes = value => mark(value, ' B');

const views = {
  scripts: {
    columns: ['材料', '装载方式', '关联板', '状态', '时点'],
    rows: snapshot => snapshot.scripts,
    cells: item => [item.label, item.mode, item.panel, item.status, ms(item.at)],
    warn: item => ['响应失败', '依赖未就绪'].includes(item.status),
    empty: '当前排演没有脚本标签。'
  },
  events: {
    columns: ['序次', '时点', '发生事项', '对象', '详情'],
    rows: snapshot => snapshot.events,
    cells: item => [item.number, ms(item.at), item.label, item.target, item.detail],
    warn: item => item.concern,
    empty: '当前排演还没有发生记录。'
  },
  resources: {
    columns: ['资源', '发起类型', '开始', '完成', '传输', '编码体', '解码体'],
    rows: snapshot => snapshot.resources,
    cells: item => [item.label, item.initiator, ms(item.start), ms(item.response),
      bytes(item.transfer), bytes(item.encoded), bytes(item.decoded)],
    warn: () => false,
    empty: '浏览器尚未给出展务脚本的资源条目。'
  },
  coverage: {
    columns: ['资源', '文件', '声明', '分工', '已见证据'],
    rows: (snapshot, register, plan) => {
      const planned = coverageRows(plan, snapshot, register);
      return planned.concat(coverageExtras(snapshot, planned));
    },
    cells: item => [item.label, item.file, item.mode, item.role, item.state],
    warn: item => item.state === '本机台账未列',
    empty: '当前场次没有脚本材料。'
  },
  register: {
    columns: ['序次', '材料', '状态', '接到请求', '结束', '响应体', '目标'],
    rows: (_, register) => register?.requests ?? [],
    cells: item => [item.number, item.asset, item.status ?? '进行中', ms(item.fromStart),
      ms(item.completed), bytes(item.bytes), item.browserDestination],
    warn: item => item.status !== null && item.status !== 200,
    empty: '读取本机台账后显示请求记录。'
  }
};

export function table(columns, rows, concerns = []) {
  const node = makeElement('table', undefined, 'records');
  const headings = node.createTHead().insertRow();
  const body = node.createTBody();
  for (const column of columns) {
    const heading = makeElement('th', column);
    heading.scope = 'col';
    headings.append(heading);
  }
  for (const [index, row] of rows.entries()) {
    const entry = body.insertRow();
    if (concerns[index]) {
      entry.classList.add('concern');
    }
    for (const value of row) {
      entry.insertCell().textContent = value ?? '—';
    }
  }
  return node;
}

export class TraceDesk {
  constructor(tabs, filterHost, body) {
    this.tabs = tabs;
    this.filterHost = filterHost;
    this.body = body;
    this.view = 'scripts';
    this.item = null;
    this.query = '';
    this.concernsOnly = false;
    this.bind();
    this.render();
  }

  bind() {
    const input = makeElement('input');
    input.placeholder = '如 年代、module、已执行';
    input.type = 'search';
    input.addEventListener('input', () => {
      this.query = input.value.toLocaleLowerCase().trim();
      this.render();
    });
    const label = makeElement('label', '筛选记录');
    label.append(input);
    const checkbox = makeElement('input');
    checkbox.type = 'checkbox';
    checkbox.addEventListener('change', () => {
      this.concernsOnly = checkbox.checked;
      this.render();
    });
    const concernLabel = makeElement('label', '仅看待核');
    concernLabel.prepend(checkbox);
    this.filterHost.replaceChildren(label, concernLabel);
    this.tabs.addEventListener('click', event => {
      const button = event.target.closest('button[data-tab]');
      if (!button) {
        return;
      }
      this.view = button.dataset.tab;
      for (const tab of this.tabs.querySelectorAll('button')) {
        tab.setAttribute('aria-pressed', String(tab === button));
      }
      this.render();
    });
  }

  update(item) {
    this.item = item;
    this.render();
  }

  render() {
    const snapshot = this.item?.snapshot;
    if (!snapshot) {
      this.body.replaceChildren(makeElement('p', '打开场次后查看记录。', 'empty'));
      return;
    }
    const { rows, cells, warn, columns, empty } = views[this.view];
    const entries = rows(snapshot, this.item.register, this.item.plan);
    if (!entries.length) {
      this.body.replaceChildren(makeElement('p', empty, 'empty'));
      return;
    }
    const visible = [];
    const flags = [];
    for (const row of entries) {
      const concern = warn(row);
      const values = cells(row);
      if (this.concernsOnly && !concern) {
        continue;
      }
      if (this.query && !values.join(' ').toLocaleLowerCase().includes(this.query)) {
        continue;
      }
      visible.push(values);
      flags.push(concern);
    }
    const count = makeElement('p', '显示 ' + visible.length + ' / ' + entries.length + ' 条', 'count');
    const rendered = visible.length ? table(columns, visible, flags) : makeElement('p', '无匹配记录。', 'empty');
    this.body.replaceChildren(count, rendered);
  }
}

const formatAt = value => value === null ? '等待' : ms(value);

export function metricItems(snapshot) {
  if (!snapshot) {
    return [['校读开放', '—'], ['装载成本判定', '—'], ['浏览器资源', '—'], ['可用能力', '—']];
  }
  const { summary, budget, stage } = snapshot;
  return [
    ['校读开放', summary.openingLabel + ' · ' + formatAt(summary.openingAt)],
    ['浏览器 load', formatAt(summary.windowAt)],
    ['访客首次确认', formatAt(summary.firstActionAt)],
    ['装载成本判定', budget.condition + ' · ' + bytes(budget.total) + ' / ' + bytes(budget.limit)],
    ['浏览器资源', summary.rows + ' 条 · 实传 ' + bytes(summary.transfer)],
    ['待核记录', summary.failures + ' 条' + (summary.overflow ? ' · 时序池已满' : '')],
    ['当前展板', stage.visibleName],
    ['可用能力', stage.capabilities.length ? stage.capabilities.join(' ／ ') : '等待脚本']
  ];
}

export function renderMetrics(host, snapshot) {
  const node = makeElement('dl');
  for (const [label, value] of metricItems(snapshot)) {
    const row = makeElement('div', undefined, 'metric');
    row.append(makeElement('dt', label), makeElement('dd', value));
    node.append(row);
  }
  host.replaceChildren(node);
}

import {
  bandsInView, intervalPosition, labelForBand, readableRange, styleForBand,
  timeBands, timeTicks, timelineKinds, timeWindow
} from '../capture/timeline.mjs';
import { makeElement } from '../stage/markup.mjs';

const MAX_ROWS = 18;

function labelWith(text, child) {
  const label = makeElement('label', text);
  label.append(child);
  return label;
}

function describeBand(row) {
  const context = [row.target, row.context].filter(Boolean);
  return [labelForBand(row.kind), row.label, readableRange(row), ...context].join(' · ');
}

function renderScale(axis, window) {
  const ticks = timeTicks(window).map(tick => {
    const node = makeElement('span', tick.milliseconds + ' ms', 'time-tick');
    node.style.setProperty('--at', tick.location + '%');
    return node;
  });
  axis.replaceChildren(...ticks);
}

function renderBand(row, window, choose, active) {
  const position = intervalPosition(row, window);
  const { marker, color } = styleForBand(row.kind);
  const button = makeElement('button', undefined, 'time-row');
  button.type = 'button';
  button.dataset.band = row.id;
  button.classList.toggle('time-warning', row.warning);
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', describeBand(row));
  button.title = [row.label, row.target, readableRange(row)].filter(Boolean).join(' · ');
  button.addEventListener('click', () => choose(row.id));

  const name = makeElement('span', row.label, 'time-name');
  const markerLabel = makeElement('small', marker, 'time-kind');
  const track = makeElement('span', undefined, 'time-track');
  const stripe = makeElement('span', undefined, 'time-stripe time-' + color);
  stripe.style.setProperty('--left', position.left + '%');
  stripe.style.setProperty('--width', position.width + '%');
  stripe.classList.toggle('time-clipped', position.clipped);
  track.append(stripe);
  button.append(markerLabel, name, track);
  return button;
}

export class TimelineDesk {
  constructor(host) {
    this.host = host;
    this.item = null;
    this.activeRun = null;
    this.activeBand = null;
    this.filter = '';
    this.kinds = new Set(timelineKinds().map(kind => kind.id));
    this.offset = 0;
    this.page = 0;
    this.mount();
  }

  mount() {
    const tools = makeElement('div', undefined, 'timeline-tools');
    this.query = makeElement('input');
    this.query.type = 'search';
    this.query.placeholder = '如 年代模块';
    this.query.addEventListener('input', () => {
      this.filter = this.query.value;
      this.page = 0;
      this.render();
    });

    this.span = makeElement('select');
    for (const [label, width] of [['整场', 0], ['250 ms', 250], ['500 ms', 500], ['1000 ms', 1000]]) {
      this.span.add(new Option(label, width));
    }
    this.span.addEventListener('change', () => {
      this.offset = 0;
      this.page = 0;
      this.render();
    });

    this.cursor = makeElement('input');
    this.cursor.type = 'range';
    this.cursor.min = '0';
    this.cursor.step = '1';
    this.cursor.value = '0';
    this.cursor.addEventListener('input', () => {
      this.offset = Number(this.cursor.value);
      this.page = 0;
      this.render();
    });
    tools.append(labelWith('查找', this.query), labelWith('视窗', this.span), labelWith('移动视窗', this.cursor));
    this.host.append(tools, this.createLegend());

    this.position = makeElement('p', '', 'hint');
    this.axis = makeElement('div', undefined, 'time-axis');
    this.axis.setAttribute('aria-hidden', 'true');
    this.rows = makeElement('div', undefined, 'time-rows');
    this.detail = makeElement('p', '选取一条记录查看时点。', 'timeline-detail');
    this.paging = makeElement('div', undefined, 'time-paging');
    this.pageInfo = makeElement('span', '', 'hint');
    this.previous = this.pageButton('上一组', -1);
    this.next = this.pageButton('下一组', 1);
    this.paging.append(this.previous, this.pageInfo, this.next);
    this.host.append(this.position, this.axis, this.rows, this.paging, this.detail);
  }

  createLegend() {
    const legend = makeElement('fieldset', undefined, 'timeline-legend');
    legend.append(makeElement('legend', '显示记录'));
    for (const kind of timelineKinds()) {
      const input = makeElement('input');
      input.type = 'checkbox';
      input.checked = true;
      input.addEventListener('change', () => {
        if (input.checked) {
          this.kinds.add(kind.id);
        } else {
          this.kinds.delete(kind.id);
        }
        this.page = 0;
        this.render();
      });
      legend.append(labelWith(kind.label, input));
    }
    return legend;
  }

  pageButton(text, adjustment) {
    const button = makeElement('button', text, 'secondary');
    button.type = 'button';
    button.addEventListener('click', () => {
      this.page += adjustment;
      this.render();
    });
    return button;
  }

  update(item) {
    if (item?.id !== this.activeRun) {
      this.activeRun = item?.id;
      this.activeBand = null;
      this.offset = 0;
      this.page = 0;
    }
    this.item = item;
    if (this.host.closest('details').open) {
      this.render();
    }
  }

  render() {
    const snapshot = this.item?.snapshot;
    if (!snapshot) {
      this.position.textContent = '开始排演后查看浏览器时间轴。';
      this.detail.textContent = '';
      this.cursor.disabled = true;
      this.rows.replaceChildren();
      this.axis.replaceChildren();
      this.paging.hidden = true;
      return;
    }
    const { rows, span } = timeBands(snapshot);
    const range = timeWindow(span, Number(this.span.value), this.offset);
    this.cursor.max = String(span - range.length);
    this.cursor.value = String(range.start);
    this.cursor.disabled = range.length === span;
    this.cursor.setAttribute('aria-valuetext', range.start + ' 至 ' + range.end + ' 毫秒');
    this.position.textContent = snapshot.sceneLabel + ' · 浏览器起点 ' + range.start + '–' + range.end + ' ms';
    renderScale(this.axis, range);

    const visible = bandsInView(rows, range, this.kinds, this.filter);
    const pages = Math.max(1, Math.ceil(visible.length / MAX_ROWS));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.paging.hidden = !visible.length;
    this.previous.disabled = this.page === 0;
    this.next.disabled = this.page >= pages - 1;
    this.pageInfo.textContent = '第 ' + (this.page + 1) + ' / ' + pages + ' 组 · ' + visible.length + ' 条';
    const from = this.page * MAX_ROWS;
    const shown = visible.slice(from, from + MAX_ROWS);
    const elements = shown.map(row => renderBand(row, range, id => this.select(id), row.id === this.activeBand));
    if (!elements.length) {
      elements.push(makeElement('p', '本视窗没有符合条件的记录。', 'empty'));
    }
    const focused = document.activeElement?.dataset.band;
    this.rows.replaceChildren(...elements);
    if (focused) {
      elements.find(item => item.dataset.band === focused)?.focus();
    }
    this.showDetail(visible);
  }

  select(id) {
    this.activeBand = id;
    this.render();
  }

  showDetail(visible) {
    const selected = visible.find(row => row.id === this.activeBand);
    this.detail.textContent = selected ? describeBand(selected) : '选取一条记录查看时点。';
  }
}

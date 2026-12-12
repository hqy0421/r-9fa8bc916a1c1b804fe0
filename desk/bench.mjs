import { makeElement } from '../stage/markup.mjs';

function actionButton(text, className, action, runId, onClick) {
  const button = makeElement('button', text, className);
  button.type = 'button';
  button.dataset.action = action;
  button.dataset.run = runId;
  button.addEventListener('click', () => onClick(runId));
  return button;
}

// 一个 RunPaneView 对应一场排演的稳定卡片。iframe 元素只 append 一次，
// 交换左右只改 data-side 与 CSS 顺序，绝不移动/重载 iframe，因此两场
// 的选板、装载和访客状态始终各自绑定自己的卡片。
export class RunPaneView {
  constructor(item, callbacks) {
    this.item = item;
    this.el = makeElement('article', undefined, 'run-pane');
    this.el.dataset.run = item.id;
    this.el.dataset.side = 'left';
    this.el.setAttribute('aria-label', item.plan.label + '并排排演场');

    this.sideTag = makeElement('span', '左场', 'pane-side-tag');
    this.title = makeElement('h3', item.plan.label, 'pane-title');
    this.revision = makeElement('span', item.plan.revision, 'pane-revision');
    this.state = makeElement('span', shelfStatusPlaceholder(), 'pane-state');
    this.state.dataset.role = 'state';
    this.runCode = makeElement('code', item.id.slice(0, 8), 'pane-run-code');
    this.focusButton = actionButton('核对记录', 'secondary pane-focus', 'focus', item.id,
      id => callbacks.onFocus?.(id));
    this.focusButton.setAttribute('aria-pressed', 'false');

    const headTitle = makeElement('div', undefined, 'pane-heading');
    headTitle.append(this.sideTag, this.title, this.revision, this.runCode);
    const headTools = makeElement('div', undefined, 'pane-head-tools');
    headTools.append(this.state, this.focusButton);
    this.head = makeElement('header', undefined, 'pane-head');
    this.head.append(headTitle, headTools);

    this.frameHost = makeElement('div', undefined, 'pane-frame');
    item.frame.classList.add('stage-frame');
    this.frameHost.append(item.frame);

    this.board = makeElement('span', '当前展板：打开中', 'pane-board');
    this.board.dataset.role = 'board';
    this.meta = makeElement('span', '', 'pane-meta');
    this.meta.dataset.role = 'meta';
    this.saveButton = actionButton('存正式校样', 'pane-save', 'save', item.id,
      id => callbacks.onSave?.(id));
    this.saveButton.disabled = true;
    this.stopButton = actionButton('收起本场', 'secondary pane-stop', 'stop', item.id,
      id => callbacks.onStop?.(id));

    const footInfo = makeElement('div', undefined, 'pane-foot-info');
    footInfo.append(this.board, this.meta);
    const footActions = makeElement('div', undefined, 'pane-foot-actions');
    footActions.append(this.saveButton, this.stopButton);
    this.foot = makeElement('footer', undefined, 'pane-foot');
    this.foot.append(footInfo, footActions);

    this.el.append(this.head, this.frameHost, this.foot);
  }

  sync(shelf, focusedId, saving) {
    this.item = shelf.read(this.item.id) ?? this.item;
    const item = this.item;
    const side = shelf.sideOf(item.id);
    this.el.dataset.side = side;
    this.el.classList.toggle('is-focused', item.id === focusedId);
    this.el.classList.toggle('is-loading', !item.settled && !item.stopped);

    this.sideTag.textContent = side === 'left' ? '左场' : side === 'right' ? '右场' : '附加场';
    this.state.textContent = shelf.statusOf(item);
    this.state.dataset.state = item.stopped ? 'stopped' : item.settled ? 'settled' : 'active';

    if (item.snapshot) {
      this.board.textContent = '当前展板：' + item.snapshot.stage.visibleName;
      this.meta.textContent = '资源 ' + item.snapshot.summary.rows +
        ' · 待核 ' + item.snapshot.summary.failures +
        (item.settled ? ' · 已完成' : ' · 装载中');
    } else {
      this.board.textContent = '当前展板：等待装载';
      this.meta.textContent = '';
    }

    this.focusButton.setAttribute('aria-pressed', String(item.id === focusedId));
    this.saveButton.disabled = Boolean(saving) || !item.snapshot;
    this.stopButton.disabled = Boolean(item.stopped);
  }
}

function shelfStatusPlaceholder() {
  return '打开中';
}

export class BenchDesk {
  constructor(host, swapButton, callbacks) {
    this.host = host;
    this.swapButton = swapButton;
    this.callbacks = callbacks;
    this.panes = new Map();
    this.empty = host.querySelector('#empty-preview');
    this.swapButton.addEventListener('click', () => this.callbacks.onSwap?.());
  }

  attach(item) {
    let view = this.panes.get(item.id);
    if (!view) {
      view = new RunPaneView(item, this.callbacks);
      this.panes.set(item.id, view);
      this.host.append(view.el);
    }
    if (this.empty) {
      this.empty.hidden = true;
    }
    return view;
  }

  remove(id) {
    const view = this.panes.get(id);
    if (view) {
      view.el.remove();
      this.panes.delete(id);
    }
    if (this.empty && this.panes.size === 0) {
      this.empty.hidden = false;
    }
  }

  sync(shelf, focusedId, saving) {
    for (const item of shelf.list()) {
      this.attach(item);
      this.panes.get(item.id).sync(shelf, focusedId, saving);
    }
    for (const id of [...this.panes.keys()]) {
      if (!shelf.read(id)) {
        this.remove(id);
      }
    }
    const canSwap = shelf.slots[0] !== null && shelf.slots[1] !== null;
    this.swapButton.disabled = Boolean(saving) || !canSwap;
  }
}

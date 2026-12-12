import { panelById } from '../config/program.mjs';
import { makeElement, writeText } from './markup.mjs';

const pendingMessages = {
  verify: '年代校读尚未就绪',
  voice: '语音说明尚未就绪',
  deep: '深读尚未就绪'
};

export class PanelDesk {
  constructor(document, exhibit) {
    this.document = document;
    this.exhibit = exhibit;
    this.program = exhibit.config.program;
    this.selected = this.program.panels[0].id;
    this.lastAction = null;
    this.results = [];
    this.status = '正文已送达，等待装载';
    this.result = document.querySelector('#result');
    this.bind();
    this.sync();
  }

  get panel() {
    return panelById(this.program, this.selected);
  }

  bind() {
    for (const button of this.document.querySelectorAll('[data-choose]')) {
      button.addEventListener('click', () => this.choose(button.dataset.choose));
    }
    for (const action of Object.keys(pendingMessages)) {
      this.document.querySelector('#' + action).addEventListener('click', () => this.run(action));
    }
  }

  choose(id) {
    const reader = this.exhibit.lookup('reader');
    if (!reader) {
      this.setStatus('阅读控制尚未就绪');
      return;
    }
    const panel = reader.select(this.program, id);
    if (!panel) {
      return;
    }
    this.selected = panel.id;
    this.result.hidden = true;
    this.setStatus('已选 ' + panel.name);
    this.exhibit.record('panel-selected', { panel: panel.id, asset: reader.asset });
    this.sync();
  }

  run(action) {
    const handler = this.exhibit.lookup(action);
    if (!handler) {
      this.setStatus(pendingMessages[action]);
      this.exhibit.record('action-waiting', { action, panel: this.selected });
      return;
    }
    const result = handler.open(this.panel);
    this.showAction(result);
    this.lastAction = action;
    this.results.push({
      action,
      panel: this.selected,
      title: result.title,
      text: result.lines.join(' / '),
      asset: handler.asset
    });
    this.setStatus(result.title);
    this.exhibit.record('action-confirmed', {
      action,
      panel: this.selected,
      asset: handler.asset
    });
  }

  showAction(result) {
    this.result.replaceChildren(makeElement('h3', result.title));
    for (const line of result.lines) {
      this.result.append(makeElement('p', line));
    }
    this.result.hidden = false;
  }

  paint() {
    const panel = this.panel;
    const formatter = this.exhibit.lookup('formatter');
    this.document.querySelector('#panel').dataset.panel = panel.id;
    writeText(this.document, '#reference', panel.reference);
    writeText(this.document, '#panel-name', panel.name);
    writeText(this.document, '#excerpt', panel.excerpt);
    writeText(this.document, '#caption', formatter?.caption(panel) ?? panel.caption);
    const annotation = this.exhibit.lookup('annotation')?.open(panel);
    writeText(this.document, '#annotated', annotation?.lines[0] ?? '');
    for (const button of this.document.querySelectorAll('[data-choose]')) {
      button.setAttribute('aria-pressed', String(button.dataset.choose === panel.id));
    }
  }

  sync() {
    const names = this.exhibit.named();
    this.paint();
    const indexed = this.exhibit.lookup('catalog')?.find(this.panel.reference);
    const credit = this.exhibit.lookup('credit')?.label(this.panel);
    this.document.querySelector('#reference').title = indexed ? '索引 ／ ' + indexed : '';
    this.document.querySelector('#panel-name').title = credit ?? '';
    const paper = this.exhibit.lookup('paper')?.imprint(this.panel);
    this.document.querySelector('#caption').title = paper ?? '';
    const stamp = this.exhibit.lookup('venue')?.stamp(this.program) ?? '展板预览';
    const reading = this.exhibit.lookup('vocabulary')?.describe(this.panel);
    writeText(this.document, '#mount-stamp', reading ? stamp + ' · ' + reading : stamp);
    this.document.body.dataset.capabilities = names.join(' ');
  }

  setStatus(text) {
    this.status = text;
    writeText(this.document, '#stage-status', text);
  }

  snapshot() {
    return {
      selected: this.selected,
      visibleName: this.panel.name,
      status: this.status,
      lastAction: this.lastAction,
      results: this.results.slice(),
      capabilities: this.exhibit.named()
    };
  }
}

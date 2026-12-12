import { makeElement } from '../stage/markup.mjs';
import { call, readHandoff } from './client.mjs';
import { makePacketButton } from './packet.mjs';
import { table } from './records.mjs';

function selectOptions(select, proofs, placeholder) {
  const previous = select.value;
  const empty = new Option(placeholder, '');
  select.replaceChildren(empty);
  for (const proof of proofs) {
    select.add(new Option(proof.scenario + ' · ' + proof.revision + ' · ' + proof.id, proof.id));
  }
  if (proofs.some(proof => proof.id === previous)) {
    select.value = previous;
  }
}

function printLink(proof) {
  const link = makeElement('a', '打开打印校样');
  link.href = '/print/' + proof.id;
  return link;
}

export class ProofDesk {
  constructor(nodes, report) {
    this.nodes = nodes;
    this.report = report;
    this.records = [];
    this.bind();
  }

  bind() {
    const { form, first, next } = this.nodes;
    form.addEventListener('submit', event => {
      event.preventDefault();
      void this.compare();
    });
    for (const select of [first, next]) {
      select.addEventListener('change', () => this.checkPair());
    }
  }

  async load() {
    this.records = await call('/api/proofs');
    this.refresh();
  }

  refresh() {
    const { first, next } = this.nodes;
    selectOptions(first, this.records, '选择首份校样');
    selectOptions(next, this.records, '选择后续校样');
    this.checkPair();
  }

  checkPair() {
    const { first, next, compare } = this.nodes;
    compare.disabled = !first.value || !next.value || first.value === next.value;
  }

  show(proof) {
    const { spot } = this.nodes;
    const card = makeElement('article', undefined, 'proof-card');
    card.dataset.proof = proof.id;
    const packetPane = makeElement('div');
    packetPane.hidden = true;
    card.append(
      makeElement('h3', proof.grade),
      makeElement('p', proof.scenario + ' · ' + proof.selected.name),
      makeElement('p', proof.manifest.action + ' · ' + proof.manifest.total + ' B'),
      printLink(proof),
      makePacketButton(proof, packetPane, this.report),
      packetPane
    );
    spot.replaceChildren(card);
    this.records.unshift(proof);
    this.refresh();
  }

  async compare() {
    const { first, next, result, compare } = this.nodes;
    const selectedFirst = first.value;
    const selectedNext = next.value;
    compare.disabled = true;
    try {
      const comparison = await readHandoff(selectedFirst, selectedNext);
      if (first.value === selectedFirst && next.value === selectedNext) {
        this.renderComparison(comparison, result);
      }
    } catch (error) {
      this.report(error.message);
    } finally {
      this.checkPair();
    }
  }

  renderComparison(comparison, host) {
    const { delta, common, removed, added } = comparison;
    const columns = ['共同引文', '首份独有', '后份独有'];
    const length = Math.max(common.length, removed.length, added.length);
    const rows = Array.from({ length }, (_, index) => [
      common[index]?.title, removed[index]?.title, added[index]?.title
    ]);
    const difference = (value, unit) => value === null ? '未记录' : value + unit;
    const detail = [
      ['校读时点差', difference(delta.opening, ' ms')],
      ['印装容量差', difference(delta.press, ' B')],
      ['技术处理项差', difference(delta.repair, ' 条')],
      ['本机请求差', difference(delta.transport, ' 次')]
    ];
    host.replaceChildren(makeElement('h3', comparison.designation),
      makeElement('p', comparison.first.revision + ' → ' + comparison.next.revision, 'hint'),
      table(columns, rows), table(['指标', '后份减首份'], detail));
  }
}

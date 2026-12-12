import { makeElement } from '../stage/markup.mjs';
import { call } from './client.mjs';
import { table } from './records.mjs';

function itemRow(item) {
  return [
    item.title,
    item.file,
    item.role,
    item.panels.join('、'),
    item.bytes + ' B',
    item.sha256.slice(0, 10)
  ];
}

function deliver(packet) {
  const body = JSON.stringify(packet, null, 2);
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  const link = makeElement('a');
  link.href = url;
  link.download = 'script-order-' + packet.proof + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function makePacketButton(proof, pane, report) {
  const control = makeElement('button', '查看交接物料', 'secondary');
  control.type = 'button';
  let packet;
  const download = makeElement('button', '下载物料交接包', 'secondary');
  download.type = 'button';
  download.addEventListener('click', () => {
    if (packet) {
      deliver(packet);
    }
  });
  const introduction = makeElement('p', undefined, 'hint');
  control.addEventListener('click', async () => {
    if (packet) {
      pane.hidden = !pane.hidden;
      control.setAttribute('aria-expanded', String(!pane.hidden));
      return;
    }
    control.disabled = true;
    try {
      packet = await call('/api/packets/' + proof.id);
      compose();
    } catch (error) {
      report(error.message);
    } finally {
      control.disabled = false;
    }
  });
  control.setAttribute('aria-expanded', 'false');
  return control;

  function compose() {
    introduction.textContent = packet.panel.name + ' · ' + packet.custody.materialCount +
      ' 件脚本原件 · ' + packet.custody.sourceBytes + ' B';
    const columns = ['物料', '文件', '分工', '配用展板', '原件容量', '校验起始位'];
    const content = packet.files.length ?
      table(columns, packet.files.map(itemRow)) : makeElement('p', '本校样没有可交接的脚本。', 'empty');
    pane.replaceChildren(introduction, content, download);
    pane.hidden = false;
    control.setAttribute('aria-expanded', 'true');
  }
}

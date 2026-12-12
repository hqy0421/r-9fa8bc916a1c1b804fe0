import { createCapture } from '../capture/collector.mjs';
import { PanelDesk } from './panels.mjs';

const exhibit = window.exhibit;
const panel = new PanelDesk(document, exhibit);
const capture = createCapture(exhibit, panel, document);
let dispatchPending = false;
let settled = document.readyState === 'complete';
let revision = 0;

function dispatch(reason) {
  const message = {
    kind: 'script-order:stage',
    id: exhibit.config.id,
    reason,
    settled,
    revision: ++revision,
    snapshot: capture.take()
  };
  window.parent.postMessage(message, location.origin);
}

function schedule() {
  if (dispatchPending) {
    return;
  }
  dispatchPending = true;
  setTimeout(() => {
    dispatchPending = false;
    dispatch('activity');
  }, 15);
}

exhibit.notifications.addEventListener('record', event => {
  if (event.detail.type === 'capability-ready' || event.detail.type === 'capability-replaced') {
    panel.sync();
  }
  schedule();
});

window.addEventListener('load', () => {
  settled = true;
  dispatch('settled');
}, { once: true });

window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== window.parent) {
    return;
  }
  if (event.data?.kind === 'script-order:take' && event.data.id === exhibit.config.id) {
    dispatch('requested');
  }
});

for (const delay of [160, 480, 1200]) {
  setTimeout(() => dispatch('checkpoint'), delay);
}

dispatch('mounted');

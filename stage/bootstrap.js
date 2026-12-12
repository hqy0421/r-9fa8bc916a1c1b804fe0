(() => {
  const config = JSON.parse(document.querySelector('#stage-data').textContent);
  const notifications = new EventTarget();
  const events = [];
  const registry = new Map();
  let sequence = 0;

  function record(type, body = {}) {
    const event = {
      number: ++sequence,
      type,
      at: Math.round(performance.now() * 10) / 10,
      ...body
    };
    events.push(event);
    notifications.dispatchEvent(new CustomEvent('record', { detail: event }));
  }

  function register(name, value, dependencies = []) {
    const source = document.currentScript?.dataset.exhibit ?? value.asset;
    const missing = dependencies.filter(dependency => !registry.has(dependency));
    if (missing.length) {
      record('dependency-missing', { name, asset: source, missing });
      return false;
    }
    if (registry.has(name)) {
      record('capability-replaced', { name, asset: source });
    }
    registry.set(name, value);
    record('capability-ready', { name, asset: source, dependencies });
    return true;
  }

  function watchScript(event) {
    const script = event.target;
    if (!script?.dataset?.exhibit) {
      return;
    }
    const asset = script.dataset.exhibit;
    record(event.type === 'load' ? 'script-loaded' : 'script-unavailable', {
      asset,
      panel: script.dataset.panel ?? null
    });
  }

  performance.setResourceTimingBufferSize(config.buffer);
  performance.addEventListener('resourcetimingbufferfull', () => record('timing-buffer-full'));
  document.addEventListener('load', watchScript, true);
  document.addEventListener('error', watchScript, true);
  document.addEventListener('DOMContentLoaded', () => record('document-ready'));
  window.addEventListener('load', () => record('window-ready'), { once: true });
  window.addEventListener('pageshow', event => record('page-shown', { restored: event.persisted }));
  window.addEventListener('error', event => {
    if (event.filename) {
      const file = new URL(event.filename, location.href).pathname.split('/').pop();
      record('script-exception', { file, detail: event.message });
    }
  });
  window.addEventListener('unhandledrejection', () => record('script-rejected'));
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-choose], #verify, #deep, #voice');
    if (button) {
      record('visitor-input', { action: button.dataset.choose ?? button.id });
    }
  }, true);

  window.exhibit = {
    config,
    record,
    register,
    notifications,
    events: () => events.map(event => ({ ...event })),
    lookup: name => registry.get(name),
    named: () => [...registry.keys()]
  };
  record('observer-started', { revision: config.plan.revision });
})();

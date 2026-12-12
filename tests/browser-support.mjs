import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';

const browserPath = process.env.CHROME_PATH;
const choices = [
  browserPath,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome'
];

export async function until(probe, description, limit = 12000) {
  const start = Date.now();
  let error;
  while (Date.now() - start < limit) {
    try {
      const result = await probe();
      if (result) {
        return result;
      }
    } catch (failure) {
      error = failure;
    }
    await pause(42);
  }
  throw new Error('Timed out: ' + description, { cause: error });
}

function devTools(socket) {
  const pending = new Map();
  let id = 0;
  socket.addEventListener('message', ({ data }) => {
    const response = JSON.parse(data);
    if (pending.has(response.id)) {
      pending.get(response.id)(response);
    }
  });
  return {
    async send(method, params = {}) {
      const next = ++id;
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pending.delete(next);
          reject(new Error('CDP timeout: ' + method));
        }, 13000);
        pending.set(next, response => {
          pending.delete(next);
          clearTimeout(timeout);
          if (response.error) {
            reject(new Error(response.error.message));
          } else {
            resolve(response.result);
          }
        });
        socket.send(JSON.stringify({ id: next, method, params }));
      });
    },
    close() {
      socket.close();
    }
  };
}

export async function browser() {
  const executable = choices.find(choice => choice && existsSync(choice));
  if (!executable) {
    throw new Error('Set CHROME_PATH to a local Chromium executable.');
  }
  const profiles = fileURLToPath(new URL('../.chromium/', import.meta.url));
  await mkdir(profiles, { recursive: true });
  const profile = await mkdtemp(join(profiles, 'headless-'));
  const process = spawn(executable, [
    '--headless=new',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    '--window-size=1400,1100',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-default-apps',
    '--disable-sync',
    '--metrics-recording-only',
    '--no-first-run',
    'about:blank'
  ], { windowsHide: true, stdio: 'ignore' });
  process.on('error', () => {});

  let cdp;
  async function close() {
    cdp?.close();
    if (process.exitCode === null) {
      process.kill();
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }).catch(() => {});
  }
  try {
    const activePort = join(profile, 'DevToolsActivePort');
    const debuggerPort = await until(async () => (await readFile(activePort, 'utf8')).split(/\r?\n/)[0],
      'Chromium remote debugging endpoint');
    const origin = 'http://127.0.0.1:' + debuggerPort;
    const version = await (await fetch(origin + '/json/version')).json();
    const targets = await (await fetch(origin + '/json/list')).json();
    const page = targets.find(target => target.type === 'page');
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    cdp = devTools(socket);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    async function evaluate(expression) {
      const reply = await cdp.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true
      });
      if (reply.exceptionDetails) {
        throw new Error(reply.result.description ?? reply.exceptionDetails.text);
      }
      return reply.result.value;
    }
    async function navigate(url) {
      await cdp.send('Page.navigate', { url });
      await until(() => evaluate('location.href === ' + JSON.stringify(url)), 'navigate ' + url);
    }
    async function click(selector, frame = null) {
      const point = await evaluate(`(() => {
        const frame = ${frame ? 'document.querySelector(' + JSON.stringify(frame) + ')' : 'null'};
        const node = (frame?.contentDocument ?? document).querySelector(${JSON.stringify(selector)});
        if (!node || node.disabled || !node.getClientRects().length) return null;
        node.scrollIntoView({ block: 'nearest' });
        frame?.scrollIntoView({ block: 'nearest' });
        const box = node.getBoundingClientRect();
        const offset = frame?.getBoundingClientRect();
        return {
          x: Math.round((offset?.left ?? 0) + box.x + box.width / 2),
          y: Math.round((offset?.top ?? 0) + box.y + box.height / 2)
        };
      })()`);
      if (!point) {
        throw new Error('Cannot click visible ' + selector);
      }
      for (const type of ['mousePressed', 'mouseReleased']) {
        await cdp.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
      }
    }

    return { close, evaluate, navigate, click, version: version.Browser };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function localJson(origin, route, data) {
  const options = data === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  };
  const response = await fetch(origin + route, options);
  const result = await response.json();
  if (!response.ok) {
    throw new Error(response.status + ': ' + result.error);
  }
  return result;
}

import { assetBody } from './asset-body.mjs';
import { gzipSync } from 'node:zlib';
import { assetIdForFile } from '../config/catalog.mjs';
import { problem, send } from './response.mjs';

const scriptType = 'text/javascript; charset=utf-8';
function waitForSlot(response, delay) {
  if (!delay) {
    return Promise.resolve(true);
  }
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      response.off('close', disconnect);
      resolve(true);
    }, delay);
    function disconnect() {
      clearTimeout(timer);
      resolve(false);
    }
    response.once('close', disconnect);
  });
}

function sessionFor(scope, request, registry) {
  if (scope !== 'revisit') {
    return registry.find(scope);
  }
  const referrer = request.headers.referer;
  if (!referrer) {
    return null;
  }
  const path = new URL(referrer, 'http://127.0.0.1').pathname;
  const result = /^\/stage\/([a-z0-9-]+)$/.exec(path);
  return result ? registry.find(result[1]) : null;
}

export async function serveExhibit(request, response, path, registry) {
  const match = /^\/exhibits\/([a-z0-9-]+)\/([a-z0-9-]+\.(?:mjs|js))$/.exec(path);
  const [, scope, file] = match ?? [];
  const asset = assetIdForFile(file);
  if (!asset) {
    problem(response, 404, '脚本目录没有这份材料');
    return;
  }
  const session = sessionFor(scope, request, registry);
  if (!session) {
    problem(response, 404, '脚本没有对应的排演');
    return;
  }
  const record = registry.beginRequest(session, asset, 'script', path, request.headers);
  const ready = await waitForSlot(response, session.plan.delay[asset]);
  if (!ready) {
    registry.finishRequest(session, record, 'disconnected', 0);
    return;
  }
  if (session.plan.omit.includes(asset)) {
    registry.finishRequest(session, record, 404, 0);
    problem(response, 404, '该场次的原件暂缺');
    return;
  }

  const identity = await assetBody(asset, session.plan.program, session.plan.id);
  const zipped = session.plan.compression.includes(asset) && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '');
  const body = zipped ? gzipSync(identity) : identity;
  const headers = {
    'Content-Type': scriptType,
    'Content-Length': body.byteLength,
    ...(zipped ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {})
  };
  registry.finishRequest(session, record, 200, body.byteLength);
  send(response, 200, body, headers);
}

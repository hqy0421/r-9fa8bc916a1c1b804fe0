export class DeskHttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function call(path, init = {}) {
  const response = await fetch(path, init);
  const result = await response.json();
  if (!response.ok) {
    throw new DeskHttpError(response.status, result.error ?? '本机服务未完成请求');
  }
  return result;
}

function post(path, data) {
  return call(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
}

export function startRun(scenario) {
  return post('/api/runs', { scenario });
}

export function saveProof(runId, snapshot) {
  return post('/api/proofs', { runId, snapshot });
}

export function stopRun(id) {
  return post('/api/runs/' + encodeURIComponent(id) + '/stop', {});
}

export function readRegister(id) {
  return call('/api/runs/' + encodeURIComponent(id));
}

export function readHandoff(first, next) {
  const query = new URLSearchParams({ first, next });
  return call('/api/handoff?' + query);
}

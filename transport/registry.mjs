import { randomUUID } from 'node:crypto';

const RUN_LIMIT = 100;
const RECEIPT_LIMIT = 200;
const ID_LENGTH = 12;

function slug() {
  return randomUUID().slice(0, ID_LENGTH);
}

export function createRegistry() {
  const sessions = new Map();
  const proofs = new Map();

  function start(plan) {
    const session = {
      id: slug(),
      plan,
      startedAt: Date.now(),
      requests: [],
      stoppedAt: null
    };
    sessions.set(session.id, session);
    trim(sessions, RUN_LIMIT);
    return session;
  }

  function beginRequest(session, asset, type, query, headers) {
    if (!session) {
      return null;
    }
    const record = {
      number: session.requests.length + 1,
      asset,
      route: query,
      type,
      fromStart: Date.now() - session.startedAt,
      status: null,
      bytes: null,
      completed: null,
      conditional: Boolean(headers['if-none-match']),
      browserDestination: headers['sec-fetch-dest'] ?? ''
    };
    session.requests.push(record);
    return record;
  }

  function finishRequest(session, record, status, bytes) {
    if (!record || record.completed !== null) {
      return;
    }
    Object.assign(record, {
      status,
      bytes,
      completed: Date.now() - session.startedAt
    });
  }

  function view(session) {
    const count = session.requests.length;
    const pending = session.requests.filter(record => record.completed === null).length;
    return {
      id: session.id,
      scenario: session.plan.id,
      revision: session.plan.revision,
      count,
      pending,
      stoppedAt: session.stoppedAt,
      requests: session.requests.map(record => ({ ...record }))
    };
  }

  function stop(session) {
    session.stoppedAt ??= Date.now() - session.startedAt;
    return view(session);
  }

  function registerProof(record) {
    const proof = {
      ...record,
      id: slug(),
      createdAt: new Date().toISOString()
    };
    proofs.set(proof.id, proof);
    trim(proofs, RECEIPT_LIMIT);
    return proof;
  }

  function listProofs() {
    return [...proofs.values()].reverse().map(proof => ({
      id: proof.id,
      title: proof.title,
      scenario: proof.scenario,
      revision: proof.revision,
      createdAt: proof.createdAt,
      grade: proof.grade
    }));
  }

  return {
    start,
    beginRequest,
    finishRequest,
    view,
    stop,
    registerProof,
    listProofs,
    find: id => sessions.get(id),
    findProof: id => proofs.get(id)
  };
}

function trim(collection, capacity) {
  while (collection.size > capacity) {
    collection.delete(collection.keys().next().value);
  }
}

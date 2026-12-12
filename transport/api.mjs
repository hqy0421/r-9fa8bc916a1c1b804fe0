import { panelById, programs } from '../config/program.mjs';
import { publicScenario, scenarioById, sceneCatalog } from '../config/scenarios.mjs';
import { createProof } from '../proof/publication.mjs';
import { preparePacket } from '../proof/packet.mjs';
import { proofComparison } from '../proof/handoff.mjs';
import { json, notFound, problem, readJson } from './response.mjs';

function beginSession(body, registry, response) {
  const plan = scenarioById(body?.scenario);
  if (!plan) {
    problem(response, 400, '请选择清单中的排演');
    return;
  }
  const session = registry.start(plan);
  json(response, {
    id: session.id,
    stage: '/stage/' + session.id,
    plan: publicScenario(plan)
  }, 201);
}

function usableSnapshot(snapshot) {
  return snapshot?.stage &&
    typeof snapshot.stage.selected === 'string' &&
    Array.isArray(snapshot.events) &&
    Array.isArray(snapshot.resources) &&
    Array.isArray(snapshot.scripts) &&
    snapshot.summary;
}

async function acceptProof(request, response, registry) {
  const body = await readJson(request);
  const runId = body?.runId ?? body?.snapshot?.id;
  const session = registry.find(runId);
  if (!session || !usableSnapshot(body.snapshot) || body.snapshot.id !== session.id) {
    problem(response, 400, '请选取已经打开的排演');
    return;
  }
  const plan = session.plan;
  const program = programs[plan.program];
  const panel = panelById(program, body.snapshot.stage.selected);
  const proof = registry.registerProof(createProof({
    snapshot: body.snapshot,
    register: registry.view(session),
    plan,
    program,
    panel
  }));
  json(response, proof, 201);
}

export async function apiRoute(request, response, url, registry) {
  const method = request.method;
  const path = url.pathname;
  if (method === 'GET' && path === '/api/scenarios') {
    json(response, sceneCatalog());
    return;
  }
  if (method === 'POST' && path === '/api/runs') {
    beginSession(await readJson(request), registry, response);
    return;
  }
  if (path === '/api/proofs') {
    if (method === 'GET') {
      json(response, registry.listProofs());
    } else if (method === 'POST') {
      await acceptProof(request, response, registry);
    } else {
      problem(response, 405, '该入口只接受读取与交卷');
    }
    return;
  }
  if (method === 'GET' && path === '/api/handoff') {
    const first = registry.findProof(url.searchParams.get('first'));
    const next = registry.findProof(url.searchParams.get('next'));
    if (!first || !next) {
      problem(response, 404, '请选择两份已存校样');
      return;
    }
    json(response, proofComparison(first, next));
    return;
  }
  const runRoute = /^\/api\/runs\/([a-z0-9-]+)(\/stop)?$/.exec(path);
  if (runRoute) {
    const [, id, stop] = runRoute;
    const session = registry.find(id);
    if (!session) {
      notFound(response);
    } else if (stop && method === 'POST') {
      json(response, registry.stop(session));
    } else if (!stop && method === 'GET') {
      json(response, registry.view(session));
    } else {
      problem(response, 405, '该排演入口不接受这个动作');
    }
    return;
  }
  const packetRoute = /^\/api\/packets\/([a-z0-9-]+)$/.exec(path);
  if (packetRoute && method === 'GET') {
    const proof = registry.findProof(packetRoute[1]);
    if (proof) {
      json(response, await preparePacket(proof));
    } else {
      notFound(response);
    }
    return;
  }
  const proofRoute = /^\/api\/proofs\/([a-z0-9-]+)$/.exec(path);
  if (proofRoute && method === 'GET') {
    const proof = registry.findProof(proofRoute[1]);
    if (proof) {
      json(response, proof);
    } else {
      notFound(response);
    }
    return;
  }
  notFound(response);
}

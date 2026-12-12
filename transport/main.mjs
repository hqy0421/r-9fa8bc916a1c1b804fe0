import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { apiRoute } from './api.mjs';
import { serveExhibit } from './exhibit-response.mjs';
import { createRegistry } from './registry.mjs';
import { file, html, InputError, notFound, problem } from './response.mjs';
import { renderStage } from '../stage/document.mjs';
import { renderProof } from '../proof/print.mjs';

const staticFile = /^\/(desk|stage|capture|config|proof)\/([a-z0-9-]+\.(mjs|js|css))$/;

export function createBenchServer() {
  const registry = createRegistry();

  async function route(request, response) {
    const url = new URL(request.url, 'http://127.0.0.1');
    const path = url.pathname;
    if (path.startsWith('/api/')) {
      await apiRoute(request, response, url, registry);
      return;
    }
    if (request.method !== 'GET') {
      problem(response, 405, '页面只接受读取');
      return;
    }
    if (path === '/') {
      await file(response, new URL('../desk/index.html', import.meta.url), 'html');
      return;
    }
    if (path === '/favicon.ico') {
      response.writeHead(204);
      response.end();
      return;
    }
    const stage = /^\/stage\/([a-z0-9-]+)$/.exec(path);
    if (stage) {
      const session = registry.find(stage[1]);
      if (session) {
        html(response, renderStage(session));
      } else {
        notFound(response);
      }
      return;
    }
    const proofPath = /^\/print\/([a-z0-9-]+)$/.exec(path);
    if (proofPath) {
      const proof = registry.findProof(proofPath[1]);
      if (proof) {
        html(response, renderProof(proof));
      } else {
        notFound(response);
      }
      return;
    }
    if (path.startsWith('/exhibits/')) {
      await serveExhibit(request, response, path, registry);
      return;
    }
    const asset = staticFile.exec(path);
    if (asset) {
      await file(response, new URL('..' + path, import.meta.url), asset[3]);
      return;
    }
    notFound(response);
  }

  return createServer((request, response) => {
    route(request, response).catch(error => {
      if (error instanceof InputError) {
        problem(response, error.status, error.message);
      } else {
        problem(response, 500, '本机排演服务没有完成请求');
        console.error(error);
      }
    });
  });
}

export async function listenBench(port = 4173) {
  const server = createBenchServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return {
    server,
    origin: 'http://127.0.0.1:' + server.address().port
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const { origin } = await listenBench(Number(process.env.PORT ?? 4173));
  console.log('ScriptOrderBench · ' + origin);
}

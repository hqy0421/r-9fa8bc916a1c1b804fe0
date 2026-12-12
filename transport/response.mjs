import { readFile } from 'node:fs/promises';

const contentTypes = {
  css: 'text/css; charset=utf-8',
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8'
};

export function send(response, status, payload, headers = {}) {
  if (response.destroyed || response.writableEnded) {
    return;
  }
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    ...headers
  });
  response.end(payload);
}

export function html(response, body, status = 200) {
  send(response, status, body, { 'Content-Type': contentTypes.html });
}

export function json(response, body, status = 200) {
  send(response, status, JSON.stringify(body), { 'Content-Type': contentTypes.json });
}

export function problem(response, status, message) {
  json(response, { error: message }, status);
}

export async function readJson(request, capacity = 256000) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > capacity) {
      throw new InputError('交卷超出单份容量', 413);
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new InputError('需要有效的记录对象', 400);
  }
}

export async function file(response, absolutePath, extension) {
  try {
    const data = await readFile(absolutePath);
    send(response, 200, data, {
      'Content-Type': contentTypes[extension] ?? 'application/octet-stream',
      'Content-Length': data.byteLength
    });
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'EISDIR') {
      throw error;
    }
    problem(response, 404, '未找到本地文件');
  }
}

export function notFound(response) {
  problem(response, 404, '没有对应的本地入口');
}

export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

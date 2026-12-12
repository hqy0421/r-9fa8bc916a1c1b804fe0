import { createHash } from 'node:crypto';
import { assetBody } from '../transport/asset-body.mjs';
import { assets } from '../config/catalog.mjs';

function itemMap(manifest) {
  const map = new Map();
  for (const line of manifest.lines) {
    if (!assets[line.asset]) {
      continue;
    }
    let item = map.get(line.asset);
    if (!item) {
      item = { asset: line.asset, title: line.title, role: line.role, panels: [], estimate: line.bytes };
      map.set(item.asset, item);
    }
    if (line.panel && !item.panels.includes(line.panel)) {
      item.panels.push(line.panel);
    }
  }
  return map;
}

async function attachSource(item, proof) {
  const entry = assets[item.asset];
  const body = await assetBody(item.asset, proof.program, proof.scenarioId);
  return {
    ...item,
    file: entry.file,
    bytes: body.byteLength,
    sha256: createHash('sha256').update(body).digest('hex'),
    encoding: 'base64',
    content: body.toString('base64')
  };
}

export async function preparePacket(proof) {
  const inventory = itemMap(proof.manifest);
  const files = await Promise.all([...inventory.values()].map(item => attachSource(item, proof)));
  const materialCount = files.length;
  const sourceBytes = files.reduce((total, file) => total + file.bytes, 0);
  return {
    format: 'script-order-production-packet/v1',
    proof: proof.id,
    run: proof.run,
    program: proof.program,
    revision: proof.revision,
    panel: proof.selected,
    custody: {
      title: proof.title,
      venue: proof.venue,
      registered: proof.createdAt,
      sourceBytes,
      materialCount,
      references: proof.references
    },
    files
  };
}

import { assets, describeInventory, roleOrder } from '../config/catalog.mjs';

export function resourceAsset(value) {
  const pathname = new URL(value, 'http://127.0.0.1').pathname;
  const parts = pathname.split('/');
  if (parts.length !== 4 || parts[1] !== 'exhibits') {
    return null;
  }
  return Object.keys(assets).find(id => assets[id].file === parts[3]) ?? null;
}

function rounded(value) {
  return Math.round(value * 10) / 10;
}

export function sampleResources(performance) {
  const rows = [];
  for (const item of performance.getEntriesByType('resource')) {
    const asset = resourceAsset(item.name);
    if (!asset) {
      continue;
    }
    rows.push({
      asset,
      file: assets[asset].file,
      role: assets[asset].role,
      label: assets[asset].label,
      path: new URL(item.name).pathname,
      initiator: item.initiatorType,
      start: rounded(item.startTime),
      response: rounded(item.responseEnd),
      duration: rounded(item.duration),
      transfer: item.transferSize,
      encoded: item.encodedBodySize,
      decoded: item.decodedBodySize
    });
  }
  return rows.sort((left, right) => left.start - right.start);
}

export function ingressBudget(resources, limit) {
  const items = describeInventory(resources.map(resource => resource.asset));
  const bands = roleOrder().flatMap(role => {
    const members = items.filter(item => item.role === role);
    if (!members.length) {
      return [];
    }
    return [{
      role,
      assets: members.map(item => item.id),
      bytes: members.reduce((total, item) => total + item.estimate, 0)
    }];
  });
  const total = bands.reduce((sum, band) => sum + band.bytes, 0);
  return {
    total,
    limit,
    bands,
    headroom: limit - total,
    condition: total <= limit ? '额度内' : '超排演额度'
  };
}

export function resourceStats(resources) {
  const assets = new Set();
  const initiators = new Map();
  let decoded = 0;
  let transfer = 0;
  let last = 0;
  for (const entry of resources) {
    assets.add(entry.asset);
    const frequency = initiators.get(entry.initiator) ?? 0;
    initiators.set(entry.initiator, frequency + 1);
    decoded += entry.decoded;
    transfer += entry.transfer;
    last = Math.max(last, entry.response);
  }
  return {
    rows: resources.length,
    unique: assets.size,
    decoded,
    transfer,
    last,
    initiators: Array.from(initiators, ([name, count]) => ({ name, count }))
  };
}

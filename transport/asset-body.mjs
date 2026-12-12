import { readFile } from 'node:fs/promises';
import { assets } from '../config/catalog.mjs';
import { programs } from '../config/program.mjs';

const ordinaryFiles = new Map();
const microscopy = ['边缘剥落', '芯材留痕', '重整记录', '初次移交', '位置复核', '纹理对读'];
const positions = ['外侧下部', '背面中段', '西侧搭接', '内沿以北', '登记面居中', '上缘转角'];

function accessionRegister(program) {
  const rows = [];
  for (let index = 0; index < 960; index += 1) {
    const panel = program.panels[index % program.panels.length];
    const category = microscopy[Math.floor(index / 17) % microscopy.length];
    const point = positions[Math.floor(index / 9) % positions.length];
    rows.push({
      item: program.stamp + '-' + (10000 + index),
      panel: panel.id,
      category,
      point
    });
  }
  return rows;
}

async function ordinaryFile(asset) {
  if (!ordinaryFiles.has(asset)) {
    const file = assets[asset].file;
    const pending = readFile(new URL('../exhibits/' + file, import.meta.url));
    ordinaryFiles.set(asset, pending);
    pending.catch(() => ordinaryFiles.delete(asset));
  }
  return ordinaryFiles.get(asset);
}

export async function assetBody(asset, programId, scenarioId) {
  const script = await ordinaryFile(asset);
  if (asset === 'vocabulary') {
    const rows = accessionRegister(programs[programId]);
    const head = 'window.exhibit.accessions = ' + JSON.stringify(rows) + ';\n';
    return Buffer.concat([Buffer.from(head), script]);
  }
  if (asset === 'chronicle' && scenarioId === 'revision') {
    const footer = '\nwindow.exhibit.record("revision-file", { asset: "chronicle", revision: "潮痕复校" });\n';
    return Buffer.concat([script, Buffer.from(footer)]);
  }
  return script;
}

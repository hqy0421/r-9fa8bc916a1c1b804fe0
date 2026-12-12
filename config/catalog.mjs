export const assets = Object.freeze({
  reader: { file: 'reader.js', label: '阅读控制', role: '正文', estimate: 1150 },
  glossary: { file: 'glossary.js', label: '定位词表', role: '正文', estimate: 850 },
  formatter: { file: 'formatter.js', label: '题注格式器', role: '正文', estimate: 900 },
  dates: { file: 'dates.mjs', label: '年代模块', role: '校读', estimate: 1200 },
  'dates-data': { file: 'dates-data.mjs', label: '年代数据', role: '校读', estimate: 670 },
  chronicle: { file: 'chronicle.js', label: '原件年表', role: '校读', estimate: 1400 },
  'chronicle-alt': { file: 'chronicle-alt.js', label: '馆方核准替本', role: '校读', estimate: 1030 },
  vocabulary: { file: 'vocabulary.js', label: '压缩图录', role: '正文', estimate: 41500 },
  voice: { file: 'voice.js', label: '语音说明', role: '补充', estimate: 940 },
  deep: { file: 'deep.mjs', label: '深读模块', role: '深读', estimate: 1100 },
  'deep-notes': { file: 'deep-notes.mjs', label: '深读注记', role: '深读', estimate: 770 },
  'deep-common': { file: 'deep-common.mjs', label: '通用引文', role: '深读', estimate: 560 },
  annotation: { file: 'annotation.js', label: '合用注释', role: '装订', estimate: 760 },
  catalog: { file: 'catalog-index.js', label: '藏品索引', role: '补充', estimate: 710 },
  credit: { file: 'credit.js', label: '铭牌核对', role: '装订', estimate: 750 },
  venue: { file: 'venue.js', label: '展厅铭牌', role: '装订', estimate: 550 },
  glossaryPrint: { file: 'glossary-print.js', label: '纸面引文表', role: '物料', estimate: 720 }
});

const assetFiles = new Map(Object.entries(assets).map(([id, asset]) => [asset.file, id]));

export const moduleImports = Object.freeze({
  dates: ['dates-data'],
  deep: ['deep-notes', 'deep-common'],
  'deep-notes': ['deep-common']
});

export function assetIdForFile(file) {
  return assetFiles.get(file);
}

export function listClosure(roots) {
  const visited = new Set();
  function collect(id) {
    if (!assets[id] || visited.has(id)) {
      return;
    }
    visited.add(id);
    for (const child of moduleImports[id] ?? []) {
      collect(child);
    }
  }
  for (const root of roots) {
    collect(root);
  }
  return [...visited];
}

export function describeInventory(ids) {
  return [...new Set(ids)].filter(id => assets[id]).map(id => ({ id, ...assets[id] }));
}

export function roleOrder() {
  return ['正文', '校读', '深读', '补充', '装订', '物料'];
}

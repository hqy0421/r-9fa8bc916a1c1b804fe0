const defer = (id, extras = {}) => ({ id, mode: 'defer', ...extras });
const asyncTag = id => ({ id, mode: 'async' });
const moduleTag = id => ({ id, mode: 'module' });
const parser = id => ({ id, mode: 'parser' });

const base = {
  program: 'tide',
  revision: '潮痕初校',
  pressLimit: 12000,
  networkLimit: 18000,
  cutoff: 360,
  quote: ['reader'],
  proofOnly: [],
  delay: {},
  compression: [],
  omit: [],
  preload: [],
  alternate: {},
  note: ''
};

const plans = [
  {
    id: 'standard',
    label: '标准开场',
    purpose: '使用延后阅读控制建立可复验的对照。',
    tags: [defer('reader'), defer('glossary'), defer('formatter'), defer('chronicle'), defer('glossaryPrint')],
    delay: { reader: 50, glossary: 90, chronicle: 130 },
    quote: ['reader', 'glossary', 'formatter', 'chronicle', 'glossaryPrint'],
    note: '同类经典脚本以页内声明次序执行。'
  },
  {
    id: 'early',
    label: '慢启选板',
    purpose: '可见正文先到，阅读控制随后到达。',
    tags: [asyncTag('reader'), defer('chronicle')],
    delay: { reader: 2600, chronicle: 90 },
    quote: ['reader', 'chronicle']
  },
  {
    id: 'async',
    label: '乱序题注',
    purpose: '比较异步读入下的题注生成和词表交接。',
    tags: [defer('reader'), asyncTag('glossary'), asyncTag('formatter'), defer('chronicle')],
    delay: { glossary: 1100, formatter: 32 },
    quote: ['reader', 'glossary', 'formatter', 'chronicle']
  },
  {
    id: 'module',
    label: '模块年代',
    purpose: '文档事件与含异步核对的年代模块分别可见。',
    tags: [defer('reader'), moduleTag('dates')],
    delay: { reader: 55, 'dates-data': 120 },
    quote: ['reader', 'dates']
  },
  {
    id: 'fast',
    label: '梭影换场',
    purpose: '用不同展览、版次和脚本响应切换排演。',
    program: 'loom',
    revision: '梭影校一',
    tags: [defer('reader'), defer('chronicle'), defer('credit')],
    delay: { reader: 15, chronicle: 30 },
    quote: ['reader', 'chronicle', 'credit']
  },
  {
    id: 'compact',
    label: '压缩图录',
    purpose: '检查同一份图录经 HTTP 压缩后的体积及实际印装物料。',
    tags: [defer('reader'), asyncTag('vocabulary'), defer('chronicle')],
    compression: ['vocabulary'],
    proofOnly: ['glossaryPrint'],
    quote: ['reader', 'vocabulary', 'chronicle'],
    pressLimit: 16000,
    networkLimit: 5800
  },
  {
    id: 'preload',
    label: '预热年表',
    purpose: '开场前预热模块年表及可选参考，观察它们的实际用途。',
    tags: [defer('reader'), moduleTag('dates')],
    preload: [{ id: 'dates', rel: 'preload' }, { id: 'voice', rel: 'preload' }],
    delay: { dates: 120, 'dates-data': 100 },
    quote: ['reader', 'dates', 'voice']
  },
  {
    id: 'supplement',
    label: '迟到语音',
    purpose: '正文先可读，语音说明在开场线后到达。',
    tags: [defer('reader'), defer('chronicle'), asyncTag('voice')],
    delay: { voice: 2500, reader: 30, chronicle: 80 },
    quote: ['reader', 'chronicle', 'voice']
  },
  {
    id: 'alternate',
    label: '年表替本',
    purpose: '原件响应暂缺，馆方核准的替本可供交接。',
    tags: [defer('reader'), asyncTag('chronicle')],
    omit: ['chronicle'],
    alternate: { chronicle: 'chronicle-alt' },
    quote: ['reader', 'chronicle']
  },
  {
    id: 'alt-check',
    label: '替本预检',
    purpose: '直接打开馆方登记副本，供开场前人工验读。',
    tags: [defer('reader'), defer('chronicle-alt')],
    quote: ['reader', 'chronicle-alt']
  },
  {
    id: 'deep',
    label: '按需深读',
    purpose: '深读含通用引文及跨文件的注记。',
    tags: [defer('reader'), defer('chronicle'), moduleTag('deep')],
    quote: ['reader', 'chronicle', 'deep']
  },
  {
    id: 'revisit',
    label: '交接复开',
    purpose: '复开同一展览，检查脚本交接是否适用于本版。',
    tags: [defer('reader'), defer('chronicle'), defer('annotation', { panel: 'salt' })],
    cache: 'revisit',
    delay: { chronicle: 100 },
    quote: ['reader', 'chronicle', 'annotation']
  },
  {
    id: 'revision',
    label: '换版复开',
    purpose: '以相同文件名复查调整后的展览版本。',
    revision: '潮痕复校',
    tags: [defer('reader'), defer('chronicle'), defer('annotation', { panel: 'salt' })],
    cache: 'revisit',
    delay: { chronicle: 100 },
    quote: ['reader', 'chronicle', 'annotation']
  },
  {
    id: 'twins',
    label: '双板合用注释',
    purpose: '主板与侧板共用一份注释材料。',
    tags: [defer('reader'), defer('chronicle'), defer('annotation', { panel: 'salt' }), defer('annotation', { panel: 'jetty' })],
    quote: ['reader', 'chronicle', 'annotation']
  },
  {
    id: 'crowd',
    label: '长单巡检',
    purpose: '多个快慢不同的脚本一起进入浏览器采样。',
    tags: [defer('reader'), defer('glossary'), defer('formatter'), moduleTag('dates'), asyncTag('voice'),
      asyncTag('catalog'), defer('credit'), parser('venue')],
    delay: { voice: 550, catalog: 310, reader: 25, glossary: 50 },
    buffer: 4,
    quote: ['reader', 'glossary', 'formatter', 'dates', 'voice', 'catalog', 'credit', 'venue']
  },
  {
    id: 'close',
    label: '可提前收场',
    purpose: '在慢年代资源仍在途时结束排演。',
    tags: [defer('reader'), asyncTag('chronicle')],
    delay: { reader: 30, chronicle: 6000 },
    quote: ['reader', 'chronicle']
  }
];

export const scenarios = Object.freeze(Object.fromEntries(plans.map(plan => [
  plan.id,
  Object.freeze({ ...base, ...plan })
])));

export function scenarioById(id) {
  return Object.hasOwn(scenarios, id) ? scenarios[id] : null;
}

export function publicScenario(plan) {
  return {
    id: plan.id,
    label: plan.label,
    purpose: plan.purpose,
    program: plan.program,
    revision: plan.revision,
    tags: plan.tags,
    alternate: plan.alternate,
    proofOnly: plan.proofOnly,
    cutoff: plan.cutoff,
    note: plan.note,
    networkLimit: plan.networkLimit,
    pressLimit: plan.pressLimit
  };
}

export function sceneCatalog() {
  return plans.map(plan => publicScenario(scenarios[plan.id]));
}

import { assets } from '../config/catalog.mjs';

export const eventLabels = Object.freeze({
  'observer-started': '记录开始',
  'document-ready': '文档就绪',
  'window-ready': '浏览器 load',
  'page-shown': '页面呈现',
  'evaluated': '脚本执行',
  'module-entered': '模块开始',
  'script-loaded': '标签完成',
  'script-unavailable': '标签失败',
  'script-exception': '脚本错误',
  'script-rejected': '异步异常',
  'dependency-missing': '依赖未就绪',
  'capability-ready': '能力就绪',
  'capability-replaced': '能力替换',
  'visitor-input': '访客操作',
  'panel-selected': '已选展板',
  'action-waiting': '操作待料',
  'action-confirmed': '操作确认',
  'timing-buffer-full': '时序记录池已满',
  'revision-file': '版次文件'
});

const errorTypes = new Set([
  'dependency-missing',
  'script-unavailable',
  'script-exception',
  'script-rejected'
]);

export function toEventRow(event) {
  const label = eventLabels[event.type] ?? event.type;
  const target = assets[event.asset]?.label ?? event.file ?? event.name ?? event.action ?? '';
  const detail = event.missing?.join('、') ?? event.panel ?? event.revision ?? event.detail ?? '';
  return { ...event, label, target, detail, concern: errorTypes.has(event.type) };
}

export function scriptRows(document, events) {
  return Array.from(document.querySelectorAll('script[data-exhibit]'), node => {
    const asset = node.dataset.exhibit;
    const panel = node.dataset.panel ?? null;
    const relevant = events.filter(event => event.asset === asset);
    const last = (type) => relevant.findLast(event => (
      event.type === type && (!panel || !event.panel || event.panel === panel)
    ));
    const error = last('script-unavailable');
    const skipped = last('dependency-missing');
    const evaluated = last('evaluated');
    const loaded = last('script-loaded');
    const mode = node.type === 'module' ? 'module' :
      node.async ? 'async' : node.defer ? 'defer' : 'parser';
    return {
      asset,
      label: assets[asset].label,
      path: new URL(node.src).pathname,
      panel,
      mode,
      status: error ? '响应失败' : skipped ? '依赖未就绪' :
        evaluated ? '已执行' : loaded ? '标签完成' : '等待响应',
      at: (error ?? evaluated ?? loaded)?.at ?? null
    };
  });
}

export function stageMilestones(events) {
  const find = type => events.find(event => event.type === type)?.at ?? null;
  return {
    documentAt: find('document-ready'),
    windowAt: find('window-ready'),
    shownAt: find('page-shown'),
    firstActionAt: find('action-confirmed'),
    failures: events.filter(event => errorTypes.has(event.type)).length,
    executions: events.filter(event => event.type === 'evaluated').length,
    overflow: events.some(event => event.type === 'timing-buffer-full')
  };
}

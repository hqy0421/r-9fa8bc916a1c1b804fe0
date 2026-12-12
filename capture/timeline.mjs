const kinds = {
  scripts: { label: '脚本执行', marker: '脚本', color: 'olive' },
  milestones: { label: '文档阶段', marker: '文档', color: 'earth' },
  visitor: { label: '访客操作', marker: '操作', color: 'amber' },
  resources: { label: '浏览器响应', marker: '请求', color: 'ink' }
};

const eventKinds = new Map([
  ['document-ready', 'milestones'],
  ['window-ready', 'milestones'],
  ['page-shown', 'milestones'],
  ['module-entered', 'scripts'],
  ['evaluated', 'scripts'],
  ['script-unavailable', 'scripts'],
  ['dependency-missing', 'scripts'],
  ['capability-ready', 'scripts'],
  ['visitor-input', 'visitor'],
  ['panel-selected', 'visitor'],
  ['action-confirmed', 'visitor'],
  ['action-waiting', 'visitor']
]);

export function timelineKinds() {
  return Object.entries(kinds).map(([id, details]) => ({ id, ...details }));
}

function eventsFor(snapshot) {
  const items = [];
  for (const event of snapshot.events) {
    const kind = eventKinds.get(event.type);
    if (!kind || !Number.isFinite(event.at)) {
      continue;
    }
    items.push({
      id: 'event-' + event.number,
      kind,
      start: event.at,
      end: event.at,
      label: event.label,
      target: event.target,
      context: event.detail,
      warning: event.concern
    });
  }
  return items;
}

function resourcesFor(snapshot) {
  const items = [];
  for (const resource of snapshot.resources) {
    if (!Number.isFinite(resource.start) || !Number.isFinite(resource.response)) {
      continue;
    }
    items.push({
      id: [resource.path, resource.initiator, resource.start, resource.response].join('|'),
      kind: 'resources',
      start: resource.start,
      end: Math.max(resource.response, resource.start),
      label: resource.label,
      target: resource.file,
      context: resource.initiator + ' · ' + resource.encoded + ' B 编码体',
      warning: false
    });
  }
  return items;
}

export function timeBands(snapshot) {
  const rows = [...eventsFor(snapshot), ...resourcesFor(snapshot)];
  const last = rows.reduce((time, item) => Math.max(time, item.end), 0);
  return {
    span: Math.max(Math.ceil(last / 50) * 50, 100),
    rows: rows.sort((first, next) => first.start - next.start || first.end - next.end)
  };
}

function matchesFilter(item, selected, phrase) {
  if (!selected.has(item.kind)) {
    return false;
  }
  return !phrase || [item.label, item.target, item.context, kinds[item.kind].label].join(' ')
    .toLocaleLowerCase().includes(phrase);
}

export function bandsInView(rows, window, selected, query) {
  const phrase = query.trim().toLocaleLowerCase();
  const matching = [];
  for (const row of rows) {
    if (row.end < window.start || row.start > window.end || !matchesFilter(row, selected, phrase)) {
      continue;
    }
    matching.push(row);
  }
  return matching;
}

export function timeWindow(total, width, cursor) {
  const length = width ? Math.min(total, width) : total;
  const start = Math.min(Math.max(0, cursor), total - length);
  return { start, end: start + length, length };
}

export function intervalPosition(item, range) {
  const start = Math.max(range.start, Math.min(item.start, range.end));
  const end = Math.max(start, Math.min(item.end, range.end));
  return {
    left: (start - range.start) / range.length * 100,
    width: (end - start) / range.length * 100,
    clipped: item.start < range.start || item.end > range.end
  };
}

function fixed(value) {
  return Math.round(value * 10) / 10;
}

export function timeTicks(range) {
  return Array.from({ length: 5 }, (_, index) => ({
    location: index * 25,
    milliseconds: fixed(range.start + range.length * index / 4)
  }));
}

export function readableRange(row) {
  const started = fixed(row.start);
  const ended = fixed(row.end);
  return ended === started ? started + ' ms' : started + '–' + ended + ' ms';
}

export function labelForBand(kind) {
  return kinds[kind].label;
}

export function styleForBand(kind) {
  const { marker, color } = kinds[kind];
  return { marker, color };
}

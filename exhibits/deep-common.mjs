const citations = {
  tide: '岸线巡检档案 · 港务组编次三',
  loom: '修复工坊展线手册 · 复核本'
};

export function commonCitation(program) {
  return citations[program.id] ?? program.venue;
}

export function leadReading(program, panel) {
  return panel.reference + ' ／ ' + commonCitation(program);
}

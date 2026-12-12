(() => {
  const indexes = new Map([
    ['salt', '盐线图录 A-18'],
    ['jetty', '木构图录 B-42'],
    ['shuttle', '木梭图录 C-13'],
    ['weave', '织片图录 D-27']
  ]);
  const exhibit = window.exhibit;
  const entries = new Map();
  for (const item of exhibit.accessions) {
    const panel = entries.get(item.panel) ?? [];
    panel.push(item);
    entries.set(item.panel, panel);
  }
  exhibit.record('evaluated', { asset: 'vocabulary' });
  exhibit.register('vocabulary', {
    asset: 'vocabulary',
    describe(panel) {
      const list = entries.get(panel.id) ?? [];
      const heading = indexes.get(panel.id) ?? '展馆通用图录';
      return list.length ? heading + ' · ' + list.length + ' 条编目' : heading;
    }
  });
})();

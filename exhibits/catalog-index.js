(() => {
  const exhibit = window.exhibit;
  const map = new Map(exhibit.config.program.panels.map(panel => [panel.reference, panel.id]));
  exhibit.record('evaluated', { asset: 'catalog' });
  exhibit.register('catalog', {
    asset: 'catalog',
    find(reference) {
      return map.get(reference);
    }
  });
})();

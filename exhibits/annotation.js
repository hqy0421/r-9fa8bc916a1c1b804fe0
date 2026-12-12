(() => {
  const exhibit = window.exhibit;
  const panel = document.currentScript.dataset.panel;
  exhibit.record('evaluated', { asset: 'annotation', panel });
  exhibit.register('annotation', {
    asset: 'annotation',
    open(item) {
      if (item.id !== panel) {
        return null;
      }
      return {
        title: '合用注释',
        lines: ['装订注释 ／ ' + item.reference + ' ／ ' + item.print]
      };
    }
  });
})();

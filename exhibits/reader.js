(() => {
  const exhibit = window.exhibit;
  exhibit.record('evaluated', { asset: 'reader' });
  exhibit.register('reader', {
    asset: 'reader',
    select(program, requested) {
      return program.panels.find(panel => panel.id === requested);
    }
  });
})();

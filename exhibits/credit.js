(() => {
  const exhibit = window.exhibit;
  exhibit.record('evaluated', { asset: 'credit' });
  exhibit.register('credit', {
    asset: 'credit',
    label(panel) {
      return '展务复核 ／ ' + exhibit.config.program.stamp + ' ／ ' + panel.reference;
    }
  });
})();

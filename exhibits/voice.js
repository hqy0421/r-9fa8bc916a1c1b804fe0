(() => {
  const exhibit = window.exhibit;
  exhibit.record('evaluated', { asset: 'voice' });
  exhibit.register('voice', {
    asset: 'voice',
    open(panel) {
      return { title: '听读说明', lines: panel.voices };
    }
  });
})();

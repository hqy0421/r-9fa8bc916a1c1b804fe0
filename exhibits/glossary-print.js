(() => {
  const exhibit = window.exhibit;
  exhibit.record('evaluated', { asset: 'glossaryPrint' });
  exhibit.register('paper', {
    asset: 'glossaryPrint',
    imprint(panel) {
      return '纸面引文 ' + panel.reference + ' ／ ' + panel.print;
    }
  });
})();

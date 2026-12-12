(() => {
  const exhibit = window.exhibit;
  exhibit.record('evaluated', { asset: 'chronicle' });
  exhibit.register('verify', {
    asset: 'chronicle',
    open(panel) {
      return {
        title: '年代已核对',
        lines: [
          panel.reference + ' · ' + panel.year + ' 年',
          '原件登记 ／ ' + exhibit.config.program.stamp
        ]
      };
    }
  });
})();

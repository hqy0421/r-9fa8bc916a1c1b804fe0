(() => {
  const exhibit = window.exhibit;
  exhibit.record('evaluated', { asset: 'chronicle-alt' });
  exhibit.register('verify', {
    asset: 'chronicle-alt',
    open(panel) {
      return {
        title: '年代已用替本核对',
        lines: [
          panel.reference + ' · ' + panel.year + ' 年',
          '馆方登记副本 ／ 抄记 ' + exhibit.config.program.stamp
        ]
      };
    }
  });
})();

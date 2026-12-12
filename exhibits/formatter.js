(() => {
  const exhibit = window.exhibit;
  exhibit.record('evaluated', { asset: 'formatter' });
  exhibit.register('formatter', {
    asset: 'formatter',
    caption(panel) {
      const address = exhibit.lookup('glossary').locate(panel.caption);
      return '定位件 ' + address.item + ' ／ ' + address.place;
    }
  }, ['glossary']);
})();

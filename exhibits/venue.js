(() => {
  const exhibit = window.exhibit;
  exhibit.record('evaluated', { asset: 'venue' });
  exhibit.register('venue', {
    asset: 'venue',
    stamp(program) {
      return program.venue + ' ／ ' + program.stamp;
    }
  });
})();

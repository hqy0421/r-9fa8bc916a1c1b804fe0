(() => {
  const exhibit = window.exhibit;
  const expansion = {
    '盐尺 A': '盐痕留存标尺',
    '构件 B': '原栈桥木构件',
    '木梭 C': '落梭示范原件',
    '织片 D': '修复前织纹样片'
  };
  exhibit.record('evaluated', { asset: 'glossary' });
  exhibit.register('glossary', {
    asset: 'glossary',
    locate(text) {
      const [key, place] = text.split(' · ');
      return { item: expansion[key] ?? key, place };
    }
  });
})();

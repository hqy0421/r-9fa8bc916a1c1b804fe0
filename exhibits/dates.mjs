import { awaitIndex, noteFor } from './dates-data.mjs';

const exhibit = window.exhibit;
exhibit.record('module-entered', { asset: 'dates' });
const entries = await awaitIndex();

exhibit.record('evaluated', { asset: 'dates', entries: Object.keys(entries).length });
exhibit.register('verify', {
  asset: 'dates',
  open(panel) {
    const note = noteFor(panel);
    return {
      title: '年代已核对',
      lines: [
        panel.reference + ' · ' + panel.year + ' 年',
        note.edition + ' ／ ' + note.confidence
      ]
    };
  }
});

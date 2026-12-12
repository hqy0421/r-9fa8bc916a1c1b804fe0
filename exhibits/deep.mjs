import { noteLines, yearLink } from './deep-notes.mjs';
import { leadReading } from './deep-common.mjs';

const exhibit = window.exhibit;
const program = exhibit.config.program;
exhibit.record('evaluated', { asset: 'deep' });
exhibit.register('deep', {
  asset: 'deep',
  open(panel) {
    return {
      title: '展板深读',
      lines: [leadReading(program, panel), ...noteLines(program, panel), yearLink(panel)]
    };
  }
});

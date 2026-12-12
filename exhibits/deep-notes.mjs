import { commonCitation } from './deep-common.mjs';

export function noteLines(program, panel) {
  const [lead, ...following] = panel.readings;
  return [lead, ...following, '参见 ' + commonCitation(program)];
}

export function yearLink(panel) {
  return '按 ' + panel.year + ' 年卷号复核。';
}

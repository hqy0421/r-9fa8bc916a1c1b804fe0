import { panelText, publicationCredits } from '../config/program.mjs';
import { actionEvidence, pressManifest, referencesFor } from './materials.mjs';
import { openingNote, repairTicket } from './repair.mjs';

function proofGrade(snapshot) {
  if (snapshot.summary.failures) {
    return '需技术复核';
  }
  return snapshot.summary.documentAt === null ? '排演记录' : '可出校样';
}

export function createProof({ snapshot, register, plan, program, panel }) {
  const leadPanel = program.panels[0];
  return {
    run: snapshot.id,
    scenario: plan.label,
    scenarioId: plan.id,
    program: program.id,
    revision: plan.revision,
    title: program.label + ' · 校样',
    venue: program.venue,
    grade: proofGrade(snapshot),
    selected: {
      name: leadPanel.name,
      id: leadPanel.id,
      reference: leadPanel.reference,
      copy: panelText(leadPanel),
      paper: leadPanel.print
    },
    checkedPanel: panel.id,
    credits: publicationCredits(program, plan.revision),
    opening: openingNote(snapshot),
    references: referencesFor(plan, snapshot.resources),
    manifest: pressManifest(plan, snapshot, panel),
    repair: repairTicket(snapshot),
    actions: actionEvidence(snapshot.events, program),
    reports: {
      transport: register.count,
      observed: snapshot.resources.length,
      pending: register.pending,
      capturedAt: snapshot.capturedAt
    },
    notes: {
      voice: snapshot.stage.results.filter(item => item.action === 'voice').map(item => item.text),
      disposition: '归档供现场交接'
    }
  };
}

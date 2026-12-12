import { ingressBudget, resourceStats, sampleResources } from './resources.mjs';
import { scriptRows, stageMilestones, toEventRow } from './events.mjs';

export function createCapture(exhibit, panel, document) {
  const { id, plan, program } = exhibit.config;

  function take() {
    const events = exhibit.events().map(toEventRow);
    const scripts = scriptRows(document, events);
    const resources = sampleResources(performance);
    const milestones = stageMilestones(events);
    const metrics = resourceStats(resources);
    const budget = ingressBudget(resources, plan.networkLimit);
    const stage = panel.snapshot();
    return {
      id,
      scenario: plan.id,
      sceneLabel: plan.label,
      program: program.id,
      revision: plan.revision,
      capturedAt: Math.round(performance.now() * 10) / 10,
      stage,
      events,
      scripts,
      resources,
      budget,
      summary: {
        ...milestones,
        ...metrics,
        openingAt: milestones.documentAt,
        openingLabel: milestones.documentAt === null ? '等待文档' : '已开放校读'
      }
    };
  }

  return { take };
}

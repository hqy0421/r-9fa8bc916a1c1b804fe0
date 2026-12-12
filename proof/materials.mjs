import { assets, describeInventory } from '../config/catalog.mjs';

export function referencesFor(plan, resources) {
  const available = new Set(resources.map(item => item.asset));
  return describeInventory(plan.quote.filter(id => available.has(id))).map(item => ({
    asset: item.id,
    file: item.file,
    role: item.role,
    title: item.label
  }));
}

export function pressManifest(plan, snapshot, panel) {
  const evaluated = snapshot.events.filter(event => event.type === 'evaluated');
  const latest = new Map(evaluated.map(event => [event.asset, event]));
  const lines = describeInventory(latest.keys()).map(item => ({
    asset: item.id,
    file: item.file,
    title: item.label,
    role: item.role,
    panel: latest.get(item.id).panel ?? panel.id,
    bytes: item.estimate
  }));
  const total = lines.reduce((sum, line) => sum + line.bytes, 0);
  return {
    limit: plan.pressLimit,
    total,
    lines,
    action: total <= plan.pressLimit ? '可送印' : '需分袋装订'
  };
}

export function actionEvidence(events, program) {
  const found = events.filter(event => event.type === 'action-confirmed');
  return found.map(event => ({
    action: event.action,
    panel: program.panels.find(item => item.id === event.panel)?.name ?? event.panel,
    asset: assets[event.asset]?.label ?? event.asset,
    time: event.at
  }));
}

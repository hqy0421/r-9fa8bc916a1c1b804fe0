import { assets, describeInventory, listClosure } from '../config/catalog.mjs';

function noteState(row, asset, register) {
  const requests = register?.requests.filter(request => request.asset === asset) ?? [];
  const last = requests.at(-1);
  if (row) {
    return row.initiator === 'link' ? '链接观测' : '脚本观测';
  }
  if (last) {
    return last.status === null ? '响应在途' : '台账有记录';
  }
  return register ? '本机台账未列' : '尚未查台账';
}

export function coverageRows(plan, snapshot, register) {
  const declared = new Set(plan.tags.map(slot => slot.id));
  const dependencies = new Set(listClosure(declared));
  const alternatives = new Set(Object.values(plan.alternate));
  const proofOnly = new Set(plan.proofOnly);
  const included = describeInventory([...dependencies, ...alternatives, ...proofOnly]);
  const tracked = new Map(snapshot.resources.map(row => [row.asset, row]));
  return included.map(item => {
    const mode = declared.has(item.id) ? '直接声明' :
      dependencies.has(item.id) ? '间接依赖' :
      alternatives.has(item.id) ? '已核准替本' : '印装备料';
    return {
      asset: item.id,
      label: item.label,
      file: item.file,
      mode,
      role: item.role,
      state: noteState(tracked.get(item.id), item.id, register)
    };
  });
}

export function coverageExtras(snapshot, known) {
  const included = new Set(known.map(row => row.asset));
  const extras = new Map();
  for (const resource of snapshot.resources) {
    if (!included.has(resource.asset)) {
      extras.set(resource.asset, {
        asset: resource.asset,
        label: assets[resource.asset].label,
        file: resource.file,
        mode: '附加资源',
        role: resource.role,
        state: resource.initiator === 'link' ? '链接观测' : '脚本观测'
      });
    }
  }
  return [...extras.values()];
}

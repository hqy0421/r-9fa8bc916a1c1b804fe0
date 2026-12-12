function assetNames(proof) {
  return new Set(proof.references.map(reference => reference.asset));
}

function listedTime(value) {
  return Number.isFinite(value) ? value : null;
}

function measureDifference(first, next, read) {
  const left = read(first);
  const right = read(next);
  return left === null || right === null ? null : Math.round((right - left) * 10) / 10;
}

export function proofComparison(first, next) {
  const firstSet = assetNames(first);
  const nextSet = assetNames(next);
  const common = first.references.filter(item => nextSet.has(item.asset));
  const removed = first.references.filter(item => !nextSet.has(item.asset));
  const added = next.references.filter(item => !firstSet.has(item.asset));
  return {
    first: { id: first.id, scenario: first.scenario, revision: first.revision },
    next: { id: next.id, scenario: next.scenario, revision: next.revision },
    designation: common.length ? '可对照' : '各自复阅',
    delta: {
      opening: measureDifference(first, next, proof => listedTime(proof.opening.at)),
      press: measureDifference(first, next, proof => proof.manifest.total),
      repair: measureDifference(first, next, proof => proof.repair.length),
      transport: measureDifference(first, next, proof => proof.reports.transport)
    },
    common,
    removed,
    added
  };
}

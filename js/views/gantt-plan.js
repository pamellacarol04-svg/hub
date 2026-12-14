// Dependencies are finish-to-start, within one project. Dates are inclusive.
export function analyze(rows) {
  const graph = new Map(rows.filter(r => r.start).map(r => [r.id, r]));
  const order = [], visiting = new Set(), scores = new Map(), peaks = new Map();
  const parents = r => r.requires.map(id => graph.get(id)).filter(p => p && p.project === r.project);
  function visit(r) {
    if (scores.has(r)) return;
    if (visiting.has(r)) throw new Error('Dependência circular no projeto.');
    visiting.add(r);
    const before = parents(r);
    before.forEach(visit);
    visiting.delete(r);
    order.push(r);
    const score = r.duration + Math.max(0, ...before.map(p => scores.get(p)));
    scores.set(r, score);
    peaks.set(r.project, Math.max(peaks.get(r.project) || 0, score));
  }
  graph.forEach(visit);
  const critical = new Set();
  for (const r of [...order].reverse()) {
    if (scores.get(r) === peaks.get(r.project)) critical.add(r.id);
    if (critical.has(r.id)) for (const p of parents(r)) {
      if (scores.get(p) + r.duration === scores.get(r)) critical.add(p.id);
    }
  }
  return { order, critical, parents };
}

// Keep existing gaps when shifting a chain. At a merge the latest predecessor governs.
export function shifts(plan, root, delta, diff, add, finish = row => row.end) {
  const changes = new Map([[root,delta]]);
  for (const r of plan.order) {
    if (r === root || r.done) continue;
    const parents = plan.parents(r);
    if (!parents.some(p => changes.has(p))) continue;
    const latest = dates => dates.reduce((a,b)=>a>b?a:b);
    const shift = diff(latest(parents.map(finish)), latest(parents.map(p => add(finish(p),changes.get(p)||0))));
    if (shift) changes.set(r,shift);
  }
  return changes;
}

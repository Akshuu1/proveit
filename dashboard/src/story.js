// Turns the stream of events into what is on screen. Live runs and replays use the same code.
export const empty = { app: 'starting', metrics: [], log: [], checks: {}, verdict: null, incident: null, bugs: [], run: null, end: null };

export function next(s, e) {
  const add = (item) => ({ ...s, log: [...s.log, { ...item, key: s.log.length }] });
  switch (e.type) {
    case 'start': return { ...empty, app: s.app, metrics: s.metrics, bugs: e.bugs, run: e };
    case 'state': {
      const n = { ...s, app: e.state };
      if (['breaking', 'fixing', 'detecting', 'rolling-back'].includes(e.state)) n.verdict = null;
      if (e.state === 'proving') n.checks = Object.fromEntries(Object.entries(s.checks).map(([k, c]) => [k, { ...c, stale: true }]));
      if (e.state === 'rolling-back') return { ...n, log: [...s.log, { kind: 'rollback', key: s.log.length }] };
      if (e.state === 'shipped') return { ...n, log: [...s.log, { kind: 'shipped', key: s.log.length }] };
      return n;
    }
    case 'metric': return { ...s, metrics: [...s.metrics, e].slice(-60) };
    case 'alarm': return add({ kind: 'alarm', text: e.text });
    case 'check': return { ...s, checks: { ...s.checks, [e.id]: e } };
    case 'incident': return { ...add({ kind: 'incident', ...e }), incident: e };
    case 'tool': {
      const last = s.log.at(-1);
      if (last?.kind === 'tools') return { ...s, log: [...s.log.slice(0, -1), { ...last, tools: [...last.tools, e] }] };
      return add({ kind: 'tools', tools: [e] });
    }
    case 'note': case 'problem': return add({ kind: e.type, text: e.text });
    case 'diff': return add({ kind: 'diff', changes: e.changes });
    case 'claim': return add({ ...e, kind: 'claim' });
    case 'verdict': return { ...add({ ...e, kind: 'verdict' }), verdict: e };
    case 'end': return { ...s, end: e };
    default: return s;
  }
}

export const nextCrowd = (c, e) =>
  e.type === 'crowd-start' ? { healthy: [], broken: [], advice: c.advice, busy: true, mine: c.mine }
  : e.type === 'crowd' ? { ...c, [e.shop]: [...c[e.shop], e] }
  : e.type === 'advice' ? { ...c, advice: e.items }
  : e.type === 'crowd-end' ? { ...c, busy: false } : c;
export const emptyCrowd = { healthy: [], broken: [], advice: [], busy: false };

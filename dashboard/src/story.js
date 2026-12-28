// Turns the stream of events into what is on screen. Live runs and replays use the same code.
export const empty = { app: 'starting', attempt: 1, metrics: [], log: [], checks: {}, bugs: [], run: null, end: null };

export function next(s, e) {
  // "at" is the event's place in a recording, so a click on a row can jump back to it.
  const add = (kind, item = e) => ({ ...s, log: [...s.log, { ...item, kind, t: e.t, at: e.at, key: s.log.length }] });
  switch (e.type) {
    case 'start': return { ...empty, app: s.app, metrics: s.metrics, bugs: e.bugs, run: e };
    case 'state': {
      const n = { ...s, app: e.state, attempt: e.attempt ?? s.attempt };
      if (e.state === 'proving') n.checks = Object.fromEntries(Object.entries(s.checks).map(([k, c]) => [k, { ...c, stale: true }]));
      if (e.state === 'rolling-back') return { ...n, log: add('rollback').log };
      if (e.state === 'shipped') return { ...n, log: add('shipped').log };
      return n;
    }
    case 'metric': return { ...s, metrics: [...s.metrics, e].slice(-60) };
    case 'check': return { ...s, checks: { ...s.checks, [e.id]: e } };
    case 'alarm': case 'incident': case 'tool': case 'note': case 'problem': case 'diff': case 'claim': case 'verdict': return add(e.type);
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

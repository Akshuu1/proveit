// Turns the raw reports from the SDK into numbers and alarms. Normal code, running all day.
const pct = (list, p) => list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))] : 0;

export class Monitor {
  constructor(emit) { this.emit = emit; this.reset(); }
  reset() { this.last = Date.now(); this.seen = new Map(); this.raised = new Set(); this.alarms = []; this.latest = null; this.paused = false; }

  report(r) {
    this.last = Date.now(); this.raised.delete('silent');
    const all = Object.values(r.routes);
    const n = all.reduce((s, x) => s + x.n, 0), errors = all.reduce((s, x) => s + x.errors, 0);
    const queries = Math.max(0, ...all.map((x) => x.queries));
    this.latest = { rps: n, errors, p95: Math.round(pct(all.flatMap((x) => x.ms), 0.95)), heap: Math.round(r.heapMB), queries };
    this.emit('metric', this.latest);
    if (this.paused) return; // the checks cause outages on purpose, those are not real problems
    for (const [name, x] of Object.entries(r.routes)) {
      const s = this.seen.get(name) ?? { n: 0, errors: 0, ms: [], queries: 0 };
      s.n += x.n; s.errors += x.errors; s.queries = Math.max(s.queries, x.queries); s.ms = [...s.ms, ...x.ms].slice(-300);
      this.seen.set(name, s);
      if (x.queries > 10) this.raise(`queries ${name}`, `${name} makes ${x.queries} database queries per request`);
      if (x.n >= 3 && x.errors / x.n > 0.5) this.raise(`errors ${name}`, `${name} is failing`);
    }
    for (const e of r.errors) this.raise(`${e.message}`, `${e.route}: ${e.message}${e.where ? ` (${e.where})` : ''}`);
  }
  tick() { if (Date.now() - this.last > 4000) this.raise('silent', 'The app stopped reporting. It may be down.'); }
  raise(key, text) {
    if (this.raised.has(key) || this.raised.size > 30) return;
    this.raised.add(key); this.alarms = [...(this.alarms ?? []), text].slice(-15);
    this.emit('alarm', { text });
  }
  logs() {
    const rows = [...this.seen].map(([name, s]) => `${name}: ${s.n} requests, ${s.errors} errors, p95 ${pct(s.ms, 0.95)} ms, up to ${s.queries} queries each`);
    return [`heap ${this.latest?.heap ?? '?'} MB`, ...rows, ...(this.alarms ?? []).map((a) => `ALARM ${a}`)].join('\n');
  }
}

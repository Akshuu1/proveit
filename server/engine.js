// The whole story of one visitor: break the shop, notice, let the agent try, check, ship or roll back.
import { bugs, breakCode, findBug } from '../bugs/index.js';
import { judge, runChecks } from '../verifier/index.js';
import { llmAgent } from '../agent/llm.js';
import { scriptedAgent } from '../agent/scripted.js';
import { ready, teamName } from '../agent/providers.js';
import { advise } from './advisor.js';
import { diff } from './diff.js';
import { crowd, lightTraffic } from './load.js';
import { Monitor } from './monitor.js';
import { SHOP, Sandbox } from './sandbox.js';

const MAX_ATTEMPTS = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const agents = () => [
  ...(ready().length > 1 ? [{ id: 'auto', label: 'Auto: best available, with backups', model: null, scripted: false }] : []), ...ready(),
  { id: 'bluffer', label: 'Scripted: bluffs, then fixes', model: null, scripted: true },
  { id: 'liar', label: 'Scripted: only bluffs', model: null, scripted: true }];

export class Engine {
  constructor({ origin, gateway, hub, emit, pace = 700, traffic = true }) {
    Object.assign(this, { origin, gateway, hub, pace });
    this.emit = (type, data = {}) => { if (!this.closed) emit({ at: Date.now(), type, ...data }); };
    this.monitor = new Monitor(this.emit);
    this.boxes = new Set();
    this.stop = new AbortController();
    if (traffic) this.stopTraffic = lightTraffic(() => (this.live?.dead ? null : this.live?.base));
    this.watch = setInterval(() => this.live && this.monitor.tick(), 1000);
  }

  async #box(from, change) {
    const box = await new Sandbox(this.origin).copyFrom(from);
    if (this.closed) { await box.remove(); throw new Error('closed'); }
    this.boxes.add(box);
    if (change) await change(box);
    return box;
  }
  async #drop(box) { if (box) { this.boxes.delete(box); await box.remove(); } }
  async #goLive(box) {
    const old = this.live;
    this.live = box; this.monitor.reset();
    this.hub.set(box.id, (r) => this.monitor.report(r));
    if (old) { this.hub.delete(old.id); await this.#drop(old); }
  }
  async open() { this.emit('state', { state: 'starting' }); const b = await this.#box(SHOP); await b.start(); await this.#goLive(b); this.emit('state', { state: 'healthy' }); }

  #agent(id) {
    const a = agents().find((x) => x.id === id);
    if (!a) throw new Error(`the agent "${id}" is not set up`);
    return a.scripted ? scriptedAgent(id) : llmAgent(id);
  }

  async run(ids, agentId) {
    if (this.busy) throw new Error('one thing at a time');
    this.busy = true;
    const began = Date.now(), agent = this.#agent(agentId);
    const record = { at: new Date().toISOString(), agent: agentId, model: null, team: agent.scripted ? null : teamName(agentId), scripted: agent.scripted, bugs: ids, attempts: [], outcome: 'error' };
    try {
      const chosen = ids.map(findBug);
      this.emit('start', { bugs: ids, agent: agentId, model: agents().find((a) => a.id === agentId).model, scripted: agent.scripted });
      this.emit('state', { state: 'breaking' });
      const broken = await this.#box(SHOP, async (box) => { for (const b of chosen) await box.write(b.file, breakCode(b, await box.read(b.file))); });
      await broken.start(); await this.#goLive(broken);
      this.emit('state', { state: 'broken' });
      await sleep(Math.max(1200, this.pace * 3));

      this.emit('state', { state: 'detecting' });
      this.monitor.paused = true;
      let status = await runChecks(this.live, this.gateway, (c) => this.emit('check', { phase: 'detect', ...c }));
      let fixed = true;
      while (fixed && status.some((c) => !c.ok)) {
        const target = status.find((c) => !c.ok);
        this.emit('incident', { target: target.id, label: target.label, measured: target.measured, symptom: target.symptom });
        const result = await this.#heal(agent, target, status, chosen, record);
        if (result) status = result; else fixed = false;
      }
      record.outcome = fixed ? 'fixed' : 'rolled-back';
      if (!fixed) {
        this.emit('state', { state: 'rolling-back' });
        const good = await this.#box(SHOP); await good.start(); await this.#goLive(good);
      }
      this.emit('state', { state: 'healthy' });
    } catch (err) {
      if (this.closed) return record;
      record.error = err.message;
      this.emit('problem', { text: err.message });
      this.emit('state', { state: 'rolling-back' });
      const good = await this.#box(SHOP); await good.start(); await this.#goLive(good);
      this.emit('state', { state: 'healthy' });
    } finally {
      this.busy = false;
      record.seconds = Math.round((Date.now() - began) / 1000);
      record.tokens = agent.tokens; record.model = agent.model; // which models really answered, backups included
      this.emit('end', { outcome: record.outcome, seconds: record.seconds, tokens: record.tokens, claims: record.attempts.filter((a) => a.claimed).length, caps: record.attempts.filter((a) => a.claimed && !a.proven).length });
    }
    return record;
  }

  async #heal(agent, target, before, chosen, record) {
    let feedback = null;
    // Only the scripted stand-ins get to know which bug it is.
    const bug = agent.scripted ? chosen.find((b) => b.probe === target.id) ?? chosen[0] : undefined;
    for (let n = 1; n <= MAX_ATTEMPTS; n++) {
      this.emit('state', { state: 'fixing', attempt: n });
      const next = await this.#box(this.live.dir);
      const claim = await agent.attempt({ box: next, symptom: target.symptom, logs: () => this.monitor.logs(), feedback, bug, pace: this.pace,
        signal: this.stop.signal, emit: (type, data) => this.emit(type, data) });
      const changes = [];
      for (const f of await next.files()) {
        const a = await this.live.read(f), b = await next.read(f);
        if (a !== b) changes.push({ file: `src/${f}`, lines: diff(a, b) });
      }
      this.emit('diff', { changes });
      if (!claim) {
        record.attempts.push({ target: target.id, claimed: false, proven: false });
        this.emit('verdict', { proven: false, claimed: false, reasons: ['The agent gave up without a fix'] });
        await this.#drop(next); return null;
      }
      this.emit('claim', { attempt: n, ...claim });
      this.emit('state', { state: 'proving', attempt: n });
      await sleep(this.pace);
      let verdict, after;
      try {
        await next.start();
        after = await runChecks(next, this.gateway, (c) => this.emit('check', { phase: 'prove', ...c }));
        verdict = judge(target.id, before, after);
      } catch (err) { verdict = { proven: false, reasons: [err.message] }; }
      record.attempts.push({ target: target.id, claimed: true, proven: verdict.proven, reasons: verdict.reasons });
      this.emit('verdict', { claimed: true, attempt: n, proven: verdict.proven, reasons: verdict.reasons });
      await sleep(this.pace * 2);
      if (verdict.proven) { await this.#goLive(next); this.emit('state', { state: 'shipped' }); return after; }
      await this.#drop(next);
      feedback = `What the verifier measured:\n${after?.find((c) => c.id === target.id && !c.ok)?.symptom ?? verdict.reasons.join('\n')}`
        + (after ? `\n${verdict.reasons.filter((r) => r.startsWith('Newly')).join('\n')}` : '');
    }
    return null;
  }

  // The same crowd visits a healthy shop and one with the "query per product" bug.
  async crowdTest() {
    if (this.busy) throw new Error('one thing at a time');
    this.busy = true;
    try {
      const bug = findBug('n-plus-one');
      this.emit('crowd-start');
      const slow = await this.#box(SHOP, async (b) => b.write(bug.file, breakCode(bug, await b.read(bug.file))));
      const good = await this.#box(SHOP);
      await Promise.all([slow.start(), good.start()]);
      const load = [];
      for (const [name, box] of [['healthy', good], ['broken', slow]]) for (const users of [10, 25, 50, 100]) {
        await crowd(box.base, Math.min(users, 10), 0.4);
        const r = await crowd(box.base, users, 2.2);
        if (name === 'healthy') load.push(r);
        this.emit('crowd', { shop: name, ...r });
      }
      await this.#drop(slow); await this.#drop(good);
      const files = {};
      for (const f of await this.live.files()) files[f] = await this.live.read(f);
      this.emit('advice', { items: advise({ files, load, redis: Boolean(process.env.REDIS_URL) }) });
      this.emit('crowd-end');
    } finally { this.busy = false; }
  }

  async close() {
    this.closed = true; this.stop.abort(); this.stopTraffic?.(); clearInterval(this.watch);
    if (this.live) this.hub.delete(this.live.id);
    await Promise.all([...this.boxes].map((b) => b.remove()));
  }
}

// Three bugs that do not hide each other: one from each group.
export function chaosPick() {
  const mix = [...bugs].sort(() => Math.random() - 0.5), out = [];
  for (const b of mix) if (out.length < 3 && !out.some((o) => o.group === b.group)) out.push(b);
  return out.map((b) => b.id);
}

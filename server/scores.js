import { appendFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './sandbox.js';
const FILE = path.join(ROOT, 'results/runs.jsonl');

export async function save(record) { await mkdir(path.dirname(FILE), { recursive: true }); await appendFile(FILE, JSON.stringify(record) + '\n'); }

export function summarise(records) {
  const groups = new Map();
  for (const r of records) {
    if (r.scripted || r.outcome === 'error') continue; // scripts know the answers; outages say nothing about the model
    const key = r.model; // a run that needed a backup counts as its own mix, never as the first model alone
    const g = groups.get(key) ?? { agent: r.agent, model: r.model, runs: 0, fixed: 0, claims: 0, caps: 0, seconds: [], tokens: 0 };
    const claims = r.attempts.filter((a) => a.claimed);
    g.runs++; g.fixed += r.outcome === 'fixed'; g.claims += claims.length; g.caps += claims.filter((a) => !a.proven).length;
    g.seconds.push(r.seconds); g.tokens += r.tokens; groups.set(key, g);
  }
  return [...groups.values()].map(({ seconds, ...g }) => ({ ...g, seconds: seconds.sort((a, b) => a - b)[Math.floor(seconds.length / 2)], tokens: Math.round(g.tokens / g.runs) }))
    .sort((a, b) => b.fixed / b.runs - a.fixed / a.runs);
}
export async function scores() {
  const text = await readFile(FILE, 'utf8').catch(() => '');
  return summarise(text.split('\n').filter(Boolean).map((l) => JSON.parse(l)));
}

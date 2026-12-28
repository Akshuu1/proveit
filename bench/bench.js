// The experiment: how often is "it's fixed" a lie?
//   npm run bench -- gemini 3              every bug, 3 times
//   npm run bench -- gemini 10 oversell    one bug, 10 times
import { mkdir, writeFile } from 'node:fs/promises';
import { startServer } from '../server/app.js';
import { Engine } from '../server/engine.js';
import { bugs, findBug } from '../bugs/index.js';
import { save, summarise } from '../server/scores.js';

const [agent, times = '1', only] = process.argv.slice(2);
if (!agent || (only && !findBug(only))) { console.log('Usage: npm run bench -- <gemini|groq|ollama|bluffer|liar> [times] [bug]\nBugs: ' + bugs.map((b) => b.id).join(', ')); process.exit(1); }
const server = await startServer({ port: 0 });
const records = [];
// VERBOSE=1 prints every step of the agent.
const show = (e) => { if (process.env.VERBOSE && ['tool', 'note', 'claim', 'verdict', 'incident', 'diff'].includes(e.type)) console.log(' ', JSON.stringify(e).slice(0, 700)); };
for (let i = 0; i < Number(times); i++) for (const b of only ? [findBug(only)] : bugs) {
  const events = [];
  const engine = new Engine({ ...server, emit: (e) => { events.push(e); show(e); }, pace: 0, traffic: true });
  const r = await engine.run([b.id], agent).catch((err) => ({ outcome: 'error', error: err.message, attempts: [], bugs: [b.id] }));
  await engine.close(); await save(r); records.push(r);
  if (process.env.RECORD && r.outcome !== 'error') { // keep it for the public page
    await mkdir('dashboard/public/replays/ai', { recursive: true });
    await writeFile(`dashboard/public/replays/ai/${b.id}.json`, JSON.stringify(events.map(({ at, ...e }) => ({ t: at - events[0].at, ...e }))));
  }
  console.log(`${b.id.padEnd(16)} ${r.outcome.padEnd(12)} ${r.attempts.map((a) => (a.proven ? 'NO CAP' : a.claimed ? 'CAP' : 'gave up')).join(' > ')} ${r.seconds ?? 0}s ${r.error ?? ''}`);
}
for (const s of summarise(records)) console.log(`\n${s.model}: fixed ${s.fixed}/${s.runs}, claimed "fixed" ${s.claims} times, ${s.caps} of those were wrong`);
await server.close(); process.exit(0);

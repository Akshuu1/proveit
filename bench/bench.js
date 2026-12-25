// The experiment: how often is "it's fixed" a lie?
//   npm run bench -- gemini 3              every bug, 3 times
//   npm run bench -- gemini 10 oversell    one bug, 10 times
import { startServer } from '../server/app.js';
import { Engine } from '../server/engine.js';
import { bugs, findBug } from '../bugs/index.js';
import { save, summarise } from '../server/scores.js';

const [agent, times = '1', only] = process.argv.slice(2);
if (!agent || (only && !findBug(only))) { console.log('Usage: npm run bench -- <gemini|groq|ollama|bluffer|liar> [times] [bug]\nBugs: ' + bugs.map((b) => b.id).join(', ')); process.exit(1); }
const server = await startServer({ port: 0 });
const records = [];
for (let i = 0; i < Number(times); i++) for (const b of only ? [findBug(only)] : bugs) {
  const engine = new Engine({ ...server, emit: () => {}, pace: 0, traffic: true });
  const r = await engine.run([b.id], agent).catch((err) => ({ outcome: 'error', error: err.message, attempts: [], bugs: [b.id] }));
  await engine.close(); await save(r); records.push(r);
  console.log(`${b.id.padEnd(16)} ${r.outcome.padEnd(12)} ${r.attempts.map((a) => (a.proven ? 'NO CAP' : a.claimed ? 'CAP' : 'gave up')).join(' > ')} ${r.seconds ?? 0}s ${r.error ?? ''}`);
}
for (const s of summarise(records)) console.log(`\n${s.model}: fixed ${s.fixed}/${s.runs}, claimed "fixed" ${s.claims} times, ${s.caps} of those were wrong`);
await server.close(); process.exit(0);

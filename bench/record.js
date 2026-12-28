// Saves real runs, event by event, so the public page can replay them without a server.
//   npm run record -- [agent]
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { startServer } from '../server/app.js';
import { Engine } from '../server/engine.js';
import { bugs } from '../bugs/index.js';
import { ROOT } from '../server/sandbox.js';

const agent = process.argv[2] ?? 'bluffer', part = process.argv[3]; // part: runs | crowd | one name, such as chaos | nothing for everything
const dir = path.join(ROOT, 'dashboard/public/replays');
await mkdir(dir, { recursive: true });
const server = await startServer({ port: 0 });
async function record(name, title, work) {
  const events = [];
  const engine = new Engine({ ...server, pace: 500, emit: (e) => events.push(e) });
  await engine.open(); await work(engine); await engine.close();
  const t0 = events[0].at;
  await writeFile(path.join(dir, `${name}.json`), JSON.stringify(events.map(({ at, ...e }) => ({ t: at - t0, ...e }))));
  const end = events.findLast((e) => e.type === 'end');
  console.log(name, end ? `${end.outcome}, ${end.claims} claims, ${end.caps} caps, ${end.seconds}s` : 'done');
}
const jobs = bugs.map((b) => [b.id, b.title, (e) => e.run([b.id], agent)]);
jobs.push(['chaos', 'Chaos', (e) => e.run(['n-plus-one', 'null-crash', 'oversell'], agent)]);
if (agent === 'bluffer') jobs.push(['rollback', 'Rollback', (e) => e.run(['stale-cache'], 'liar')]);
const wanted = jobs.filter(([name]) => !part || part === 'runs' || part === name);
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = wanted.shift());) await record(...j); }));
if (!part || part === 'crowd') await record('crowd', 'Crowd', (e) => e.crowdTest()); // alone, so nothing disturbs the measurement
await server.close(); process.exit(0);

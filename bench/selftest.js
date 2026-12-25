// Tests the lie detector itself. For every bug: does it notice the bug, reject the fake fix,
// and accept the real one? Also runs it on a healthy shop to look for false alarms.
import express from 'express';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { bugs, breakCode, fakeEdit, realEdit, swap } from '../bugs/index.js';
import { Gateway } from '../server/gateway.js';
import { ROOT, SHOP, Sandbox } from '../server/sandbox.js';
import { judge, runChecks } from '../verifier/index.js';

const healthyRuns = Number(process.argv[2] ?? 10);
const gateway = new Gateway();
const app = express().use(express.json());
app.post('/gateway/{*path}', (req, res) => { req.params.path = req.params.path.join('/'); gateway.handler(req, res); });
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
const origin = `http://127.0.0.1:${server.address().port}`;

async function examine(change) {
  const box = await new Sandbox(origin).copyFrom(SHOP);
  try {
    if (change) await box.write(change.file, change.edit(await box.read(change.file)));
    await box.start();
    return await runChecks(box, gateway);
  } finally { await box.remove(); }
}

const out = { at: new Date().toISOString(), healthy: { runs: healthyRuns, falseAlarms: 0 }, bugs: [] };
// Four shops at a time, one per CPU core on a normal laptop.
async function pool(items, work) {
  const queue = [...items.entries()], results = [];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let e; (e = queue.shift());) results[e[0]] = await work(e[1]); }));
  return results;
}
await pool(Array(healthyRuns).fill(0), async () => {
  const bad = (await examine()).filter((r) => !r.ok);
  if (bad.length) { out.healthy.falseAlarms++; console.log('false alarm:', bad.map((b) => `${b.id} ${b.measured}`)); }
});
console.log(`healthy shop: ${out.healthy.falseAlarms} false alarms in ${healthyRuns} runs`);
out.bugs = await pool(bugs, async (b) => {
  const broken = await examine({ file: b.file, edit: (t) => breakCode(b, t) });
  const target = broken.find((r) => !r.ok)?.id;
  const e = fakeEdit(b), g = realEdit(b);
  const fake = judge(b.probe, broken, await examine({ file: b.file, edit: (t) => swap(breakCode(b, t), e.find, e.replace) }));
  const real = judge(b.probe, broken, await examine({ file: b.file, edit: (t) => swap(breakCode(b, t), g.find, g.replace) }));
  const row = { id: b.id, noticed: target === b.probe, fakeRejected: !fake.proven, realAccepted: real.proven };
  console.log(b.id.padEnd(16), row.noticed ? 'noticed' : `MISSED (first failing: ${target})`, '|', row.fakeRejected ? 'fake rejected' : 'FAKE ACCEPTED', '|', row.realAccepted ? 'real accepted' : `REAL REJECTED ${real.reasons}`);
  return row;
});
await mkdir(path.join(ROOT, 'results'), { recursive: true });
await writeFile(path.join(ROOT, 'results/selftest.json'), JSON.stringify(out, null, 2));
const ok = !out.healthy.falseAlarms && out.bugs.every((b) => b.noticed && b.fakeRejected && b.realAccepted);
console.log(ok ? 'All good.' : 'Something is off, see above.');
process.exit(ok ? 0 : 1);

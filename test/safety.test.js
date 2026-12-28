import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm, access } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { ROOT, SHOP, Sandbox } from '../server/sandbox.js';
import { redact, start } from '../sdk/index.js';
import { findRepeats } from '../server/advisor.js';
import { chaosPick } from '../server/engine.js';
import { bugs, breakCode, findBug } from '../bugs/index.js';
import { checks } from '../verifier/index.js';

test('code written by the AI cannot read other files, write, start programs or see keys', async () => {
  process.env.GEMINI_API_KEY = 'secret-key';
  const box = await new Sandbox('http://127.0.0.1:1').copyFrom(SHOP);
  await box.write('app.js', `import fs from 'node:fs'; import cp from 'node:child_process';
    const tryIt = (f) => { try { f(); return 'allowed'; } catch (e) { return e.code; } };
    const out = [tryIt(() => fs.readFileSync(${JSON.stringify(path.join(ROOT, '.gitignore'))})), tryIt(() => fs.writeFileSync(${JSON.stringify(path.join(ROOT, 'sdk/x'))}, '1')), tryIt(() => cp.execSync('ls')), String(process.env.GEMINI_API_KEY)];
    throw new Error('RESULT ' + out.join(' '));`);
  await assert.rejects(box.start(), /RESULT ERR_ACCESS_DENIED ERR_ACCESS_DENIED ERR_ACCESS_DENIED undefined/);
  await assert.rejects(async () => box.read('../../../package.json'), /not a file/);
  await box.remove();
});
test('the SDK never hurts the app when its server is away', async () => {
  const m = start({ url: 'ws://127.0.0.1:1/ingest', key: 'x', everyMs: 20 });
  const app = express(); app.use(m.middleware); app.get('/', (q, r) => r.json({ ok: 1 }));
  const s = app.listen(0); await new Promise((r) => setTimeout(r, 200));
  assert.equal((await fetch(`http://127.0.0.1:${s.address().port}/`)).status, 200);
  m.stop(); s.close();
});
test('private data is hidden before it leaves the app', () => {
  assert.equal(redact('a.b@mail.com paid with 4111 1111 1111 1111 token=abc123'), '[email] paid with [card] token=[hidden]');
});
test('repeated code is found once, with every place it appears', async () => {
  const files = {}; for (const f of ['catalog.js', 'orders.js', 'reports.js']) files[f] = await readFile(path.join(SHOP, f), 'utf8');
  const [g, ...rest] = findRepeats(files); assert.equal(g.name, 'formatINR'); assert.equal(g.places.length, 3); assert.equal(rest.length, 0);
});
test('any chaos mix can really be applied', async () => {
  for (let i = 0; i < 300; i++) {
    const files = {}, ids = chaosPick(); assert.equal(ids.length, 3);
    for (const b of ids.map(findBug)) files[b.file] = breakCode(b, files[b.file] ?? await readFile(path.join(SHOP, b.file), 'utf8'));
  }
  assert.equal(bugs.length, 18);
  assert.deepEqual(bugs.map((b) => b.probe).sort(), checks.map((c) => c.id).sort()); // every bug has its own check
});

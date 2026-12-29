import { test } from 'node:test';
import assert from 'node:assert/strict';
import { challenges } from '../challenges/index.js';
import { source } from '../challenges/define.js';
import { run, verify } from '../challenges/verify.js';
import { bugs } from '../bugs/index.js';

test('with the shop bugs there are more than 100 challenges, each with its own name', () => {
  assert.ok(challenges.length + bugs.length > 100);
  assert.equal(new Set(challenges.map((c) => c.id)).size, challenges.length);
});

test('every challenge: the broken code and the fake fix are caught, the real fix passes', async () => {
  const queue = [...challenges], wrong = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let c; (c = queue.shift());) {
      const [buggy, fake, real] = await Promise.all([c.buggy, c.fake, c.real].map((f) => verify(c, source(c, f))));
      if (buggy.proven) wrong.push(`${c.id}: broken code passes`);
      if (fake.proven) wrong.push(`${c.id}: fake fix passes`);
      if (!real.proven) wrong.push(`${c.id}: real fix fails: ${real.report}`);
    }
  }));
  assert.deepEqual(wrong, []);
});

test('challenge code cannot read files or see keys', async () => {
  process.env.GEMINI_API_KEY = 'secret-key';
  const code = `export const solve = async () => { const fs = await import('node:fs'); try { fs.readFileSync('package.json'); return 'read'; } catch (e) { return [e.code, String(process.env.GEMINI_API_KEY)]; } };`;
  const answer = await run(code, [[]]);
  assert.deepEqual(answer.results?.[0].value ?? answer, ['ERR_ACCESS_DENIED', 'undefined']);
});

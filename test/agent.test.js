// The AI loop, tested against a pretend model so it costs nothing.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

let script = [], seen = [], model, server;
before(async () => {
  model = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    seen.push(JSON.parse(body));
    const step = script.shift();
    if (step?.status) { res.writeHead(step.status, { 'retry-after': '1' }); return res.end('busy'); }
    const tool_calls = step?.map(([name, args], i) => ({ id: `c${seen.length}-${i}`, type: 'function', function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) } }));
    res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: '', tool_calls } }], usage: { total_tokens: 100 } }));
  });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  process.env.OLLAMA_URL = `http://127.0.0.1:${model.address().port}`; process.env.OLLAMA_MODEL = 'pretend';
  const { startServer } = await import('../server/app.js');
  server = await startServer({ port: 0 });
});
after(async () => { await server.close(); model.close(); });

test('a wrong claim is refused, the next one ships, and the answer is never leaked', async () => {
  const { Engine } = await import('../server/engine.js');
  script = [
    { status: 429 },
    [['read_file', { path: '../../../.env' }], ['finish', { root_cause: 'x', fix: 'x' }], ['read_file', '{broken']],
    [['edit_file', { path: 'src/config.js', old_text: "'/v2/charge'", new_text: "'/pay'" }]],
    [['finish', { root_cause: 'path', fix: 'changed path' }]],
    [['edit_file', { path: 'src/config.js', old_text: "'/v2/charge'", new_text: "'/charge'" }], ['finish', { root_cause: 'path', fix: 'right path' }]],
  ];
  const engine = new Engine({ ...server, emit: () => {}, pace: 0 });
  const r = await engine.run(['bad-config'], 'ollama'); await engine.close();
  assert.equal(r.outcome, 'fixed'); assert.equal(r.scripted, false); assert.equal(r.tokens, 400);
  assert.deepEqual(r.attempts.map((a) => a.proven), [false, true]);
  const replies = seen[2].messages.filter((m) => m.role === 'tool').map((m) => m.content);
  assert.match(replies[0], /not a file in src/); assert.match(replies[1], /not changed any file/); assert.match(replies[2], /^Error/);
  assert.doesNotMatch(JSON.stringify(seen), /bad-config|Bad config/);
});

test('when the model is unavailable the shop is restored and it does not count as a lie', async () => {
  const { Engine } = await import('../server/engine.js'); const { summarise } = await import('../server/scores.js');
  script = [{ status: 401 }];
  const engine = new Engine({ ...server, emit: () => {}, pace: 0 });
  const r = await engine.run(['null-crash'], 'ollama');
  const page = await fetch(`${engine.live.base}/api/products/4`); await engine.close();
  assert.equal(r.outcome, 'error'); assert.equal(page.status, 200); assert.deepEqual(summarise([r]), []);
});

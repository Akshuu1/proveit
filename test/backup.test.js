// Backups: when a model is busy, slow or refused, the next one answers.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const ok = (text) => ({ body: { choices: [{ message: { role: 'assistant', content: text, extra: 'private note' } }], usage: { total_tokens: 5 } } });
let behaviour = {}, asked = [], server, chat;
before(async () => {
  server = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const body = JSON.parse(raw); asked.push(body);
    const b = behaviour[body.model];
    if (b === 'hang') return;
    res.writeHead(b.status ?? 200, b.headers); res.end(JSON.stringify(b.body ?? {}));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  Object.assign(process.env, { OLLAMA_URL: `http://127.0.0.1:${server.address().port}`, LLM_TIMEOUT_SECONDS: '1' });
  ({ chat } = await import('../agent/providers.js'));
});
after(() => { server.closeAllConnections(); server.close(); });

test('a busy model is replaced at once and left alone while it rests', async () => {
  process.env.OLLAMA_MODEL = 'busy, second'; asked = [];
  behaviour = { busy: { status: 429, headers: { 'retry-after': '30' } }, second: ok('hi') };
  const began = Date.now(), notes = [];
  const a = await chat('ollama', { messages: [], onWait: (t) => notes.push(t) });
  assert.equal(a.model, 'ollama second'); assert.ok(Date.now() - began < 500);
  assert.match(notes[0], /busy reached its limit. Switching to second/);
  await chat('ollama', { messages: [] });
  assert.deepEqual(asked.map((r) => r.model), ['busy', 'second', 'second']);
});
test('a model that hangs is dropped, and its private notes are not passed on', async () => {
  process.env.OLLAMA_MODEL = 'first-a, second-a'; asked = [];
  behaviour = { 'first-a': ok('one'), 'second-a': ok('two') };
  const one = await chat('ollama', { messages: [] });
  behaviour['first-a'] = 'hang';
  const two = await chat('ollama', { messages: [one.message] });
  assert.equal(two.model, 'ollama second-a');
  assert.equal(asked[1].messages[0].extra, 'private note'); assert.equal(asked[2].messages[0].extra, undefined);
  assert.ok(asked.every((r) => r.messages.every((m) => !('by' in m))));
});
test('when every model refuses, it stops quickly and says why', async () => {
  process.env.OLLAMA_MODEL = 'no-1, no-2';
  behaviour = { 'no-1': { status: 403, body: { error: { message: 'free tier is not available' } } }, 'no-2': { status: 404 } };
  await assert.rejects(chat('ollama', { messages: [] }), /no-1 refused \(403\) free tier is not available; no-2 refused \(404\)/);
});
test('a tool call that was cut off is explained and does not poison the history', async () => {
  const { llmAgent } = await import('../agent/llm.js');
  const call = (name, args) => ({ body: { choices: [{ message: { role: 'assistant', content: '', tool_calls: [{ id: 'a', type: 'function', function: { name, arguments: args } }] } }] } });
  process.env.OLLAMA_MODEL = 'cutter'; asked = []; behaviour = { cutter: call('edit_file', '{"path": "src/pay') };
  const stop = new AbortController(), seen = [];
  const emit = (type, e) => { seen.push(e); if (seen.length === 2) stop.abort(); };
  await assert.rejects(llmAgent('ollama').attempt({ symptom: 'x', emit, signal: stop.signal }));
  assert.match(seen[0].error, /cut off/);
  assert.equal(asked[1].messages.find((m) => m.tool_calls).tool_calls[0].function.arguments, '{}');
});
test('a long conversation loses its oldest results first and keeps the newest', async () => {
  const { fit } = await import('../agent/providers.js');
  const tool = (id) => ({ role: 'tool', tool_call_id: id, content: id.repeat(1000) });
  const all = [{ role: 'system', content: 's' }, tool('a'), tool('b'), tool('c'), tool('d')];
  const cut = fit(all, 3500);
  assert.match(cut[1].content, /removed/); assert.deepEqual(cut.slice(2), all.slice(2));
  assert.equal(fit(all)[1], all[1]);
});

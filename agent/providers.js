// All of these speak the same "chat completions" format, so one small client is enough.
// No model names are built in, because free models change often: run "npm run models" to see yours.
const providers = {
  gemini: { label: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', key: 'GEMINI_API_KEY', model: 'GEMINI_MODEL' },
  groq: { label: 'Groq', url: 'https://api.groq.com/openai/v1', key: 'GROQ_API_KEY', model: 'GROQ_MODEL',
    room: 20_000 }, // letters per request: the free tier takes 8,000 tokens a minute, and refuses anything bigger,
  ollama: { label: 'Ollama', url: (process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434') + '/v1', key: null, model: 'OLLAMA_MODEL' },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const headers = (p) => ({ 'content-type': 'application/json', ...(p.key && { authorization: `Bearer ${process.env[p.key]}` }) });

export const ready = () => Object.entries(providers)
  .filter(([, p]) => process.env[p.model] && (!p.key || process.env[p.key]))
  .map(([id, p]) => ({ id, label: p.label, model: process.env[p.model].split(',')[0].trim(), scripted: false }));

export async function listModels(id) {
  const p = providers[id];
  if (p.key && !process.env[p.key]) return null;
  const res = await fetch(`${p.url}/models`, { headers: headers(p), signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${p.label} answered ${res.status}`);
  return (await res.json()).data.map((m) => m.id.replace(/^models\//, ''));
}
export const providerIds = Object.keys(providers);

// The backup system. A "chain" is a list of models, best first. When one is busy, broken or
// too slow, the next one takes over straight away, and the busy one rests until it is ready again.
const resting = new Map(); // "provider model" -> time when it may be tried again

export function chainFor(id) {
  const ids = id === 'auto' ? ready().map((a) => a.id) : [id];
  return ids.flatMap((provider) => (process.env[providers[provider].model] ?? '').split(',').map((m) => m.trim()).filter(Boolean)
    .map((model) => ({ provider, model, name: `${provider} ${model}` })));
}

// A model with backups is ranked as a team, so it never takes credit for a backup's work.
export function teamName(id) {
  const [first, ...rest] = chainFor(id);
  return rest.length ? `${first.name} (backups: ${rest.map((c) => c.model).join(', ')})` : null;
}

// Some companies attach private notes to a message. Another model must not get them.
const plain = ({ role, content, tool_calls }) => ({ role, content: content ?? '', ...(tool_calls && {
  tool_calls: tool_calls.map(({ id, type, function: f }) => ({ id, type, function: { name: f.name, arguments: f.arguments } })) }) });

// Makes a long conversation fit: the oldest tool results are dropped first, the last two always stay.
export function fit(messages, room = Infinity) {
  const size = (m) => JSON.stringify(m).length;
  let total = messages.reduce((n, m) => n + size(m), 0);
  const results = messages.filter((m) => m.role === 'tool'), old = new Set(results.slice(0, -2));
  return messages.map((m) => {
    if (total <= room || !old.has(m)) return m;
    const short = { ...m, content: '[removed to save space, use the tool again if you need it]' };
    if (size(short) >= size(m)) return m;
    total -= size(m) - size(short); return short;
  });
}

async function ask({ provider, model, name }, { messages, tools, signal }) {
  const p = providers[provider];
  const limit = Number(process.env.LLM_TIMEOUT_SECONDS) || (provider === 'ollama' ? 300 : 45);
  let res;
  try {
    res = await fetch(`${p.url}/chat/completions`, {
      method: 'POST', headers: headers(p),
      signal: AbortSignal.any([AbortSignal.timeout(limit * 1000), ...(signal ? [signal] : [])]),
      body: JSON.stringify({ model, tools, tool_choice: 'auto',
        max_tokens: provider === 'ollama' ? 900 : 8000, // small local models sometimes ramble without end
        messages: fit(messages.map(({ by, ...m }) => (m.role === 'assistant' && by !== name ? plain(m) : m)), p.room) }),
    });
    if (res.ok) {
      const data = await res.json(), message = data.choices?.[0]?.message;
      if (message) return { message: { ...message, by: name }, tokens: data.usage?.total_tokens ?? 0, model: name };
      return { problem: 'sent an empty answer', restSeconds: 10 };
    }
  } catch (err) {
    if (signal?.aborted) throw err;
    return { problem: err.name === 'TimeoutError' ? `took longer than ${limit}s` : 'could not be reached', restSeconds: 60 };
  }
  const text = (await res.text()).slice(0, 2000);
  const wait = Number(res.headers.get('retry-after')) || Number(text.match(/retry(?:Delay"?:| in) *"?([\d.]+)/i)?.[1]);
  if (res.status === 429) return { problem: 'reached its limit', restSeconds: Math.min(wait || 30, 3600) };
  if (res.status === 413) return { problem: 'cannot take a conversation this long', restSeconds: 60 };
  if (res.status >= 500) return { problem: 'is overloaded', restSeconds: wait || 15 };
  const why = text.match(/"message": *"([^"]{0,140})/)?.[1] ?? '';
  return { problem: `refused (${res.status}) ${why}`.trim(), restSeconds: 3600 }; // wrong key or model: waiting will not help
}

export async function chat(id, request) {
  const chain = chainFor(id), { onWait = () => {}, signal } = request;
  if (!chain.length) throw new Error(`no model is set for ${id}`);
  const problems = new Map();
  const began = Date.now();
  for (;;) {
    for (const step of chain) {
      if ((resting.get(step.name) ?? 0) > Date.now()) continue;
      const answer = await ask(step, request);
      if (answer.message) return answer;
      resting.set(step.name, Date.now() + answer.restSeconds * 1000);
      problems.set(step.name, answer.problem);
      const backup = chain.find((c) => (resting.get(c.name) ?? 0) <= Date.now());
      if (backup) onWait(`${step.model} ${answer.problem}. Switching to ${backup.model}.`);
    }
    // Everyone is resting. Wait for the first one only if that is soon.
    const soonest = Math.min(...chain.map((c) => resting.get(c.name) ?? 0)) - Date.now();
    if (Date.now() - began + soonest > 65_000) throw new Error('no AI model is available: ' + chain.map((c) => `${c.model} ${problems.get(c.name) ?? 'is resting'}`).join('; '));
    if (soonest > 1500) onWait(`Every model is busy. Trying again in ${Math.ceil(soonest / 1000)}s.`);
    await sleep(Math.max(0, soonest) + 50);
    signal?.throwIfAborted();
  }
}

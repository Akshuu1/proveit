// All of these speak the same "chat completions" format, so one small client is enough.
// No model names are built in, because free models change often: run "npm run models" to see yours.
const providers = {
  gemini: { label: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', key: 'GEMINI_API_KEY', model: 'GEMINI_MODEL' },
  groq: { label: 'Groq', url: 'https://api.groq.com/openai/v1', key: 'GROQ_API_KEY', model: 'GROQ_MODEL' },
  ollama: { label: 'Ollama', url: (process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434') + '/v1', key: null, model: 'OLLAMA_MODEL' },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const headers = (p) => ({ 'content-type': 'application/json', ...(p.key && { authorization: `Bearer ${process.env[p.key]}` }) });

export const ready = () => Object.entries(providers)
  .filter(([, p]) => process.env[p.model] && (!p.key || process.env[p.key]))
  .map(([id, p]) => ({ id, label: p.label, model: process.env[p.model], scripted: false }));

export async function listModels(id) {
  const p = providers[id];
  if (p.key && !process.env[p.key]) return null;
  const res = await fetch(`${p.url}/models`, { headers: headers(p), signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${p.label} answered ${res.status}`);
  return (await res.json()).data.map((m) => m.id.replace(/^models\//, ''));
}
export const providerIds = Object.keys(providers);

export async function chat(id, { messages, tools, signal, onWait = () => {} }) {
  const p = providers[id];
  for (let attempt = 0; ; attempt++) {
    let res, problem;
    try {
      res = await fetch(`${p.url}/chat/completions`, {
        method: 'POST', headers: headers(p),
        signal: AbortSignal.any([AbortSignal.timeout(180_000), ...(signal ? [signal] : [])]),
        body: JSON.stringify({ model: process.env[p.model], messages, tools, tool_choice: 'auto' }),
      });
    } catch (err) { if (signal?.aborted) throw err; problem = err.message; }
    if (res?.ok) {
      const data = await res.json();
      if (!data.choices?.[0]?.message) throw new Error(`${p.label} sent an empty answer`);
      return { message: data.choices[0].message, tokens: data.usage?.total_tokens ?? 0 };
    }
    if (res) problem = `${res.status} ${(await res.text()).slice(0, 200)}`;
    const temporary = !res || res.status === 429 || res.status >= 500;
    if (!temporary || attempt >= 3) throw new Error(`${p.label} is not available: ${problem}`);
    const wait = Math.min(60, Number(res?.headers.get('retry-after')) || 4 * 2 ** attempt);
    onWait(`${p.label} asked us to slow down. Trying again in ${Math.round(wait)}s.`);
    await sleep(wait * 1000);
  }
}

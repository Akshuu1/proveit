// Lets an AI try the code challenges and checks every "it's fixed".
//   npm run challenges -- groq            all of them
//   npm run challenges -- groq 6          one level
//   npm run challenges -- groq lru-cache  one challenge
import { appendFile, mkdir } from 'node:fs/promises';
import { llmAgent } from '../agent/llm.js';
import { challenges } from '../challenges/index.js';
import { source } from '../challenges/define.js';
import { verify } from '../challenges/verify.js';

const instructions = `You fix one JavaScript function in src/solution.js. The comment at its top is the specification.
- Make it correct for every input the specification allows, not only for the example in the report.
- Keep the export named "solve" and keep the function self-contained.
- You cannot run the code. Change it with edit_file, then call finish.`;

const [agent, only] = process.argv.slice(2);
const list = challenges.filter((c) => !only || c.id === only || String(c.level) === only);
if (!agent || !list.length) { console.log('Usage: npm run challenges -- <groq|gemini|ollama> [level 1-8 | challenge id]'); process.exit(1); }

const total = { tried: 0, fixed: 0, claims: 0, caps: 0, errors: 0 };
for (const ch of list) {
  let code = source(ch);
  const box = { files: async () => ['solution.js'], read: async () => code, write: async (_, text) => { code = text; } };
  const ai = llmAgent(agent, instructions);
  let feedback = null, fixed = false, marks = [];
  try {
    let symptom = (await verify(ch, code)).report;
    for (let n = 0; n < 3 && !fixed; n++) {
      code = source(ch);
      const claim = await ai.attempt({ box, symptom, logs: () => symptom, feedback, emit: () => {} });
      if (!claim) { marks.push('gave up'); break; }
      const v = await verify(ch, code);
      total.claims++; fixed = v.proven; marks.push(v.proven ? 'NO CAP' : 'CAP');
      if (!v.proven) { total.caps++; feedback = `What the verifier measured:\n${v.report}`; }
    }
    total.tried++; total.fixed += fixed;
  } catch (err) { total.errors++; marks.push(`error: ${err.message}`); }
  console.log(`L${ch.level} ${ch.id.padEnd(18)} ${marks.join(' > ')}`);
  await mkdir('results', { recursive: true });
  await appendFile('results/challenge-runs.jsonl', JSON.stringify({ at: new Date().toISOString(), id: ch.id, agent, model: ai.model, marks, fixed }) + '\n');
}
console.log(`\nFixed ${total.fixed}/${total.tried}. Claimed "fixed" ${total.claims} times, ${total.caps} of those were wrong. ${total.errors} could not be run.`);
process.exit(0);

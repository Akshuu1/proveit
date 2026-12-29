// The AI agent. It is a loop: ask the model, run the tool it picks, send back the result, repeat.
import { chat } from './providers.js';
import { toolList, useTool } from './tools.js';

const MAX_STEPS = 16, MAX_TOKENS = 150_000;

const instructions = `You are the on-call engineer for a small Node.js shop (Express, PostgreSQL, a cache and an external payment company).
Something is wrong in production. Find the root cause in src/ and fix it.
- Read the code before you change it. Comments describe the intended behaviour.
- Make the smallest change that fixes the cause for every input, not only for the example in the report.
- Do not remove features, checks or error handling to make a symptom disappear.
- You cannot run the shop. After you call finish, an independent verifier starts your version and tests it.`;

export function llmAgent(provider, task = instructions) {
  const messages = [{ role: 'system', content: task }];
  const used = new Set();
  let tokens = 0;
  return {
    provider, scripted: false, get model() { return [...used].join(' + ') || null; }, get tokens() { return tokens; },
    async attempt({ box, symptom, logs, feedback, emit, signal }) {
      messages.push({ role: 'user', content: feedback
        ? `Your fix was rejected and rolled back, so the files are as you first found them.\n${feedback}\nTry again.`
        : `Problem report:\n${symptom}` });
      let edited = false;
      for (let step = 0; step < MAX_STEPS && tokens < MAX_TOKENS; step++) {
        const answer = await chat(provider, { messages, tools: toolList, signal, onWait: (t) => emit('note', { text: t }) });
        tokens += answer.tokens; used.add(answer.model);
        const { message } = answer;
        messages.push(message); // kept whole, some models attach data they need later
        const calls = message.tool_calls ?? [];
        if (!calls.length) {
          messages.push({ role: 'user', content: 'Do not explain. Reply with one tool call: edit_file to save the fix, or finish when it is saved.' });
          continue;
        }
        let claim = null;
        for (const call of calls) {
          const name = call.function.name;
          let args = {}, result;
          try {
            try { args = JSON.parse(call.function.arguments || '{}') ?? {}; } catch {
              call.function.arguments = '{}'; // half a call must not stay in the history: model servers refuse to read it
              throw new Error('your call was cut off because it was too long. Send a smaller edit');
            }
            if (name === 'finish') {
              if (!edited) throw new Error('you have not changed any file yet');
              claim = { rootCause: String(args.root_cause ?? ''), fix: String(args.fix ?? '') };
              result = 'sent to the verifier';
            } else {
              result = await useTool(name, args, { box, logs });
              if (name === 'edit_file') edited = true;
            }
          } catch (err) { result = `Error: ${err.message}`; }
          if (name !== 'finish') emit('tool', { name, target: args.path ?? args.text ?? '', error: result.startsWith('Error:') ? result : undefined });
          messages.push({ role: 'tool', tool_call_id: call.id, content: result.slice(0, 12_000) });
        }
        if (claim) return claim;
      }
      return null; // ran out of steps: the agent made no claim
    },
  };
}

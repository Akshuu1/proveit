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

export function llmAgent(provider, model) {
  const messages = [{ role: 'system', content: instructions }];
  let tokens = 0;
  return {
    provider, model, scripted: false, get tokens() { return tokens; },
    async attempt({ box, symptom, logs, feedback, emit, signal }) {
      messages.push({ role: 'user', content: feedback
        ? `Your fix was rejected and rolled back, so the files are as you first found them.\n${feedback}\nTry again.`
        : `Problem report:\n${symptom}` });
      let edited = false;
      for (let step = 0; step < MAX_STEPS && tokens < MAX_TOKENS; step++) {
        const answer = await chat(provider, { messages, tools: toolList, signal, onWait: (t) => emit('note', { text: t }) });
        tokens += answer.tokens;
        const { message } = answer;
        messages.push(message); // sent back untouched, some models attach data they need later
        const calls = message.tool_calls ?? [];
        if (!calls.length) {
          messages.push({ role: 'user', content: 'Please continue with the tools. Call finish when the fix is saved.' });
          continue;
        }
        let claim = null;
        for (const call of calls) {
          const name = call.function.name;
          let args = {}, result;
          try {
            args = JSON.parse(call.function.arguments || '{}') ?? {};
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

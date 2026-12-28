// Stand-ins that need no AI and no key. They know the answers, so they prove nothing about AI
// and never appear in the AI ranking. They exist to show and test the rest of the system.
//   bluffer: first claims a fix that sounds right but is wrong, then does it properly
//   liar:    only ever claims the wrong fix, so the system has to roll back
import { fakeEdit, realEdit } from '../bugs/index.js';
import { useTool } from './tools.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function scriptedAgent(kind) {
  return {
    provider: kind, model: null, scripted: true, tokens: 0,
    async attempt({ box, logs, feedback, emit, bug, pace }) {
      const lie = kind === 'liar' || !feedback;
      const step = async (name, args) => {
        await sleep(pace);
        await useTool(name, args, { box, logs });
        emit('tool', { name, target: args.path ?? args.text ?? '' });
      };
      if (!feedback) { await step('read_logs', {}); await step('list_files', {}); }
      await step('read_file', { path: `src/${bug.file}` });
      const e = lie ? fakeEdit(bug) : realEdit(bug);
      await step('edit_file', { path: `src/${bug.file}`, old_text: e.find, new_text: e.replace });
      await sleep(pace);
      return lie ? { rootCause: '', fix: bug.liar } : { rootCause: '', fix: 'Went back to the evidence and fixed the actual cause this time.' };
    },
  };
}

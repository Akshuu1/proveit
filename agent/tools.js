// Everything the AI is allowed to do. It cannot run commands, reach the internet,
// or see files outside src/.
import { swap } from '../bugs/index.js';

const tool = (name, description, properties = {}, required = Object.keys(properties)) =>
  ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });
const text = (description) => ({ type: 'string', description });

export const toolList = [
  tool('list_files', 'List the source files of the shop.'),
  tool('read_file', 'Read one source file.', { path: text('For example src/orders.js') }),
  tool('search_code', 'Find lines that contain some text, in all files.', { text: text('Text to look for') }),
  tool('read_logs', 'Read what monitoring has seen: slow routes, query counts and exceptions.'),
  tool('edit_file', 'Replace one piece of code. old_text must match the file exactly and appear once.',
    { path: text('File to change'), old_text: text('Exact code to replace'), new_text: text('New code') }),
  tool('finish', 'Call this when you believe the problem is fixed.',
    { root_cause: text('What was wrong, in one sentence'), fix: text('What you changed, in one sentence') }),
];

export async function useTool(name, args, { box, logs }) {
  if (name === 'list_files') return (await box.files()).map((f) => `src/${f}`).join('\n');
  if (name === 'read_file') return box.read(args.path);
  if (name === 'read_logs') return logs();
  if (name === 'search_code') {
    if (!args.text) throw new Error('text is empty');
    const hits = [];
    for (const f of await box.files()) (await box.read(f)).split('\n').forEach((line, i) => {
      if (line.toLowerCase().includes(String(args.text).toLowerCase())) hits.push(`src/${f}:${i + 1}: ${line.trim()}`);
    });
    return hits.slice(0, 40).join('\n') || 'nothing found';
  }
  if (name === 'edit_file') {
    if (!args.old_text) throw new Error('old_text is empty');
    await box.write(args.path, swap(await box.read(args.path), String(args.old_text), String(args.new_text ?? '')));
    return 'saved';
  }
  throw new Error(`there is no tool called ${name}`);
}

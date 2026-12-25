import { listModels, providerIds } from '../agent/providers.js';
for (const id of providerIds) {
  try { const m = await listModels(id); console.log(`\n${id}:`, m ? '\n  ' + m.join('\n  ') : 'no key in .env'); }
  catch (err) { console.log(`\n${id}: ${id === 'ollama' ? 'not running on this computer' : err.message}`); }
}

// Puts the measured scores and the list of AI recordings on the public page: npm run publish-scores
import { readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from '../server/sandbox.js';
import { scores } from '../server/scores.js';
const recorded = (await readdir(path.join(ROOT, 'dashboard/public/replays/ai')).catch(() => [])).map((f) => f.replace('.json', '')).sort();
await writeFile(path.join(ROOT, 'results/ranking.json'), JSON.stringify({ scores: await scores(), recorded }, null, 2) + '\n');
console.log(`${recorded.length} AI recordings published`);

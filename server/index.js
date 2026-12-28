import { clearOldSandboxes } from './sandbox.js';
import { startServer } from './app.js';
import { agents } from './engine.js';

await clearOldSandboxes();
const { origin, close } = await startServer({ port: Number(process.env.PORT ?? 4000), host: process.env.HOST ?? '127.0.0.1', maxVisitors: Number(process.env.MAX_VISITORS ?? 3) });
const ai = agents().filter((a) => !a.scripted);
console.log(`\n  ProveIt is running: ${origin}\n  AI: ${ai.length ? ai.map((a) => `${a.label} (${a.model})`).join(', ') : 'none yet, using the scripted agents. See .env.example'}\n`);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await close(); process.exit(0); });

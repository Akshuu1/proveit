// Starts one copy of the shop. The control server runs this in a locked-down child process.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { start } from '../sdk/index.js';
import { openDb } from './db.js';
import { openCache } from './cache.js';

const src = path.resolve(process.env.SHOP_SRC ?? 'shop/src');
const load = (f) => import(pathToFileURL(path.join(src, f)));

const monitor = start({ url: process.env.INGEST_URL, key: process.env.PROJECT_KEY ?? 'local' });
const { schema } = await load('schema.js');
const store = await openDb(schema, monitor.query);
const cache = await openCache(process.env.REDIS_URL, process.env.PROJECT_KEY ?? 'local');
const { createApp } = await load('app.js');
const app = createApp({ db: store.db, cache, gatewayUrl: process.env.GATEWAY_URL }, monitor);

const server = app.listen(Number(process.env.PORT ?? 0), '127.0.0.1', () => {
  const { port } = server.address();
  if (process.send) process.send({ ready: true, port });
  else console.log(`shop on http://localhost:${port}/api/products`);
});

// Lets the verifier look inside. The shop code never sees this channel.
process.on('message', async ({ id, op, sql, params }) => {
  try {
    let result;
    if (op === 'sql') result = (await store.raw(sql, params)).rows;
    if (op === 'stats') { globalThis.gc?.(); result = { heap: process.memoryUsage().heapUsed, inUse: store.inUse() }; }
    if (op === 'queries') result = store.seenSql();
    process.send({ id, result });
  } catch (err) { process.send({ id, error: err.message }); }
});
process.on('disconnect', () => process.exit());

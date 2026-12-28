// Real PostgreSQL, running inside this process (PGlite), so there is nothing to install.
// The small pool on top behaves like a normal one: 5 connections, and you must give them back.
import { PGlite } from '@electric-sql/pglite';

const MAX = 5, WAIT_MS = 1000;

export async function openDb(schema, onQuery) {
  const pg = new PGlite();
  await pg.exec(schema);
  await pg.exec(seed);
  const seenSql = new Map();
  let inUse = 0;
  const waiting = [];

  async function acquire() {
    if (inUse < MAX) { inUse++; return; }
    await new Promise((resolve, reject) => {
      const entry = { resolve };
      const t = setTimeout(() => {
        waiting.splice(waiting.indexOf(entry), 1);
        reject(new Error(`database pool exhausted: all ${MAX} connections are in use`));
      }, WAIT_MS);
      entry.resolve = () => { clearTimeout(t); resolve(); };
      waiting.push(entry);
    });
  }
  function release() { const next = waiting.shift(); if (next) next.resolve(); else inUse--; }
  async function run(sql, params) {
    const began = performance.now();
    try {
      // A normal database is a network trip away. Without this the shop would be unrealistically fast,
      // and bugs that need two customers at the same moment could never show up.
      await new Promise((r) => setTimeout(r, 1));
      return await pg.query(sql, params);
    } finally {
      const ms = performance.now() - began;
      onQuery(ms);
      const s = seenSql.get(sql) ?? { sql, params, n: 0, ms: 0 };
      s.n++; s.ms += ms; s.params = params;
      if (seenSql.size < 200) seenSql.set(sql, s);
    }
  }
  return {
    db: {
      async query(sql, params) { await acquire(); try { return await run(sql, params); } finally { release(); } },
      async connect() {
        await acquire();
        let open = true;
        return { query: run, release() { if (open) { open = false; release(); } } };
      },
    },
    raw: (sql, params) => pg.query(sql, params),
    inUse: () => inUse,
    seenSql: () => [...seenSql.values()],
  };
}

const names = ['Pixel Hoodie', 'Lo-fi Headphones', 'Cloud Slides', 'Retro Keyboard', 'Matcha Kit', 'Neon Desk Lamp',
  'Film Camera', 'Tote of Doom', 'Mini Projector', 'Chrome Bottle', 'Puffer Vest', 'Mood Speaker', 'Glass Mug',
  'Skate Deck', 'Vinyl Stand', 'Bucket Hat', 'Desk Cactus', 'Aux Cable Deluxe', 'Sticker Vault', 'Weekend Duffel'];
const q = (s) => `'${s.replace(/'/g, "''")}'`;
const seed = `
INSERT INTO sellers SELECT i, 'Studio ' || i FROM generate_series(1, 8) i;
INSERT INTO products SELECT i, 1 + i % 8, (ARRAY[${names.map(q)}])[1 + (i - 1) % 20] || CASE WHEN i > 20 THEN ' v2' ELSE '' END,
  CASE WHEN i % 9 = 4 THEN NULL ELSE 'Small batch, made to last, and it goes with everything you already own.' END,
  repeat('Materials, sizing, care and delivery notes. ', 140), 49900 + (i * 37 % 60) * 5000, 100000
  FROM generate_series(1, 40) i;
-- Most reviews belong to older products that are no longer listed.
INSERT INTO reviews SELECT i, 1 + i % 2000, 1 + i % 5, 'Review number ' || i FROM generate_series(1, 60000) i;
INSERT INTO users (name, email) SELECT 'Customer ' || i, 'customer' || i || '@example.com' FROM generate_series(1, 50) i;
ANALYZE;`;

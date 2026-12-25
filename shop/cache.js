// Redis when REDIS_URL is set, otherwise the same three functions over a Map.
export async function openCache(url, prefix) {
  if (url) {
    const { createClient } = await import('redis');
    const client = createClient({ url, socket: { connectTimeout: 1500, reconnectStrategy: (n) => Math.min(n * 200, 3000) }, disableOfflineQueue: true });
    client.on('error', () => {});
    await client.connect().catch(() => {});
    const k = (key) => `proveit:${prefix}:${key}`;
    // If Redis goes down the shop gets slower, not broken.
    return {
      async get(key) { try { return JSON.parse(await client.get(k(key))); } catch { return null; } },
      async set(key, value, seconds) { try { await client.set(k(key), JSON.stringify(value), { EX: seconds }); } catch {} },
      async del(key) { try { await client.del(k(key)); } catch {} },
    };
  }
  const map = new Map();
  return {
    async get(key) { const e = map.get(key); return e && e.until > Date.now() ? e.value : null; },
    async set(key, value, seconds) { map.set(key, { value, until: Date.now() + seconds * 1000 }); },
    async del(key) { map.delete(key); },
  };
}

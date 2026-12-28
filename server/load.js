// Pretend customers. Each one opens pages, waits a moment, and opens the next.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const page = () => pick(['/api/products', '/api/products', `/api/products/${1 + Math.floor(Math.random() * 40)}`, `/api/products/${1 + Math.floor(Math.random() * 40)}/reviews`]);

export function lightTraffic(getBase) {
  let on = true;
  (async () => {
    while (on) {
      const base = getBase();
      if (base) fetch(base + page(), { signal: AbortSignal.timeout(3000) }).then((r) => r.arrayBuffer()).catch(() => {});
      await sleep(110);
    }
  })();
  return () => { on = false; };
}

export async function crowd(base, users, seconds) {
  const times = []; let errors = 0;
  const end = Date.now() + seconds * 1000;
  await Promise.all(Array.from({ length: users }, async () => {
    await sleep(Math.random() * 200);
    while (Date.now() < end) {
      const began = performance.now();
      try {
        const r = await fetch(base + page(), { signal: AbortSignal.timeout(8000) });
        await r.arrayBuffer();
        if (r.status >= 500) errors++; else times.push(performance.now() - began);
      } catch { errors++; }
      await sleep(150 + Math.random() * 100);
    }
  }));
  times.sort((a, b) => a - b);
  return { users, p95: Math.round(times[Math.floor(times.length * 0.95)] ?? 0), rps: Math.round(times.length / seconds), errors };
}

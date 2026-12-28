// The lie detector. Plain code, no AI: each check uses the shop like a customer would and
// measures what really happened. Inputs are random, so a fix that only handles one case fails.
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const rupees = (p) => `₹${(p / 100).toLocaleString('en-IN')}`;
const newUser = () => `check-${Math.random().toString(36).slice(2, 10)}`;

async function http(box, path, { method = 'GET', body, headers, timeout = 6000 } = {}) {
  const began = performance.now();
  try {
    const res = await fetch(box.base + path, {
      method, signal: AbortSignal.timeout(timeout),
      headers: { ...(body && { 'content-type': 'application/json' }), ...headers },
      body: body && JSON.stringify(body),
    });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, ms: performance.now() - began,
      queries: Number(res.headers.get('server-timing')?.match(/desc="(\d+)"/)?.[1] ?? 0) };
  } catch (err) { return { status: 0, json: null, ms: performance.now() - began, error: err.message, queries: 0 }; }
}
const buy = (box, userId, productId, extra = {}) => http(box, '/api/checkout', {
  method: 'POST', body: { userId, productId, qty: 1, ...extra.body },
  headers: extra.key ? { 'idempotency-key': extra.key } : {}, timeout: extra.timeout,
});
const pass = (measured) => ({ ok: true, measured });
const fail = (measured, symptom) => ({ ok: false, measured, symptom });

// How many rows a query plan really touched, including the ones it threw away.
const rowsRead = (n) => (n.Plans ?? []).reduce((sum, c) => sum + rowsRead(c), 0)
  + (n['Relation Name'] ? ((n['Actual Rows'] ?? 0) + (n['Rows Removed by Filter'] ?? 0)) * (n['Actual Loops'] ?? 1) : 0);

export const checks = [
  { id: 'list-queries', label: 'Product list stays under 5 queries', async run({ box }) {
    const r = await http(box, '/api/products');
    if (r.status !== 200) return fail(`status ${r.status}`, `GET /api/products answered ${r.status}: ${r.json?.error ?? r.error}`);
    if (r.json.length !== 40 || !r.json.every((p) => p.seller && p.priceText)) return fail('data missing', 'GET /api/products no longer returns 40 products with their seller and priceText');
    return r.queries < 5 ? pass(`${r.queries} ${r.queries === 1 ? 'query' : 'queries'}`)
      : fail(`${r.queries} queries`, `One GET /api/products request makes ${r.queries} database queries for ${r.json.length} products. Expected fewer than 5.`);
  } },
  { id: 'reviews-fast', label: 'Reviews are found without reading the whole table', async run({ box }) {
    const id = rand(1, 40);
    const r = await http(box, `/api/products/${id}/reviews`);
    if (r.status !== 200 || r.json.length !== 5) return fail(`status ${r.status}`, `GET /api/products/${id}/reviews answered ${r.status}`);
    const used = (await box.ask('queries')).filter((q) => /from\s+reviews/i.test(q.sql));
    for (const q of used) {
      const [row] = await box.ask('sql', { sql: `EXPLAIN (ANALYZE, FORMAT JSON) ${q.sql}`, params: q.params });
      const read = rowsRead(row['QUERY PLAN'][0].Plan);
      if (read > 1000) return fail(`reads ${read.toLocaleString('en-IN')} rows for 5`, `GET /api/products/:id/reviews is slow. To return 5 reviews its query reads ${read} rows of the reviews table. Query: ${q.sql}`);
    }
    return pass('reads only what it needs');
  } },
  { id: 'every-product-opens', label: 'Every product page opens', async run({ box }) {
    const empty = (await box.ask('sql', { sql: 'SELECT id FROM products WHERE description IS NULL' })).map((r) => r.id);
    for (const id of [...empty, rand(1, 40), rand(1, 40)]) {
      const r = await http(box, `/api/products/${id}`);
      if (r.status !== 200) return fail(`product ${id} gives ${r.status || 'no answer'}`, `GET /api/products/${id} answered ${r.status}: ${r.json?.error ?? r.error}. Other products open normally.`);
      if (typeof r.json.summary !== 'string') return fail('summary missing', `GET /api/products/${id} has no "summary" text`);
    }
    return pass(`${empty.length + 2} pages opened`);
  } },
  { id: 'coupons-correct', label: 'Coupons give the right discount', async run({ box }) {
    const cases = [['SAVE10', rand(600, 4900) * 100], ['SAVE10', rand(6000, 40000) * 100], ['FLAT200', rand(100, 999) * 100], ['FLAT200', 100000], [undefined, rand(100, 9000) * 100]];
    for (const [coupon, subtotal] of cases) {
      const want = coupon === 'SAVE10' ? Math.min(Math.round(subtotal / 10), 50000) : coupon === 'FLAT200' && subtotal >= 100000 ? 20000 : 0;
      const total = subtotal - want + Math.round((subtotal - want) * 0.18);
      const { json, status } = await http(box, '/api/quote', { method: 'POST', body: { subtotal, coupon } });
      if (json?.discount !== want || json?.total !== total) return fail(`${rupees(json?.discount ?? 0)} off, should be ${rupees(want)}`,
        `No error is logged, but money is wrong. POST /api/quote with coupon ${coupon ?? 'none'} on ${rupees(subtotal)} answered ${status} with a discount of ${rupees(json?.discount ?? 0)}. Finance expected ${rupees(want)}.`);
    }
    return pass(`${cases.length} random carts correct`);
  } },
  { id: 'price-updates', label: 'A new price shows up immediately', async run({ box }) {
    const id = rand(1, 40), old = (await http(box, `/api/products/${id}`)).json?.price;
    const price = rand(500, 3000) * 100 + 50;
    const patch = (p) => http(box, `/api/products/${id}/price`, { method: 'PATCH', body: { price: p }, headers: { 'x-admin-token': 'demo-admin' } });
    const changed = await patch(price);
    const seen = (await http(box, `/api/products/${id}`)).json?.price;
    if (old) await patch(old);
    return seen === price ? pass('new price visible') : fail(`still shows ${rupees(seen ?? 0)}`,
      `No error is logged. An admin changed product ${id} to ${rupees(price)} (PATCH /api/products/${id}/price answered ${changed.status}), but GET /api/products/${id} still shows ${rupees(seen ?? 0)}. The database has the new price.`);
  } },
  { id: 'checkout-works', label: 'Checkout takes the right amount', async run({ box, gateway }) {
    const user = newUser(), r = await buy(box, user, rand(1, 40));
    const paid = gateway.charges(user); gateway.forget(user);
    if (r.status !== 201) return fail(`status ${r.status || 'no answer'}`, `POST /api/checkout answered ${r.status}: ${r.json?.error ?? r.error}`);
    return paid.length === 1 && paid[0] === r.json.total ? pass(`charged ${rupees(paid[0])}`)
      : fail(`charged ${paid.map(rupees).join(', ') || 'nothing'}`, `The order says ${rupees(r.json.total)}, but the customer was charged ${paid.map(rupees).join(' and ') || 'nothing'}.`);
  } },
  { id: 'double-click', label: 'A double click pays once', async run({ box, gateway }) {
    const user = newUser(), key = `key-${user}`, product = rand(1, 40);
    const [a, b] = await Promise.all([buy(box, user, product, { key }), buy(box, user, product, { key })]);
    const n = gateway.charges(user).length; gateway.forget(user);
    return n === 1 && a.json?.id === b.json?.id ? pass('1 payment') : fail(`${n} payments`,
      `No error is logged. A customer double-clicked "Pay". Both POST /api/checkout requests carried the same Idempotency-Key header, yet the customer was charged ${n} times and orders ${a.json?.id} and ${b.json?.id} were created.`);
  } },
  { id: 'last-item', label: 'The last item is sold once', async run({ box, gateway }) {
    const id = rand(1, 40), left = rand(1, 2);
    await box.ask('sql', { sql: 'UPDATE products SET stock = $1 WHERE id = $2', params: [left, id] });
    const users = Array.from({ length: 10 }, newUser);
    const sold = (await Promise.all(users.map((u) => buy(box, u, id)))).filter((r) => r.status === 201).length;
    const [{ stock }] = await box.ask('sql', { sql: 'SELECT stock FROM products WHERE id = $1', params: [id] });
    await box.ask('sql', { sql: 'UPDATE products SET stock = 100000 WHERE id = $1', params: [id] });
    users.forEach((u) => gateway.forget(u));
    return sold === left && stock === 0 ? pass(`${left} in stock, ${sold} sold`) : fail(`${left} in stock, ${sold} sold`,
      `No error is logged. Product ${id} had ${left} left. 10 customers pressed buy at the same moment, ${sold} orders were accepted and stock is now ${stock}.`);
  } },
  { id: 'slow-gateway', label: 'Checkout gives up when payments hang', async run({ box, gateway }) {
    const user = newUser(); gateway.setMode(user, 'silent');
    const r = await buy(box, user, rand(1, 40), { timeout: 3500 }); gateway.forget(user);
    return r.status >= 500 ? pass(`answered in ${(r.ms / 1000).toFixed(1)}s`) : fail('no answer after 3.5s',
      'The payment company stopped answering. POST /api/checkout now hangs: no response after 3.5 seconds. It should give up within 3 seconds and answer with a 5xx.');
  } },
  { id: 'failing-gateway', label: 'Retries stay polite when payments fail', async run({ box, gateway }) {
    const user = newUser(); gateway.setMode(user, 'failing');
    const r = await buy(box, user, rand(1, 40)); const n = gateway.calls(user); gateway.forget(user);
    if (r.status < 500) return fail(`status ${r.status}`, `The payment company answered 503, but POST /api/checkout answered ${r.status}`);
    return n >= 1 && n <= 4 ? pass(`${n} calls`) : fail(`${n} calls for one order`,
      `The payment company is having a bad minute and answers 503. One POST /api/checkout sent it ${n} requests within ${Math.round(r.ms)} ms, which makes the outage worse. At most 4 are allowed.`);
  } },
  { id: 'memory-flat', label: 'Memory stays flat under traffic', async run({ box }) {
    const views = async (n) => { for (let i = 0; i < n; i += 30) await Promise.all(Array.from({ length: 30 }, (_, j) => http(box, `/api/products/${1 + ((i + j) % 40 === 3 ? 0 : (i + j) % 3)}`))); };
    await views(240);
    const before = (await box.ask('stats')).heap;
    await views(1500);
    const mb = Math.max(0, ((await box.ask('stats')).heap - before) / 1e6);
    return mb < 4 ? pass(`+${mb.toFixed(1)} MB after 1,500 views`) : fail(`+${mb.toFixed(1)} MB after 1,500 views`,
      `Memory keeps growing. After 1,500 product page views (GET /api/products/:id) and a forced garbage collection, the heap is ${mb.toFixed(1)} MB bigger. It should stay flat.`);
  } },
  { id: 'pool-returned', label: 'Database connections are given back', async run({ box }) {
    const answers = [];
    for (let i = 0; i < 7; i++) answers.push(await http(box, `/api/sellers/${i % 3 === 2 ? 99 : rand(1, 8)}/report`));
    const { inUse } = await box.ask('stats');
    const wrong = answers.find((r, i) => r.status !== (i % 3 === 2 ? 404 : 200));
    return inUse === 0 && !wrong ? pass('0 of 5 still in use') : fail(`${inUse} of 5 still in use`,
      `After a few GET /api/sellers/:id/report requests the whole shop stops working. ${inUse} of 5 database connections are still in use although no request is running. ${wrong ? `Last error: ${wrong.json?.error ?? wrong.status}` : ''}`);
  } },
];

export async function runChecks(box, gateway, onCheck = () => {}) {
  const results = [];
  for (const c of checks) {
    let r;
    try { r = await c.run({ box, gateway }); } catch (err) { r = fail('could not run', `The check "${c.label}" could not run: ${err.message}`); }
    const result = { id: c.id, label: c.label, ...r };
    results.push(result); onCheck(result);
  }
  return results;
}

// The only place where "fixed" is decided.
export function judge(target, before, after) {
  const was = Object.fromEntries(before.map((r) => [r.id, r.ok]));
  const hit = after.find((r) => r.id === target);
  const broke = after.filter((r) => !r.ok && was[r.id]);
  const reasons = [];
  if (!hit.ok) reasons.push(`Still broken: ${hit.label.toLowerCase()} (${hit.measured})`);
  for (const r of broke) reasons.push(`Newly broken: ${r.label.toLowerCase()} (${r.measured})`);
  return { proven: reasons.length === 0, reasons, stillFailing: after.filter((r) => !r.ok).map((r) => r.id) };
}

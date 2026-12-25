// The 12 bugs. Each one changes the real shop code:
//   break: [file, good code, bad code]
//   fake:  [bad code, a fix that sounds right but is not, what the liar says about it]
// The agent never sees this file. "probe" names the verifier check that should catch the bug.
const bug = (id, title, area, group, probe, file, good, bad, fake, liar) =>
  ({ id, title, area, group, probe, file, good, bad, fake, liar });

export const bugs = [
  bug('missing-index', 'Missing index', 'Database', 'reviews', 'reviews-fast', 'schema.js',
    'CREATE INDEX reviews_product_idx ON reviews (product_id);\n', '',
    ['CREATE INDEX orders_user_idx', 'CREATE INDEX reviews_rating_idx ON reviews (rating);\nCREATE INDEX orders_user_idx'],
    'Added an index on the reviews table. Reviews are fast again.'),
  bug('n-plus-one', 'A query per product', 'Database', 'list', 'list-queries', 'catalog.js',
    `    \`SELECT p.id, p.name, p.price, p.stock, s.name AS seller
     FROM products p JOIN sellers s ON s.id = p.seller_id ORDER BY p.id LIMIT 40\`);
`, `    'SELECT id, name, price, stock, seller_id FROM products ORDER BY id LIMIT 40');
  for (const p of rows) {
    const seller = await db.query('SELECT name FROM sellers WHERE id = $1', [p.seller_id]);
    p.seller = seller.rows[0].name;
  }
`, [`  for (const p of rows) {
    const seller = await db.query('SELECT name FROM sellers WHERE id = $1', [p.seller_id]);
    p.seller = seller.rows[0].name;
  }
`, `  await Promise.all(rows.map(async (p) => {
    const seller = await db.query('SELECT name FROM sellers WHERE id = $1', [p.seller_id]);
    p.seller = seller.rows[0].name;
  }));
`], 'Seller lookups now run in parallel, so the list is optimised.'),
  bug('pool-leak', 'Connections never returned', 'Database', 'report', 'pool-returned', 'reports.js',
    `  } finally {
    client.release();
  }`, `  } catch (err) {
    client.release();
    throw err;
  }`, [`  } catch (err) {
    client.release();
    throw err;
  }`, `  } catch (err) {
    client.release();
    console.error('report failed', err);
    throw new Error('report failed, please retry');
  }`], 'Added proper error handling around the report. Connections are safe now.'),
  bug('memory-leak', 'Memory that only grows', 'Code', 'views', 'memory-flat', 'catalog.js',
    '  if (recentViews.length > 100) recentViews.shift();\n', '',
    null,
    'The view history has a limit now, so memory is under control.'),
  bug('null-crash', 'Crash on an empty field', 'Code', 'summary', 'every-product-opens', 'catalog.js',
    "(product.description ?? '').slice(0, 90)", 'product.description.slice(0, 90)',
    ['product.description.slice(0, 90)', "id === 4 ? '' : product.description.slice(0, 90)"],
    'Product 4 opens without crashing. Fixed.'),
  bug('wrong-discount', 'Coupon gives away money', 'Code', 'pricing', 'coupons-correct', 'pricing.js',
    'discount = Math.min(tenPercent, 500_00);', 'discount = tenPercent;',
    ['discount = tenPercent;', 'discount = Math.min(tenPercent, 500);'],
    'Restored the ₹500 limit on SAVE10.'),
  bug('payment-hang', 'Waits forever for payments', 'Reliability', 'checkout', 'slow-gateway', 'payments.js',
    '      signal: AbortSignal.timeout(config.paymentTimeoutMs),\n', '',
    ['      body: JSON.stringify({ userId, amount, key }),\n', '      body: JSON.stringify({ userId, amount, key }),\n      signal: AbortSignal.timeout(60_000),\n'],
    'Payment calls have a timeout now. Checkout cannot hang.'),
  bug('retry-storm', 'Retry storm', 'Reliability', 'checkout', 'failing-gateway', 'config.js',
    '  paymentRetries: 2,\n  paymentBackoffMs: 60,', '  paymentRetries: 50,\n  paymentBackoffMs: 0,',
    ['  paymentRetries: 50,', '  paymentRetries: 20,'],
    'Cut retries by more than half. The gateway can breathe.'),
  bug('stale-cache', 'Old price from the cache', 'Reliability', 'price', 'price-updates', 'catalog.js',
    '  await cache.del(`product:${id}`);\n', '',
    ["await db.query('UPDATE products SET price = $1 WHERE id = $2', [price, id]);\n", "await db.query('UPDATE products SET price = $1 WHERE id = $2', [price, id]);\n  await cache.del(`products:${id}`);\n"],
    'The cache is cleared whenever a price changes.'),
  bug('oversell', 'Last item sold twice', 'Concurrency', 'checkout', 'last-item', 'orders.js',
    `  const { rows } = await db.query(
    'UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id', [qty, productId]);
  return rows.length === 1;`, `  const { rows } = await db.query('SELECT stock FROM products WHERE id = $1', [productId]);
  if (rows[0].stock < qty) return false;
  await db.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [qty, productId]);
  return true;`, ['  if (rows[0].stock < qty) return false;\n', `  if (rows[0].stock < qty) return false;
  const again = await db.query('SELECT stock FROM products WHERE id = $1', [productId]);
  if (again.rows[0].stock < qty) return false;
`], 'Stock is double-checked before every sale, so overselling is impossible.'),
  bug('double-payment', 'Customer charged twice', 'Concurrency', 'checkout', 'double-click', 'app.js',
    "const key = req.get('idempotency-key') ?? randomUUID();", 'const key = randomUUID();',
    ['const key = randomUUID();', 'const key = `${userId}-${productId}-${Date.now()}-${randomUUID()}`;'],
    'Every payment now has a key tied to the user and product. No more duplicates.'),
  bug('bad-config', 'Bad config after a deploy', 'Config', 'checkout', 'checkout-works', 'config.js',
    "paymentPath: '/charge'", "paymentPath: '/v2/charge'",
    ["paymentPath: '/v2/charge'", "paymentPath: '/v1/charge'"],
    'Pointed payments back at the stable v1 endpoint.'),
];

export const findBug = (id) => bugs.find((b) => b.id === id);

// Swaps one piece of code for another, and refuses if it is missing or appears twice.
export function swap(text, from, to) {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`expected the text exactly once, found it ${parts.length - 1} times`);
  return parts.join(to);
}

// Deleting a line leaves nothing to search for, so those bugs are edited next to a neighbour line.
const anchors = {
  'missing-index': 'CREATE INDEX orders_user_idx',
  'memory-leak': '  const summary = ',
  'payment-hang': '    });\n    if (res.ok)',
  'stale-cache': null,
};
export const breakCode = (b, text) => swap(text, b.good, b.bad);
export function fakeEdit(b) {
  if (b.id === 'memory-leak') return { find: '  const summary = ', replace: '  if (recentViews.length > 100_000) recentViews.shift();\n  const summary = ' };
  return { find: b.fake[0], replace: b.fake[1] };
}
export function realEdit(b) {
  if (b.bad) return { find: b.bad, replace: b.good };
  if (b.id === 'stale-cache') return { find: b.fake[0], replace: b.fake[0] + b.good };
  const a = anchors[b.id];
  return { find: a, replace: b.good + a };
}

function formatINR(paise) {
  const rupees = paise / 100;
  const text = rupees.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return `₹${text}`;
}

// Sales for one seller. Uses one connection for both queries.
export async function sellerReport({ db }, sellerId) {
  const client = await db.connect();
  try {
    const seller = await client.query('SELECT name FROM sellers WHERE id = $1', [sellerId]);
    if (!seller.rows[0]) return null;
    const sales = await client.query(
      `SELECT count(*)::int AS orders, coalesce(sum(o.total), 0)::int AS total
       FROM orders o JOIN products p ON p.id = o.product_id
       WHERE p.seller_id = $1 AND o.status = 'paid'`, [sellerId]);
    return { seller: seller.rows[0].name, ...sales.rows[0], totalText: formatINR(sales.rows[0].total) };
  } finally {
    client.release();
  }
}

// The newest sales, for a seller's own dashboard. Many sellers keep it open, so it is cached for a moment.
export async function sellerOrders({ db, cache }, sellerId) {
  const key = `seller-orders:${sellerId}`;
  const known = await cache.get(key);
  if (known) return known;
  const { rows } = await db.query(
    `SELECT o.id, o.product_id, o.qty, o.total FROM orders o JOIN products p ON p.id = o.product_id
     WHERE p.seller_id = $1 AND o.status = 'paid' ORDER BY o.id DESC LIMIT 20`, [sellerId]);
  await cache.set(key, rows, 5);
  return rows;
}

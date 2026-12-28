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

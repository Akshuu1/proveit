export async function addToCart({ db }, userId, productId, qty) {
  await db.query(
    `INSERT INTO cart_items (user_id, product_id, qty) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, product_id) DO UPDATE SET qty = cart_items.qty + EXCLUDED.qty`, [userId, productId, qty]);
}

export async function getCart({ db }, userId) {
  const { rows } = await db.query(
    `SELECT c.product_id, c.qty, p.name, p.price FROM cart_items c JOIN products p ON p.id = c.product_id
     WHERE c.user_id = $1 ORDER BY c.product_id`, [userId]);
  return rows;
}

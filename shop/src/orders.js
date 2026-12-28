import { quote } from './pricing.js';
import { charge } from './payments.js';

function formatINR(paise) {
  const rupees = paise / 100;
  const text = rupees.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return `₹${text}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (status, message) => Object.assign(new Error(message), { status });

async function reserveStock(db, productId, qty) {
  const { rows } = await db.query(
    'UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id', [qty, productId]);
  return rows.length === 1;
}

// The same idempotency key always means the same order, however many times it is sent.
async function existingOrder(db, key) {
  for (let i = 0; i < 40; i++) {
    const { rows } = await db.query('SELECT * FROM orders WHERE idempotency_key = $1', [key]);
    if (!rows[0]) throw fail(409, 'the first attempt failed, try again');
    if (rows[0].status === 'paid') return rows[0];
    await sleep(100);
  }
  throw fail(409, 'order is still being processed');
}

export async function checkout(ctx, { userId, productId, qty, coupon, key }) {
  const { db } = ctx;
  const claim = await db.query(
    `INSERT INTO orders (idempotency_key, user_id, product_id, qty) VALUES ($1, $2, $3, $4)
     ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`, [key, userId, productId, qty]);
  if (!claim.rows[0]) return existingOrder(db, key);
  const orderId = claim.rows[0].id;

  let reserved = false;
  try {
    const { rows } = await db.query('SELECT price FROM products WHERE id = $1', [productId]);
    if (!rows[0]) throw fail(404, 'no such product');
    reserved = await reserveStock(db, productId, qty);
    if (!reserved) throw fail(409, 'sold out');
    const { total } = quote(rows[0].price * qty, coupon);
    await charge(ctx, { userId, amount: total, key });
    const paid = await db.query(
      `UPDATE orders SET status = 'paid', total = $1 WHERE id = $2 RETURNING *`, [total, orderId]);
    return paid.rows[0];
  } catch (err) {
    if (reserved) await db.query('UPDATE products SET stock = stock + $1 WHERE id = $2', [qty, productId]);
    await db.query('DELETE FROM orders WHERE id = $1', [orderId]);
    if (!err.status) err.status = 503;
    throw err;
  }
}

// One order, with everything that was paid back for it. Customers only ever see their own.
export async function getOrder({ db }, id, userId) {
  const { rows } = await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!rows[0]) return null;
  const back = await db.query('SELECT coalesce(sum(amount), 0)::int AS refunded FROM refunds WHERE order_id = $1', [id]);
  return { ...rows[0], ...back.rows[0] };
}

export async function listOrders({ db }, userId) {
  const { rows } = await db.query('SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC', [userId]);
  return rows.map((o) => ({ ...o, totalText: formatINR(o.total) }));
}

import { config } from './config.js';

function formatINR(paise) {
  const rupees = paise / 100;
  const text = rupees.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return `₹${text}`;
}

// Last 100 product views, used for the "recently viewed" strip.
const recentViews = [];

export async function listProducts({ db }) {
  const { rows } = await db.query(
    `SELECT p.id, p.name, p.price, p.stock, s.name AS seller
     FROM products p JOIN sellers s ON s.id = p.seller_id ORDER BY p.id LIMIT 40`);
  return rows.map((p) => ({ ...p, priceText: formatINR(p.price) }));
}

export async function searchProducts({ db }, text) {
  const { rows } = await db.query(
    'SELECT id, name, price FROM products WHERE name ILIKE $1 ORDER BY id LIMIT 20', [`%${text}%`]);
  return rows;
}

export async function getProduct({ db, cache }, id) {
  const key = `product:${id}`;
  let product = await cache.get(key);
  if (!product) {
    const { rows } = await db.query('SELECT * FROM products WHERE id = $1', [id]);
    if (!rows[0]) return null;
    product = rows[0];
    await cache.set(key, product, config.cacheSeconds);
  }
  recentViews.push({ at: Date.now(), snapshot: JSON.stringify(product) });
  if (recentViews.length > 100) recentViews.shift();
  const summary = (product.description ?? '').slice(0, 90);
  return { ...product, summary, priceText: formatINR(product.price) };
}

export async function getReviews({ db }, productId) {
  const { rows } = await db.query(
    'SELECT id, rating, body FROM reviews WHERE product_id = $1 ORDER BY rating DESC, id DESC LIMIT 5', [productId]);
  return rows;
}

export async function setPrice({ db, cache }, id, price) {
  await db.query('UPDATE products SET price = $1 WHERE id = $2', [price, id]);
  await cache.del(`product:${id}`);
}

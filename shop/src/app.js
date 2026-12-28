import express from 'express';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import * as catalog from './catalog.js';
import * as orders from './orders.js';
import { quote } from './pricing.js';
import { sellerReport } from './reports.js';

export function createApp(ctx, monitor) {
  const app = express();
  app.use(monitor.middleware);
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.get('/api/products', async (req, res) => res.json(await catalog.listProducts(ctx)));
  app.get('/api/products/:id', async (req, res) => {
    const product = await catalog.getProduct(ctx, Number(req.params.id));
    if (!product) return res.status(404).json({ error: 'no such product' });
    res.json(product);
  });
  app.get('/api/products/:id/reviews', async (req, res) =>
    res.json(await catalog.getReviews(ctx, Number(req.params.id))));
  app.patch('/api/products/:id/price', async (req, res) => {
    if (req.get('x-admin-token') !== config.adminToken) return res.status(403).json({ error: 'admins only' });
    await catalog.setPrice(ctx, Number(req.params.id), Number(req.body.price));
    res.json({ ok: true });
  });

  app.post('/api/quote', (req, res) => res.json(quote(Number(req.body.subtotal), req.body.coupon)));
  app.post('/api/checkout', async (req, res) => {
    const { userId, productId, qty = 1, coupon } = req.body;
    const key = req.get('idempotency-key') ?? randomUUID();
    res.status(201).json(await orders.checkout(ctx, { userId, productId, qty, coupon, key }));
  });
  app.get('/api/orders/:userId', async (req, res) => res.json(await orders.listOrders(ctx, req.params.userId)));
  app.get('/api/sellers/:id/report', async (req, res) => {
    const report = await sellerReport(ctx, Number(req.params.id));
    if (!report) return res.status(404).json({ error: 'no such seller' });
    res.json(report);
  });

  app.use(monitor.errorHandler);
  app.use((err, req, res, next) => res.status(err.status ?? 500).json({ error: err.message }));
  return app;
}

// Settings for the shop. All money is in paise (100 paise = 1 rupee).
export const config = {
  taxRate: 0.18,
  cacheSeconds: 60,
  adminToken: 'demo-admin',
  webhookSecret: 'demo-webhook',
  paymentPath: '/charge',
  paymentTimeoutMs: 1500,
  paymentRetries: 2,
  paymentBackoffMs: 60,
};

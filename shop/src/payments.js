import { config } from './config.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Talks to the payment gateway. A 5xx answer is retried; a timeout is not,
// because the money may already have moved.
export async function charge({ gatewayUrl }, { userId, amount, key }) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(gatewayUrl + config.paymentPath, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ userId, amount, key }),
      signal: AbortSignal.timeout(config.paymentTimeoutMs),
    });
    if (res.ok) return res.json();
    const message = `payment gateway answered ${res.status}: ${await res.text()}`;
    if (res.status < 500 || attempt >= config.paymentRetries) throw new Error(message);
    await sleep(config.paymentBackoffMs * 2 ** attempt);
  }
}

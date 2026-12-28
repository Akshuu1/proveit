// The payment company tells us about refunds. It sends an event again when our answer gets lost,
// so the same eventId can arrive several times, even at the same moment.
export async function recordRefund({ db }, { eventId, orderId, amount }) {
  await db.query(
    `WITH event AS (INSERT INTO webhook_events (id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id)
     INSERT INTO refunds (event_id, order_id, amount) SELECT id, $2, $3 FROM event`, [eventId, orderId, amount]);
}

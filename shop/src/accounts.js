const fail = (status, message) => Object.assign(new Error(message), { status });

// One account per email address. The unique index in schema.js decides, so two sign-ups at once are safe.
export async function register({ db }, { name, email }) {
  if (!/^\S+@\S+\.\S+$/.test(email ?? '')) throw fail(400, 'that is not an email address');
  const { rows } = await db.query(
    'INSERT INTO users (name, email) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id, name, email', [name, email]);
  if (!rows[0]) throw fail(409, 'this email address already has an account');
  return rows[0];
}

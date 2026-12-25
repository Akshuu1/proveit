// A pretend payment company. It lives outside the shop, so a "fix" cannot fake its records.
export class Gateway {
  #modes = new Map(); #charges = new Map(); #calls = new Map();
  setMode(userId, mode) { this.#modes.set(userId, mode); }
  charges(userId) { return this.#charges.get(userId) ?? []; }
  calls(userId) { return this.#calls.get(userId) ?? 0; }
  forget(userId) { for (const m of [this.#modes, this.#charges, this.#calls]) m.delete(userId); }

  handler = (req, res) => {
    const { userId, amount } = req.body ?? {};
    if (req.params.path !== 'charge') return res.status(404).send(`no such path. Charges are created with POST /charge`);
    this.#calls.set(userId, this.calls(userId) + 1);
    const mode = this.#modes.get(userId);
    if (mode === 'silent') return void setTimeout(() => res.destroy(), 20_000).unref();
    if (mode === 'failing') return res.status(503).send('temporarily unavailable');
    this.#charges.set(userId, [...this.charges(userId), amount]);
    setTimeout(() => res.json({ paid: true }), 15);
  };
}

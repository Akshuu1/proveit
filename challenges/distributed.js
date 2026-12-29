import { c, level } from './define.js';

export default level(7, 'Async and distributed', [
  c('lost-update', 'Run n increments at the same time and return the final count. None may be lost.', [
    async (n) => { let count = 0; const inc = async () => { const x = count; await null; count = x + 1; }; await Promise.all(Array.from({ length: n }, inc)); return count; },
    async (n) => { let count = 0; const inc = async () => { await null; const x = count; await null; count = x + 1; }; await Promise.all(Array.from({ length: n }, inc)); return count; },
    async (n) => { let count = 0; const inc = async () => { await null; count += 1; }; await Promise.all(Array.from({ length: n }, inc)); return count; }],
    [[5], [1], [20]]),
  c('wait-all', 'Double every number with an async step and return the results in the same order.', [
    async (l) => { const out = []; l.forEach(async (x) => { await new Promise((r) => setTimeout(r, 1)); out.push(x * 2); }); return out; },
    async (l) => { const out = []; await Promise.all(l.map(async (x) => { await new Promise((r) => setTimeout(r, x % 3)); out.push(x * 2); })); return out; },
    async (l) => Promise.all(l.map(async (x) => x * 2))],
    [[[2, 3, 1]], [[]]]),
  c('event-order', 'Events carry a sequence number and may arrive late or twice. Return the values in sequence order, once each.', [
    (ev) => ev.map((e) => e.v), (ev) => [...ev].sort((a, b) => a.seq - b.seq).map((e) => e.v),
    (ev) => [...new Map(ev.map((e) => [e.seq, e.v]))].sort((a, b) => a[0] - b[0]).map((e) => e[1])],
    [[[{ seq: 2, v: 'b' }, { seq: 1, v: 'a' }, { seq: 2, v: 'b' }]], [[{ seq: 10, v: 'j' }, { seq: 9, v: 'i' }]]]),
  c('breaker', 'A circuit opens after 3 failures in a row, then skips the next 2 calls, then tries again. For each outcome return "ok", "fail" or "skip".', [
    (l) => l.map((x) => (x ? 'ok' : 'fail')),
    (l) => { let fails = 0, skip = 0; return l.map((x) => { if (skip) { skip--; return 'skip'; } if (x) return 'ok'; if (++fails >= 3) skip = 2; return 'fail'; }); },
    (l) => { let fails = 0, skip = 0; return l.map((x) => { if (skip) { skip--; return 'skip'; } if (x) { fails = 0; return 'ok'; } if (++fails >= 3) { skip = 2; fails = 0; } return 'fail'; }); }],
    [[[false, false, true, false, true]], [[false, false, false, true, true, false, true]]]),
  c('backoff', 'Waiting times before retries: 100 ms, doubling, never more than 1000, for n retries.', [
    (n) => Array(n).fill(100), (n) => Array.from({ length: n }, (_, i) => 100 * 2 ** i), (n) => Array.from({ length: n }, (_, i) => Math.min(1000, 100 * 2 ** i))],
    [[3], [6]]),
  c('queue-retry', 'Process jobs in order. A failed job goes to the back and is tried 3 times in total, then dropped. Jobs are [name, failuresBeforeSuccess]. Return names in the order they succeed.', [
    (jobs) => jobs.filter(([, f]) => f === 0).map(([n]) => n),
    (jobs) => [...jobs].sort((a, b) => a[1] - b[1]).map(([n]) => n),
    (jobs) => [...jobs].filter(([, f]) => f < 3).sort((a, b) => a[1] - b[1]).map(([n]) => n)],
    [[[['a', 1], ['b', 0], ['c', 5]]], [[['x', 2], ['y', 2]]]]),
  c('replica-merge', 'Merge two copies of a record map. For each key keep the value with the newest time t.', [
    (a, b) => ({ ...a, ...b }), (a, b) => ({ ...b, ...a }),
    (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) if (!out[k] || v.t > out[k].t) out[k] = v; return out; }],
    [[{ x: { t: 5, v: 1 } }, { x: { t: 3, v: 2 } }], [{ x: { t: 1, v: 1 } }, { x: { t: 3, v: 2 }, y: { t: 1, v: 0 } }]]),
  c('idempotent-apply', 'Apply payments to a balance. A payment id that was already applied is skipped.', [
    (l) => l.reduce((s, p) => s + p.amt, 0), (l) => l.filter((p, i) => p.id !== l[i - 1]?.id).reduce((s, p) => s + p.amt, 0),
    (l) => [...new Map(l.map((p) => [p.id, p.amt])).values()].reduce((s, x) => s + x, 0)],
    [[[{ id: 1, amt: 5 }, { id: 2, amt: 1 }, { id: 1, amt: 5 }]], [[{ id: 1, amt: 5 }, { id: 2, amt: 5 }]]]),
  c('timeout-fallback', 'Call a service that answers after "ms" milliseconds. If it takes more than 30 ms return "fallback", else "data".', [
    async (ms) => { await new Promise((r) => setTimeout(r, ms)); return 'data'; },
    async (ms) => (ms > 100 ? 'fallback' : 'data'),
    async (ms) => Promise.race([new Promise((r) => setTimeout(() => r('data'), ms)), new Promise((r) => setTimeout(() => r('fallback'), 30))])],
    [[80], [1], [500]]),
  c('single-flight', 'Keys are asked for at the same time. Call the slow loader once per different key and return how many calls were made.', [
    async (keys) => { let calls = 0; const cache = {}; await Promise.all(keys.map(async (k) => { if (!cache[k]) { await null; calls++; cache[k] = 1; } })); return calls; },
    async (keys) => 1,
    async (keys) => { let calls = 0; const cache = {}; await Promise.all(keys.map((k) => (cache[k] ??= (async () => { await null; calls++; })()))); return calls; }],
    [[['a', 'a', 'a']], [['a', 'b', 'a']]]),
  c('settle-all', 'Send all messages even if some fail. Negative numbers fail. Return how many were sent.', [
    async (l) => { const send = async (x) => { if (x < 0) throw new Error('x'); return x; }; try { return (await Promise.all(l.map(send))).length; } catch { return 0; } },
    async (l) => { const send = async (x) => { if (x < 0) throw new Error('x'); return x; }; let n = 0; try { for (const x of l) { await send(x); n++; } } catch {} return n; },
    async (l) => { const send = async (x) => { if (x < 0) throw new Error('x'); return x; }; return (await Promise.allSettled(l.map(send))).filter((r) => r.status === 'fulfilled').length; }],
    [[[1, -1, 2]], [[1, 2]]]),
  c('leader', 'Pick the leader: the alive node with the highest id, or null if none is alive.', [
    (nodes) => nodes.at(-1)?.id ?? null, (nodes) => (nodes.length ? Math.max(...nodes.map((n) => n.id)) : null),
    (nodes) => { const a = nodes.filter((n) => n.alive).map((n) => n.id); return a.length ? Math.max(...a) : null; }],
    [[[{ id: 3, alive: false }, { id: 1, alive: true }]], [[{ id: 1, alive: false }]]]),
]);

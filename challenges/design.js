import { c, level } from './define.js';

export default level(8, 'System design', [
  c('tenant-key', 'Make a cache key from tenant and id. Different pairs must never give the same key.', [
    (t, id) => `${id}`, (t, id) => `${t}${id}`, (t, id) => JSON.stringify([t, id])],
    [['a1', '2'], ['a', '12'], ['a:b', 'c'], ['a', 'b:c']]),
  c('api-version', 'Version 1 clients get { name }, version 2 and later get { first, last } and name too.', [
    (u, v) => ({ first: u.first, last: u.last }), (u, v) => (v === 1 ? { name: `${u.first} ${u.last}` } : { first: u.first, last: u.last }),
    (u, v) => (v < 2 ? { name: `${u.first} ${u.last}` } : { name: `${u.first} ${u.last}`, first: u.first, last: u.last })],
    [[{ first: 'a', last: 'b' }, 2], [{ first: 'a', last: 'b' }, 1], [{ first: 'a', last: 'b' }, 3]]),
  c('shard', 'Pick one of n shards (0 to n-1) for a numeric user id. Ids may be negative.', [
    (id, n) => id % n, (id, n) => Math.abs(id % n), (id, n) => ((id % n) + n) % n], [[-7, 4], [9, 4], [-8, 4]]),
  c('balance', 'Send each request to the healthy server with the fewest requests so far (first one on a tie). Return server names.', [
    (servers, n) => Array.from({ length: n }, (_, i) => servers[i % servers.length].name),
    (servers, n) => { const ok = servers.filter((s) => s.up); return Array.from({ length: n }, (_, i) => ok[i % ok.length].name); },
    (servers, n) => { const ok = servers.filter((s) => s.up).map((s) => ({ ...s })); return Array.from({ length: n }, () => { const s = ok.reduce((a, b) => (b.load < a.load ? b : a)); s.load++; return s.name; }); }],
    [[[{ name: 'a', up: true, load: 5 }, { name: 'b', up: true, load: 0 }, { name: 'c', up: false, load: 0 }], 4]]),
  c('feature-flag', 'A flag is on for a user if the flag is enabled and the user id modulo 100 is below the rollout percent.', [
    (f, id) => f.enabled, (f, id) => f.enabled && id % 100 <= f.percent, (f, id) => Boolean(f.enabled) && id % 100 < f.percent],
    [[{ enabled: true, percent: 0 }, 0], [{ enabled: true, percent: 50 }, 149], [{ enabled: false, percent: 100 }, 1], [{ enabled: true, percent: 10 }, 10]]),
  c('dependency-order', 'Order services so each starts after everything it needs. Return null if there is a cycle. Ties follow the input order.', [
    (d) => Object.keys(d), (d) => Object.keys(d).sort((a, b) => d[a].length - d[b].length),
    (d) => { const out = [], state = {}; let bad = false; const visit = (k) => { if (state[k] === 2) return; if (state[k] === 1) { bad = true; return; } state[k] = 1; d[k].forEach(visit); state[k] = 2; out.push(k); }; Object.keys(d).forEach(visit); return bad ? null : out; }],
    [[{ web: ['api'], api: ['db'], db: [] }], [{ a: ['b'], b: ['a'] }]]),
  c('rollout-read', 'During a migration a row may have the new field "fullName" or only the old "first" and "last". Read the name.', [
    (r) => r.fullName, (r) => `${r.first} ${r.last}`, (r) => r.fullName ?? `${r.first} ${r.last}`],
    [[{ first: 'a', last: 'b' }], [{ fullName: 'C D' }]]),
  c('permissions', 'A user may act if any of their roles grants "resource:action" or "resource:*".', [
    (roles, need) => roles.some((r) => r.grants.includes(need)), (roles, need) => roles.some((r) => r.grants.some((g) => g.startsWith(need.split(':')[0]))),
    (roles, need) => roles.some((r) => r.grants.includes(need) || r.grants.includes(`${need.split(':')[0]}:*`))],
    [[[{ grants: ['order:*'] }], 'order:read'], [[{ grants: ['order:read'] }], 'order:delete'], [[{ grants: ['orders:read'] }], 'order:read'], [[], 'a:b']]),
  c('health', 'Overall health: "down" if any critical part is down, "degraded" if any other part is down, else "up".', [
    (p) => (p.every((x) => x.up) ? 'up' : 'down'), (p) => (p.some((x) => x.critical) ? 'down' : p.every((x) => x.up) ? 'up' : 'degraded'),
    (p) => (p.some((x) => x.critical && !x.up) ? 'down' : p.every((x) => x.up) ? 'up' : 'degraded')],
    [[[{ critical: true, up: true }, { up: false }]], [[{ critical: true, up: true }]], [[{ critical: true, up: false }]]]),
  c('p95', 'The 95th percentile: sort the times and take the item at position ceil(0.95 × count), counting from 1. Empty gives 0.', [
    (l) => l.reduce((s, x) => s + x, 0) / l.length, (l) => [...l].sort()[Math.floor(l.length * 0.95)] ?? 0,
    (l) => (l.length ? [...l].sort((a, b) => a - b)[Math.ceil(l.length * 0.95) - 1] : 0)],
    [[[1, 2, 3, 100]], [[]], [Array.from({ length: 20 }, (_, i) => 20 - i)]]),
  c('autoscale', 'Servers needed for this many requests per second when one handles 100: at least 2, at most 10.', [
    (rps) => Math.floor(rps / 100), (rps) => Math.max(2, Math.ceil(rps / 100)), (rps) => Math.min(10, Math.max(2, Math.ceil(rps / 100)))],
    [[0], [250], [5000]]),
  c('audit-log', 'Append a change to an audit log without editing old entries. Return the new log; the old one stays as it was.', [
    (log, e) => { log.push(e); return log; }, (log, e) => { log.push({ ...e }); return [...log]; }, (log, e) => [...log, e]],
    [[[{ a: 1 }], { a: 2 }]]),
]);

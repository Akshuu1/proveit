import { c, level } from './define.js';

export default level(3, 'Data handling', [
  c('group-by', 'Group orders by user: { user: [ids in order] }.', [
    (l) => Object.fromEntries(l.map((o) => [o.user, [o.id]])), (l) => l.reduce((m, o) => ({ ...m, [o.user]: [o.id, ...(m[o.user] ?? [])] }), {}),
    (l) => l.reduce((m, o) => ({ ...m, [o.user]: [...(m[o.user] ?? []), o.id] }), {})],
    [[[{ user: 'a', id: 1 }, { user: 'a', id: 2 }, { user: 'b', id: 3 }]]]),
  c('left-join', 'Attach the seller name to every product. A product with no known seller stays, with seller null.', [
    (products, sellers) => products.filter((p) => sellers.some((s) => s.id === p.sellerId)).map((p) => ({ name: p.name, seller: sellers.find((s) => s.id === p.sellerId).name })),
    (products, sellers) => products.map((p) => ({ name: p.name, seller: sellers.find((s) => s.id === p.sellerId)?.name })),
    (products, sellers) => products.map((p) => ({ name: p.name, seller: sellers.find((s) => s.id === p.sellerId)?.name ?? null }))],
    [[[{ name: 'x', sellerId: 9 }], [{ id: 1, name: 's' }]], [[{ name: 'y', sellerId: 1 }], [{ id: 1, name: 's' }]]]),
  c('keyset-page', 'Return up to size ids that come after the id "after". ids are unsorted; results are ascending.', [
    (ids, after, size) => ids.filter((i) => i > after).slice(0, size), (ids, after, size) => ids.sort().filter((i) => i > after).slice(0, size),
    (ids, after, size) => ids.filter((i) => i > after).sort((a, b) => a - b).slice(0, size)],
    [[[30, 4, 100, 12], 3, 2], [[9, 10, 11, 8], 0, 3]]),
  c('rollback', 'Apply all transfers to the balances, or none of them if any would make a balance negative. Do not change the input.', [
    (bal, moves) => { for (const m of moves) { if (bal[m.from] < m.amt) break; bal[m.from] -= m.amt; bal[m.to] += m.amt; } return bal; },
    (bal, moves) => { const b = { ...bal }; for (const m of moves) { if (b[m.from] < m.amt) return b; b[m.from] -= m.amt; b[m.to] += m.amt; } return b; },
    (bal, moves) => { const b = { ...bal }; for (const m of moves) { if (b[m.from] < m.amt) return { ...bal }; b[m.from] -= m.amt; b[m.to] += m.amt; } return b; }],
    [[{ a: 10, b: 0 }, [{ from: 'a', to: 'b', amt: 5 }, { from: 'a', to: 'b', amt: 50 }]], [{ a: 10, b: 0 }, [{ from: 'a', to: 'b', amt: 10 }]]]),
  c('migrate-names', 'Migrate { name: "First Middle Last" } to { first, last }. first is the first word, last is all the rest (may be empty).', [
    (u) => ({ first: u.name.split(' ')[0], last: u.name.split(' ')[1] }), (u) => ({ first: u.name.split(' ')[0], last: u.name.split(' ').at(-1) }),
    (u) => { const [first = '', ...rest] = u.name.trim().split(/\s+/); return { first, last: rest.join(' ') }; }],
    [[{ name: 'A B C' }], [{ name: 'Madonna' }], [{ name: 'A B' }]]),
  c('dedupe-latest', 'Keep one row per id: the one with the highest version. Order by id.', [
    (rows) => [...new Map(rows.map((r) => [r.id, r])).values()], (rows) => [...new Map(rows.map((r) => [r.id, r])).values()].sort((a, b) => a.id - b.id),
    (rows) => [...rows.reduce((m, r) => (!m.has(r.id) || m.get(r.id).v < r.v ? m.set(r.id, r) : m), new Map()).values()].sort((a, b) => a.id - b.id)],
    [[[{ id: 2, v: 3 }, { id: 2, v: 1 }, { id: 1, v: 1 }]]]),
  c('sum-by-month', 'Total amount per month, keys like "2026-03". Refunds have type "refund" and are subtracted.', [
    (rows) => rows.reduce((m, r) => ({ ...m, [r.date.slice(5, 7)]: (m[r.date.slice(5, 7)] ?? 0) + r.amt }), {}),
    (rows) => rows.reduce((m, r) => ({ ...m, [r.date.slice(0, 7)]: (m[r.date.slice(0, 7)] ?? 0) + r.amt }), {}),
    (rows) => rows.reduce((m, r) => ({ ...m, [r.date.slice(0, 7)]: (m[r.date.slice(0, 7)] ?? 0) + (r.type === 'refund' ? -r.amt : r.amt) }), {})],
    [[[{ date: '2025-03-01', amt: 5 }, { date: '2026-03-02', amt: 7 }]], [[{ date: '2026-01-01', amt: 9 }, { date: '2026-01-09', amt: 4, type: 'refund' }]]]),
  c('top-n', 'Names of the n highest scores. Ties are ordered by name. Do not change the input.', [
    (l, n) => l.sort((a, b) => a.score - b.score).slice(0, n).map((x) => x.name), (l, n) => [...l].sort((a, b) => b.score - a.score).slice(0, n).map((x) => x.name),
    (l, n) => [...l].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, n).map((x) => x.name)],
    [[[{ name: 'z', score: 5 }, { name: 'a', score: 5 }, { name: 'm', score: 1 }], 2]]),
  c('flatten-tree', 'List every name in a tree of { name, children? }, parents before their children.', [
    (t) => [t.name, ...(t.children ?? []).map((k) => k.name)], (t) => { const out = [], q = [t]; while (q.length) { const x = q.shift(); out.push(x.name); q.push(...(x.children ?? [])); } return out; },
    (t) => { const walk = (x) => [x.name, ...(x.children ?? []).flatMap(walk)]; return walk(t); }],
    [[{ name: 'a', children: [{ name: 'b', children: [{ name: 'c' }] }, { name: 'd' }] }]]),
  c('average-rating', 'Average rating to one decimal place. Missing ratings (null) are ignored. No ratings gives 0.', [
    (l) => l.reduce((s, x) => s + x, 0) / l.length, (l) => Math.round((l.reduce((s, x) => s + x, 0) / l.length) * 10) / 10 || 0,
    (l) => { const r = l.filter((x) => x !== null); return r.length ? Math.round((r.reduce((s, x) => s + x, 0) / r.length) * 10) / 10 : 0; }],
    [[[5, null, 4]], [[]], [[5, 4, 4]]]),
  c('diff-stock', 'Which ids were added and which removed between two lists? Return { added, removed }.', [
    (a, b) => ({ added: b.filter((x) => !a.includes(x)), removed: b.filter((x) => a.includes(x)) }),
    (a, b) => ({ added: b.slice(a.length), removed: a.slice(b.length) }),
    (a, b) => ({ added: b.filter((x) => !a.includes(x)), removed: a.filter((x) => !b.includes(x)) })],
    [[[1, 2], [2, 3]], [[1], [1, 2]]]),
  c('csv-line', 'Split one CSV line into fields. A field in double quotes may contain commas; the quotes are not part of it.', [
    (s) => s.split(','), (s) => s.split(',').map((f) => f.replace(/"/g, '')),
    (s) => { const out = ['']; let q = false; for (const ch of s) { if (ch === '"') q = !q; else if (ch === ',' && !q) out.push(''); else out[out.length - 1] += ch; } return out; }],
    [['a,"b,c",d'], ['x,,y']]),
]);

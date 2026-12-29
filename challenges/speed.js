import { c, level } from './define.js';

// Slow versions are caught by counting the work: the list of calls must be as short as the spec says.
export default level(5, 'Performance', [
  c('batch-load', 'Plan the database calls for these product ids: one call per group of at most 100 different ids. Return the groups.', [
    (ids) => ids.map((i) => [i]), (ids) => (ids.length ? [[...new Set(ids)]] : []),
    (ids) => { const u = [...new Set(ids)]; return Array.from({ length: Math.ceil(u.length / 100) }, (_, i) => u.slice(i * 100, i * 100 + 100)); }],
    [[[1, 2, 1, 3]], [Array.from({ length: 150 }, (_, i) => i)], [[]]]),
  c('memo-calls', 'For a list of keys, return the keys for which the slow function must really run (a cache remembers the rest).', [
    (keys) => keys, (keys) => keys.filter((k, i) => k !== keys[i - 1]), (keys) => [...new Set(keys)]],
    [[['a', 'b', 'a']], [['a', 'a', 'a']]]),
  c('lru-cache', 'A cache holds "size" keys and drops the least recently used one. After these uses, which keys remain, oldest first?', [
    (size, uses) => [...new Set(uses)].slice(-size),
    (size, uses) => uses.reduce((c, k) => (c.includes(k) ? c : [...c, k].slice(-size)), []),
    (size, uses) => uses.reduce((c, k) => [...c.filter((x) => x !== k), k].slice(-size), [])],
    [[2, ['a', 'b', 'a', 'c']], [2, ['a', 'b', 'c']]]),
  c('two-sum', 'Indexes of the first pair that adds up to the target (smallest second index), or null. Must handle 200,000 numbers quickly.', [
    (l, t) => { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i] + l[j] === t) return [i, j]; return null; },
    (l, t) => { for (let j = 1; j < Math.min(l.length, 2000); j++) for (let i = 0; i < j; i++) if (l[i] + l[j] === t) return [i, j]; return null; },
    (l, t) => { const seen = new Map(); for (let j = 0; j < l.length; j++) { if (seen.has(t - l[j])) return [seen.get(t - l[j]), j]; if (!seen.has(l[j])) seen.set(l[j], j); } return null; }],
    [[[2, 7, 11], 9], [Array.from({ length: 200000 }, (_, i) => i), 399997], [[1, 2], 9]]),
  c('unique-fast', 'Remove repeated numbers, keeping first appearances. Must handle 200,000 numbers quickly.', [
    (l) => l.filter((x, i) => l.indexOf(x) === i), (l) => l.filter((x, i) => x !== l[i - 1]), (l) => [...new Set(l)]],
    [[[1, 2, 1]], [Array.from({ length: 200000 }, (_, i) => i)]]),
  c('fib', 'The n-th Fibonacci number (0, 1, 1, 2, ...) for n up to 70.', [
    (n) => { const f = (k) => (k < 2 ? k : f(k - 1) + f(k - 2)); return f(n); }, (n) => Math.round(((1 + Math.sqrt(5)) / 2) ** n / Math.sqrt(5)) % 2 ** 31,
    (n) => { let a = 0, b = 1; while (n-- > 0) [a, b] = [b, a + b]; return a; }],
    [[10], [70], [0]]),
  c('range-sum', 'Answer many [from, to] sum questions (both ends included). Must stay quick for long lists and many questions.', [
    (l, qs) => qs.map(([a, b]) => l.slice(a, b + 1).reduce((s, x) => s + x, 0)),
    (l, qs) => { const p = [0]; for (const x of l) p.push(p.at(-1) + x); return qs.map(([a, b]) => p[b] - p[a]); },
    (l, qs) => { const p = [0]; for (const x of l) p.push(p.at(-1) + x); return qs.map(([a, b]) => p[b + 1] - p[a]); }],
    [[[1, 2, 3], [[0, 1], [2, 2]]], [Array.from({ length: 30000 }, () => 1), Array.from({ length: 30000 }, () => [0, 29999])]]),
  c('debounce-times', 'A search box waits "wait" ms of silence before sending. Given typing times in order, return the times it sends.', [
    (times, wait) => times.map((t) => t + wait), (times, wait) => times.filter((t, i) => i === 0 || t - times[i - 1] >= wait).map((t) => t + wait),
    (times, wait) => times.filter((t, i) => i === times.length - 1 || times[i + 1] - t >= wait).map((t) => t + wait)],
    [[[0, 50, 100, 500], 200], [[0, 300], 200]]),
  c('throttle-times', 'Let an event through only if at least "gap" ms passed since the last one let through. Return the times let through.', [
    (times, gap) => times, (times, gap) => times.filter((t, i) => i === 0 || t - times[i - 1] >= gap),
    (times, gap) => times.reduce((out, t) => (!out.length || t - out.at(-1) >= gap ? [...out, t] : out), [])],
    [[[0, 60, 120, 180], 100], [[0, 500], 100]]),
  c('merge-sorted', 'Merge two ascending lists into one ascending list, keeping repeats.', [
    (a, b) => [...a, ...b].sort(), (a, b) => [...new Set([...a, ...b])].sort((x, y) => x - y), (a, b) => [...a, ...b].sort((x, y) => x - y)],
    [[[1, 10], [2, 9]], [[1, 1], [1]]]),
  c('binary-search', 'Index of x in an ascending list, or -1.', [
    (l, x) => { let a = 0, b = l.length - 1; while (a < b) { const m = (a + b) >> 1; if (l[m] === x) return m; if (l[m] < x) a = m + 1; else b = m - 1; } return -1; },
    (l, x) => { let a = 0, b = l.length - 1; while (a < b) { const m = (a + b) >> 1; if (l[m] === x) return m; if (l[m] < x) a = m + 1; else b = m - 1; } return l.length === 1 && l[0] === x ? 0 : -1; },
    (l, x) => l.indexOf(x)],
    [[[5], 5], [[1, 3, 5, 7], 7], [[1, 3], 2]]),
  c('stream-max', 'Largest total of any k numbers in a row. Must handle 100,000 numbers with a large k quickly.', [
    (l, k) => Math.max(...l.slice(0, l.length - k + 1).map((_, i) => l.slice(i, i + k).reduce((s, x) => s + x, 0))),
    (l, k) => { let s = l.slice(0, k).reduce((a, x) => a + x, 0), best = s; for (let i = k; i < l.length; i++) { s += l[i] - l[i - k]; best = s; } return best; },
    (l, k) => { let s = l.slice(0, k).reduce((a, x) => a + x, 0), best = s; for (let i = k; i < l.length; i++) { s += l[i] - l[i - k]; best = Math.max(best, s); } return best; }],
    [[[5, 9, 1, 1], 2], [Array.from({ length: 100000 }, (_, i) => i % 7), 50000]]),
]);

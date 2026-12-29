import { c, level } from './define.js';

export default level(4, 'Errors and edge cases', [
  c('safe-json', 'Parse JSON text. Return the fallback when the text is not valid JSON.', [
    (t, fb) => JSON.parse(t), (t, fb) => (t ? JSON.parse(t) : fb), (t, fb) => { try { return JSON.parse(t); } catch { return fb; } }],
    [['{oops', 1], ['', 2], ['0', 9]]),
  c('default-zero', 'Page size: use the given number, or 20 when it is missing (null or undefined). 0 is a real choice.', [
    (n) => n || 20, (n) => (n === undefined ? 20 : n), (n) => n ?? 20], [[0], [null], [undefined], [5]]),
  c('deep-get', 'Read a path like "a.b.c" from an object. Return null if any step is missing.', [
    (o, p) => p.split('.').reduce((x, k) => x[k], o), (o, p) => p.split('.').reduce((x, k) => x?.[k], o) || null,
    (o, p) => p.split('.').reduce((x, k) => x?.[k], o) ?? null],
    [[{}, 'a.b'], [{ a: { b: 0 } }, 'a.b']]),
  c('response-shape', 'Every answer is { ok, data, error }. ok is true only without an error; data is null when there is an error.', [
    (data, error) => (error ? { error } : { ok: true, data }), (data, error) => ({ ok: !error, data, error }),
    (data, error) => ({ ok: !error, data: error ? null : data ?? null, error: error ?? null })],
    [[5, 'bad'], [5, undefined], [undefined, undefined]]),
  c('clamp', 'Keep a number between min and max.', [
    (n, min, max) => Math.min(n, max), (n, min, max) => Math.max(n, max), (n, min, max) => Math.min(Math.max(n, min), max)],
    [[-5, 0, 10], [50, 0, 10], [5, 0, 10]]),
  c('retry-count', 'Given outcomes of attempts (true or false), return how many attempts are made: stop at the first success, at most 3.', [
    (l) => l.length, (l) => Math.min(l.length, 3), (l) => { const i = l.slice(0, 3).indexOf(true); return i < 0 ? Math.min(l.length, 3) : i + 1; }],
    [[[false, true, false]], [[false, false, false, false, true]], [[true]]]),
  c('parse-amount', 'Turn rupees typed by a person, like "1,234.50", into paise. Text that is not a number gives null.', [
    (t) => parseFloat(t) * 100, (t) => Math.round(parseFloat(t.replace(/,/g, '')) * 100),
    (t) => { const s = t.replace(/,/g, '').trim(); return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : null; }],
    [['1,234.50'], ['abc'], ['12abc'], ['19.99']]),
  c('slugify', 'Make a web address part: lower case, words joined by single dashes, only letters and digits.', [
    (t) => t.toLowerCase().replace(' ', '-'), (t) => t.toLowerCase().replace(/ /g, '-'),
    (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')],
    [['My  new Mug!'], [' a b '], ['x & y']]),
  c('initials', 'Upper-case initials of a name, at most two letters: first word and last word.', [
    (n) => n.split(' ').map((w) => w[0]).join(''), (n) => n.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
    (n) => { const w = n.trim().split(/\s+/); return (w[0][0] + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase(); }],
    [['asha rani verma'], [' bo '], ['ab cd']]),
  c('duration', 'Show seconds as m:ss, for example 65 gives "1:05".', [
    (s) => `${s / 60}:${s % 60}`, (s) => `${Math.floor(s / 60)}:${s % 60}`, (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`],
    [[65], [600], [5]]),
  c('truncate', 'Shorten text to at most n characters. A shortened text ends with … which counts as one of the n.', [
    (t, n) => t.slice(0, n) + '…', (t, n) => (t.length > n ? t.slice(0, n) + '…' : t), (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t)],
    [['hi', 5], ['abcdef', 4], ['abcd', 4]]),
  c('percent', 'Percentage of done out of total, a whole number from 0 to 100. A total of 0 gives 0.', [
    (d, t) => (d / t) * 100, (d, t) => Math.round((d / t) * 100) || 0, (d, t) => (t ? Math.min(100, Math.max(0, Math.round((d / t) * 100))) : 0)],
    [[1, 3], [0, 0], [5, 0], [7, 5]]),
]);

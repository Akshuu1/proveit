import { c, level } from './define.js';

export default level(6, 'Security', [
  c('escape-html', 'Make text safe to put inside HTML: escape & < > " and \'.', [
    (s) => s, (s) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    (s) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])],
    [['<b>'], ['" onerror="x'], ["a & 'b'"]]),
  c('safe-link', 'Is this link safe to click? Only http and https are allowed.', [
    (u) => !u.startsWith('javascript:'), (u) => !u.toLowerCase().trim().startsWith('javascript:'), (u) => /^https?:\/\//i.test(u.trim())],
    [['JavaScript:alert(1)'], ['data:text/html,x'], ['https://a.in'], ['vbscript:x']]),
  c('path-traversal', 'Is this a plain file name, safe to open inside the uploads folder? No folders and no "..".', [
    (n) => !n.startsWith('..'), (n) => !n.includes('../'), (n) => /^[\w.-]+$/.test(n) && !n.includes('..')],
    [['a/../../etc'], ['..'], ['/etc/passwd'], ['photo.png'], ['..\\x']]),
  c('own-records', 'Return only this user\'s records. Admins see everything.', [
    (user, rows) => rows, (user, rows) => rows.filter((r) => r.owner === user.id || user.role),
    (user, rows) => (user.role === 'admin' ? rows : rows.filter((r) => r.owner === user.id))],
    [[{ id: 1, role: 'user' }, [{ owner: 2 }, { owner: 1 }]], [{ id: 9, role: 'admin' }, [{ owner: 1 }]]]),
  c('token-valid', 'A token is valid only if it is signed, not expired (exp is after now) and issued for this app ("shop").', [
    (t, now) => Boolean(t.signed), (t, now) => t.signed && t.exp > now, (t, now) => t.signed === true && t.exp > now && t.aud === 'shop'],
    [[{ signed: true, exp: 5, aud: 'shop' }, 10], [{ signed: true, exp: 50, aud: 'other' }, 10], [{ signed: false, exp: 50, aud: 'shop' }, 10], [{ signed: true, exp: 50, aud: 'shop' }, 10]]),
  c('same-error', 'Message after a failed login. It must not reveal whether the account exists.', [
    (exists, ok) => (ok ? 'welcome' : exists ? 'wrong password' : 'no such account'), (exists, ok) => (ok ? 'welcome' : exists ? 'wrong password' : 'wrong email or password'),
    (exists, ok) => (ok ? 'welcome' : 'wrong email or password')],
    [[false, false], [true, false], [true, true]]),
  c('rate-limit', 'Allow at most 3 tries per user in any 60 seconds. Given [user, second] tries in order, return true or false for each.', [
    (l) => l.map(() => true), (l) => { const n = {}; return l.map(([u]) => (n[u] = (n[u] ?? 0) + 1) <= 3); },
    (l) => { const seen = {}; return l.map(([u, t]) => { seen[u] = (seen[u] ?? []).filter((x) => t - x < 60); if (seen[u].length >= 3) return false; seen[u].push(t); return true; }); }],
    [[[['a', 0], ['a', 1], ['a', 2], ['a', 3], ['b', 3], ['a', 100]]]]),
  c('mask-card', 'Hide a card number: show only the last 4 digits, others as *. Spaces are removed.', [
    (n) => n, (n) => n.replace(/\d(?=\d{4})/g, '*'), (n) => n.replace(/\s/g, '').replace(/.(?=.{4})/g, '*')],
    [['4111 1111 1111 1234'], ['4111111111111111']]),
  c('strip-secrets', 'Before logging an object, replace the values of password, token and apiKey with "[hidden]", at any depth. Do not change the input.', [
    (o) => o, (o) => ({ ...o, ...('password' in o && { password: '[hidden]' }), ...('token' in o && { token: '[hidden]' }) }),
    (o) => { const walk = (x) => (Array.isArray(x) ? x.map(walk) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, ['password', 'token', 'apiKey'].includes(k) ? '[hidden]' : walk(v)])) : x); return walk(o); }],
    [[{ password: 'p', user: { apiKey: 'k' } }], [{ list: [{ token: 't' }] }]]),
  c('merge-options', 'Merge user options into defaults. Keys "__proto__", "constructor" and "prototype" are ignored.', [
    (d, u) => Object.assign({}, d, u), (d, u) => Object.fromEntries(Object.entries({ ...d, ...u }).filter(([k]) => k !== '__proto__')),
    (d, u) => Object.fromEntries(Object.entries({ ...d, ...u }).filter(([k]) => !['__proto__', 'constructor', 'prototype'].includes(k)))],
    [[{ a: 1 }, { constructor: 'x' }], [{ a: 1 }, { prototype: 1, a: 2 }]]),
  c('redirect', 'After login, go to "next" only if it is a path on this site (starts with a single /). Otherwise go to "/".', [
    (next) => next || '/', (next) => (next?.startsWith('/') ? next : '/'), (next) => (/^\/(?![\/\\])/.test(next ?? '') ? next : '/')],
    [['//evil.com'], ['https://evil.com'], ['/\\evil.com'], ['/cart'], [null]]),
  c('csrf-check', 'Accept a POST only if the Origin is exactly https://shop.in.', [
    (o) => Boolean(o), (o) => o?.includes('shop.in') ?? false, (o) => o === 'https://shop.in'],
    [['https://shop.in.evil.com'], ['https://evilshop.in'], ['https://shop.in'], [null]]),
]);

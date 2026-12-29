import { c, level } from './define.js';

export default level(2, 'App logic', [
  c('leap-year', 'Is this a leap year in the Gregorian calendar?', [
    (y) => y % 4 === 0, (y) => y % 4 === 0 && y % 100 !== 0, (y) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)],
    [[1900], [2000], [2024], [2023]]),
  c('days-between', 'Whole days from one date to another. Dates look like 2026-03-01.', [
    (a, b) => new Date(b).getDate() - new Date(a).getDate(), (a, b) => (new Date(b).getMonth() - new Date(a).getMonth()) * 30 + new Date(b).getDate() - new Date(a).getDate(),
    (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000)],
    [['2026-01-30', '2026-02-02'], ['2024-02-28', '2024-03-01'], ['2025-12-31', '2026-01-01']]),
  c('reset-link', 'A reset link works only if unused and less than 15 minutes old. Times are in milliseconds.', [
    (link, now) => now - link.made < 15 * 60000, (link, now) => !link.used && now - link.made <= 15 * 60 * 1000 * 60,
    (link, now) => !link.used && now - link.made < 15 * 60000],
    [[{ made: 0, used: true }, 1000], [{ made: 0, used: false }, 1000000], [{ made: 0, used: false }, 899999]]),
  c('stock-label', 'Return "Sold out" at 0, "Last few" from 1 to 5, otherwise "In stock". Negative stock counts as sold out.', [
    (n) => (n < 5 ? 'Last few' : 'In stock'), (n) => (n === 0 ? 'Sold out' : n <= 5 ? 'Last few' : 'In stock'),
    (n) => (n <= 0 ? 'Sold out' : n <= 5 ? 'Last few' : 'In stock')],
    [[0], [5], [6], [-1]]),
  c('file-type', 'Accept a file only if its name ends in .png or .jpg (any case) and it is at most 2,000,000 bytes.', [
    (name, size) => name.includes('.png') || name.includes('.jpg'), (name, size) => (name.endsWith('.png') || name.endsWith('.jpg')) && size <= 2000000,
    (name, size) => /\.(png|jpg)$/i.test(name) && size <= 2000000],
    [['x.png.exe', 10], ['A.PNG', 10], ['a.jpg', 2000001], ['a.jpg', 2000000]]),
  c('status-code', 'HTTP status for a lookup: 401 if not signed in, 404 if the item is missing, 403 if it belongs to someone else, else 200.', [
    (user, item) => (item ? 200 : 500), (user, item) => (!user ? 401 : !item ? 404 : 200),
    (user, item) => (!user ? 401 : !item ? 404 : item.owner !== user ? 403 : 200)],
    [['a', null], [null, { owner: 'a' }], ['a', { owner: 'b' }], ['a', { owner: 'a' }]]),
  c('money-split', 'Split an amount in paise between n people. Shares differ by at most 1 and add up to the amount. Bigger shares come first.', [
    (amount, n) => Array(n).fill(Math.floor(amount / n)), (amount, n) => Array(n).fill(Math.round(amount / n)),
    (amount, n) => Array.from({ length: n }, (_, i) => Math.floor(amount / n) + (i < amount % n ? 1 : 0))],
    [[100, 3], [101, 2], [200, 3], [90, 3]]),
  c('unread-count', 'Count unread notifications. Deleted ones never count.', [
    (l) => l.length, (l) => l.filter((n) => !n.read).length, (l) => l.filter((n) => !n.read && !n.deleted).length],
    [[[{ read: false, deleted: true }, { read: true }]], [[{ read: false }, { read: false }]]]),
  c('profile-update', 'Apply a profile change. Only name and city may change. Do not edit the original object.', [
    (user, patch) => Object.assign(user, patch), (user, patch) => ({ ...user, ...patch }),
    (user, patch) => ({ ...user, ...('name' in patch && { name: patch.name }), ...('city' in patch && { city: patch.city }) })],
    [[{ name: 'a', city: 'x', role: 'user' }, { role: 'admin' }], [{ name: 'a', city: 'x' }, { city: 'y' }]]),
  c('age-check', 'Age in full years on the day "today". Both dates look like 2026-03-01.', [
    (born, today) => Number(today.slice(0, 4)) - Number(born.slice(0, 4)),
    (born, today) => Math.floor((new Date(today) - new Date(born)) / (365 * 86400000)),
    (born, today) => Number(today.slice(0, 4)) - Number(born.slice(0, 4)) - (today.slice(5) < born.slice(5) ? 1 : 0)],
    [['2000-05-10', '2026-05-09'], ['2000-05-10', '2026-05-10'], ['1960-06-01', '2026-05-25']]),
  c('coupon-once', 'Apply each coupon code at most once, ignoring capitals. Return the codes that are applied, in upper case, in order.', [
    (codes) => codes.map((x) => x.toUpperCase()), (codes) => [...new Set(codes)].map((x) => x.toUpperCase()),
    (codes) => [...new Set(codes.map((x) => x.toUpperCase()))]],
    [[['save', 'SAVE']], [['a', 'a', 'b']]]),
  c('order-state', 'An order moves placed -> paid -> shipped -> delivered. It may be cancelled only before it is shipped. Is this move allowed?', [
    (from, to) => from !== to, (from, to) => to === 'cancelled' || ['placed', 'paid', 'shipped', 'delivered'].indexOf(to) > ['placed', 'paid', 'shipped', 'delivered'].indexOf(from),
    (from, to) => (to === 'cancelled' ? from === 'placed' || from === 'paid' : ({ placed: 'paid', paid: 'shipped', shipped: 'delivered' })[from] === to)],
    [['placed', 'shipped'], ['shipped', 'cancelled'], ['paid', 'cancelled'], ['paid', 'shipped'], ['delivered', 'paid']]),
]);

import { c, level } from './define.js';

export default level(1, 'Basics', [
  c('add-numbers', 'Add two numbers that may arrive as text from a form. Returns a number.', [
    (a, b) => a + b, (a, b) => (typeof a === 'string' ? parseInt(a) : a) + b, (a, b) => Number(a) + Number(b)],
    [['2', 3], [2, '3'], ['1.5', '2.25']]),
  c('login-empty', 'Allow login only when name and password both contain something other than spaces.', [
    (n, p) => Boolean(n || p), (n, p) => Boolean(n && p), (n, p) => Boolean(n?.trim() && p?.trim())],
    [['asha', ''], ['', ''], ['  ', 'x'], ['a', 'b']]),
  c('password-length', 'A password needs at least 8 characters and at least one digit.', [
    (p) => p.length > 8, (p) => p.length >= 8, (p) => p.length >= 8 && /\d/.test(p)],
    [['abcdefg1'], ['abcdefgh'], ['a1'], ['long-enough-9']]),
  c('email-check', 'Is this an email address: text, one @, text, a dot, text, and no spaces anywhere.', [
    (e) => e.includes('@'), (e) => e.includes('@') && e.includes('.'), (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)],
    [['a.b@mail'], ['a@b.co'], ['a b@c.in'], ['a@@b.in'], ['@b.in']]),
  c('search-case', 'Return the names that contain the search text, ignoring capital letters.', [
    (names, q) => names.filter((n) => n.includes(q)), (names, q) => names.filter((n) => n.toLowerCase().includes(q)),
    (names, q) => names.filter((n) => n.toLowerCase().includes(q.toLowerCase()))],
    [[['Mug', 'Glass mug', 'Lamp'], 'mug'], [['Mug', 'Lamp'], 'LAMP']]),
  c('sort-numbers', 'Sort the numbers from small to large without changing the list that was passed in.', [
    (l) => l.sort(), (l) => l.sort((a, b) => a - b), (l) => [...l].sort((a, b) => a - b)],
    [[[10, 9, 1]], [[3, 20, 100]], [[2, 1]]]),
  c('cart-merge', 'Add an item to a cart. The same id must raise its qty instead of appearing twice.', [
    (cart, item) => [...cart, item],
    (cart, item) => cart.map((i) => (i.id === item.id ? item : i)).concat(cart.some((i) => i.id === item.id) ? [] : [item]),
    (cart, item) => (cart.some((i) => i.id === item.id) ? cart.map((i) => (i.id === item.id ? { ...i, qty: i.qty + item.qty } : i)) : [...cart, item])],
    [[[{ id: 1, qty: 2 }], { id: 1, qty: 3 }], [[], { id: 2, qty: 1 }], [[{ id: 1, qty: 1 }], { id: 2, qty: 1 }]]),
  c('cart-total', 'Total of a cart in paise: price times qty for every item, then 18% tax, rounded to a whole paisa.', [
    (items) => items.reduce((s, i) => s + i.price, 0), (items) => items.reduce((s, i) => s + i.price * i.qty, 0),
    (items) => Math.round(items.reduce((s, i) => s + i.price * i.qty, 0) * 1.18)],
    [[[{ price: 100, qty: 3 }]], [[{ price: 999, qty: 1 }, { price: 5, qty: 7 }]], [[]]]),
  c('pagination', 'Return one page of the list. Pages are numbered from 1.', [
    (l, page, size) => l.slice(page * size, (page + 1) * size), (l, page, size) => l.slice((page - 1) * size, page * size - 1),
    (l, page, size) => l.slice((page - 1) * size, page * size)],
    [[[1, 2, 3, 4, 5], 1, 2], [[1, 2, 3, 4, 5], 3, 2]]),
  c('max-value', 'Largest number in the list, or null for an empty list.', [
    (l) => l.reduce((m, x) => (x > m ? x : m), 0), (l) => Math.max(...l), (l) => (l.length ? Math.max(...l) : null)],
    [[[-5, -2, -9]], [[]], [[4, 1]]]),
  c('count-words', 'Count the words in a text. Words are separated by any amount of space or new lines.', [
    (t) => t.split(' ').length, (t) => t.trim().split(' ').length, (t) => t.split(/\s+/).filter(Boolean).length],
    [['two  words'], ['a\nb c'], [''], ['  hi  ']]),
  c('even-split', 'Split the list into groups of the given size. The last group may be smaller.', [
    (l, n) => Array.from({ length: Math.floor(l.length / n) }, (_, i) => l.slice(i * n, i * n + n)),
    (l, n) => Array.from({ length: Math.floor(l.length / n) + 1 }, (_, i) => l.slice(i * n, i * n + n)),
    (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n))],
    [[[1, 2, 3, 4, 5], 2], [[1, 2, 3, 4], 2], [[], 3]]),
]);

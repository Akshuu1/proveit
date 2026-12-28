// Rebuilds the exact file on screen: the shop's source, with the planted bug in it, and the agent's edit on top.
import { bugs } from '../../bugs/index.js';
const raw = import.meta.glob('../../shop/src/*.js', { query: '?raw', import: 'default', eager: true });
const files = Object.fromEntries(Object.entries(raw).map(([p, text]) => [p.split('/').at(-1), text]));

export const bugFiles = (ids) => [...new Set(ids.map((id) => bugs.find((b) => b.id === id)).filter(Boolean).map((b) => b.file))];

// The broken file as rows, with the lines the bug changed marked.
export function broken(file, ids) {
  let text = files[file]; const marks = [];
  for (const b of bugs.filter((x) => ids.includes(x.id) && x.file === file)) {
    const from = text.indexOf(b.good); if (from < 0) continue;
    text = text.slice(0, from) + b.bad + text.slice(from + b.good.length);
    const first = text.slice(0, from).split('\n').length - 1, count = b.bad.replace(/\n$/, '').split('\n').length;
    marks.push(b.bad ? [first, first + count - 1] : [first - 1, first - 1]); // removed code: point at the line above the gap
  }
  return text.split('\n').map((code, i) => ({ code, n: i + 1, kind: marks.some(([a, z]) => i >= a && i <= z) ? 'hit' : '' }));
}

// The agent's edit inside the whole file. A diff has no line numbers, so its lines are looked up in the broken file.
export function edited(file, ids, lines) {
  const rows = broken(file, ids), old = lines.filter(([s]) => s !== '+').map(([, code]) => code);
  let best = null;
  rows.forEach((r, start) => {
    if (r.code !== old[0]) return;
    const spots = [start];
    for (const code of old.slice(1)) {
      const i = rows.findIndex((x, j) => j > spots.at(-1) && x.code === code);
      if (i < 0) return;
      spots.push(i);
    }
    if (!best || spots.at(-1) - start < best.at(-1) - best[0]) best = spots;
  });
  const kinds = { '+': 'add', '-': 'del', ' ': '' };
  if (!best) return lines.map(([s, code]) => ({ code, n: '', kind: kinds[s] }));
  const out = []; let at = 0, k = 0;
  for (const [s, code] of lines) {
    if (s === '+') { out.push({ code, kind: 'add' }); continue; }
    while (at < best[k]) out.push({ code: rows[at++].code, kind: '' });
    out.push({ code, kind: kinds[s], gone: rows[at].n }); at++; k++;
  }
  while (at < rows.length) out.push({ code: rows[at++].code, kind: '' });
  let n = 0; // removed lines keep their old number, everything else is numbered as in the new file
  return out.map((r) => ({ ...r, n: r.kind === 'del' ? r.gone : ++n }));
}

const token = /(\/\/.*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`?)|\b(import|from|export|default|const|let|async|await|function|return|if|else|for|of|in|new|throw|try|catch|finally|while|null|undefined|true|false|typeof)\b|\b(\d[\d_.]*)\b|([A-Za-z_$][\w$]*)(?=\()/g;
const names = ['', 'comment', 'string', 'word', 'number', 'call'];
export function colour(line) {
  const parts = []; let last = 0;
  for (const m of line.matchAll(token)) {
    if (m.index > last) parts.push(['', line.slice(last, m.index)]);
    parts.push([names[m.findIndex((g, i) => i > 0 && g !== undefined)], m[0]]);
    last = m.index + m[0].length;
  }
  if (last < line.length) parts.push(['', line.slice(last)]);
  return parts;
}

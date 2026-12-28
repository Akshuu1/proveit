// A small line-by-line diff: [' ' | '-' | '+', line], with a little context around each change.
export function diff(before, after, context = 2) {
  const a = before.split('\n'), b = after.split('\n');
  const len = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const all = [];
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && j < b.length && a[i] === b[j]) { all.push([' ', a[i]]); i++; j++; }
    else if (i < a.length && (j >= b.length || len[i + 1][j] >= len[i][j + 1])) all.push(['-', a[i++]]);
    else all.push(['+', b[j++]]);
  }
  return all.filter((_, i) => all.slice(Math.max(0, i - context), i + context + 1).some(([t]) => t !== ' '));
}

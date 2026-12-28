const token = /(\/\/.*$)|('(?:[^'\\]|\\.)*'|`[^`]*`?)|\b(import|from|export|const|let|async|await|function|return|if|else|for|of|new|throw|try|catch|null|true|false|CREATE|TABLE|INDEX|ON)\b|\b(\d[\d_.]*)\b/g;
const names = ['', 'comment', 'string', 'word', 'number'];
function colour(line) {
  const parts = []; let last = 0;
  for (const m of line.matchAll(token)) {
    parts.push(['', line.slice(last, m.index)], [names[m.findIndex((g, i) => i > 0 && g !== undefined)], m[0]]);
    last = m.index + m[0].length;
  }
  return [...parts, ['', line.slice(last)]];
}

// What the AI changed: green lines were added, red lines were removed.
export default function Code({ changes }) {
  return <div className="code" tabIndex="0" role="region" aria-label="What the AI changed">{changes.map((c) => <div key={c.file}>
    <p className="file">{c.file}</p>
    <pre>{c.lines.map(([sign, line], i) => <span key={i} className={sign === '+' ? 'add' : sign === '-' ? 'del' : ''}><i>{sign === '-' ? '−' : sign}</i>{colour(line).map(([k, t], j) => <span key={j} className={k}>{t}</span>)}{'\n'}</span>)}</pre>
  </div>)}</div>;
}

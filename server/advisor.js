// Design advice nobody asked for. Every item must point at evidence, otherwise it is not shown.
export function findRepeats(files, min = 4) {
  const seen = new Map();
  for (const [file, text] of Object.entries(files)) {
    const lines = text.split('\n').map((l) => l.trim());
    for (let i = 0; i + min <= lines.length; i++) {
      const block = lines.slice(i, i + min);
      if (block.some((l) => !l || l.startsWith('//') || l.startsWith('import'))) continue;
      const key = block.join('\n');
      seen.set(key, [...(seen.get(key) ?? []), { file, line: i + 1 }]);
    }
  }
  const groups = [], used = new Set();
  for (const [key, places] of seen) {
    if (new Set(places.map((p) => p.file)).size < 2) continue;
    if (places.every((p) => used.has(`${p.file}:${p.line - 1}`) || used.has(`${p.file}:${p.line}`))) { places.forEach((p) => used.add(`${p.file}:${p.line}`)); continue; }
    places.forEach((p) => used.add(`${p.file}:${p.line}`));
    groups.push({ code: key, places, name: key.match(/function (\w+)/)?.[1] });
  }
  return groups;
}

export function advise({ files, load, redis }) {
  const out = [];
  for (const g of findRepeats(files)) {
    const name = g.name ?? 'the shared code';
    out.push({ title: `${name}() is written ${g.places.length} times`, impact: 2, effort: 'Small',
      why: 'Change one copy and the others quietly disagree.',
      evidence: g.places.map((p) => `src/${p.file}:${p.line}`).join(', '),
fix: `// src/shared.js\nexport ${g.code.split('\n')[0]} /* the same lines, once */ }\n\n// everywhere else\nimport { ${name} } from './shared.js';` });
  }
  for (const [file, text] of Object.entries(files)) {
    text.split('\n').forEach((line, i) => {
      if (/SELECT \* FROM \w+ WHERE \w*user\w* = \$1 ORDER BY/.test(line) && !/LIMIT/.test(line)) out.push({
        title: 'Order history has no page size', impact: 3, effort: 'Small', why: 'A customer with 10,000 orders loads all of them on every visit.',
        evidence: `src/${file}:${i + 1}`, fix: "WHERE user_id = $1 AND id < $2 ORDER BY id DESC LIMIT 20" });
    });
    if (/fetch\(/.test(text) && !/signal:/.test(text)) out.push({ title: 'An outside call has no timeout', impact: 3, effort: 'Small',
      why: 'If the other company hangs, so do your customers.', evidence: `src/${file}`, fix: 'signal: AbortSignal.timeout(1500)' });
  }
  if (!redis) out.push({ title: 'The cache lives inside one process', impact: 1, effort: 'Medium',
    why: 'Fine for one server. With two, each keeps its own copy and customers can see different prices.', evidence: 'REDIS_URL is not set', fix: 'REDIS_URL=redis://localhost:6379' });
  if (load?.length) {
    const top = load.at(-1), first = load[0];
    if (top.p95 > 300 || top.errors) out.push({ title: `Slows down at ${top.users} customers`, impact: 3, effort: 'Medium',
      why: `95% of pages took under ${first.p95} ms with ${first.users} customers, and ${top.p95} ms with ${top.users}.`, evidence: 'measured by the crowd test', fix: 'Run a second copy of the shop behind a load balancer, and move the cache to Redis first.' });
    else out.push({ title: `No need to scale yet`, impact: 0, effort: 'None', why: `Still ${top.p95} ms at ${top.users} customers. Extra servers would only add cost.`, evidence: 'measured by the crowd test', fix: null });
  }
  return out.sort((a, b) => b.impact - a.impact);
}

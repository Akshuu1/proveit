const signals = [['p95', 'Page speed', 'ms', 60], ['queries', 'Queries per page', '', 8], ['errors', 'Errors per second', '', 4], ['heap', 'Memory', 'MB', 80]];
const SPAN = 32;

// What the shop reports about itself, once per second.
export default function Signals({ metrics }) {
  const points = metrics.slice(-SPAN), now = metrics.at(-1);
  return <div className="signals">{signals.map(([key, name, unit, floor]) => {
    const top = Math.max(floor, ...points.map((m) => m[key])) * 1.1;
    const xy = points.map((m, i) => `${((SPAN - points.length + i) / (SPAN - 1)) * 100},${29 - (m[key] / top) * 27}`).join(' ');
    return <div key={key}><p>{name}<b>{now ? `${now[key].toLocaleString('en-IN')} ${unit}` : '…'}</b></p>
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points={xy} /></svg></div>;
  })}</div>;
}

import { useEffect, useRef } from 'react';

const lines = [['p95', 'Page speed', 'ms', 60], ['queries', 'Queries per page', '', 8], ['errors', 'Errors per second', '', 4], ['heap', 'Memory', 'MB', 80]];
const SPAN = 32;

// The paper strip. Every point is a real report from the shop, one per second.
export default function Polygraph({ metrics }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const draw = () => {
      const w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
      if (!w) return;
      c.width = w * d; c.height = h * d;
      const g = c.getContext('2d'); g.scale(d, d);
      g.strokeStyle = '#f3dfe3'; g.lineWidth = 1; g.beginPath();
      for (let x = 0.5; x < w; x += 16) { g.moveTo(x, 0); g.lineTo(x, h); }
      for (let y = 0.5; y < h; y += 16) { g.moveTo(0, y); g.lineTo(w, y); }
      g.stroke();
      const row = h / lines.length, end = w - 14, pts = metrics.slice(-SPAN);
      lines.forEach(([key, , , floor], i) => {
        const max = Math.max(floor, ...pts.map((m) => m[key])) * 1.1, base = row * (i + 1) - 9;
        const xy = pts.map((m, j) => [end - (pts.length - 1 - j) * (end / (SPAN - 1)), base - (m[key] / max) * (row - 34)]);
        if (!xy.length) return;
        g.strokeStyle = key === 'errors' || key === 'queries' ? '#e92f12' : '#17131f'; g.lineWidth = 2.5; g.lineJoin = 'round';
        g.beginPath(); xy.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        const [x, y] = xy.at(-1); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
      });
    };
    draw();
    const ro = new ResizeObserver(draw); ro.observe(c);
    return () => ro.disconnect();
  }, [metrics]);
  const m = metrics.at(-1);
  return (
    <div className="paper">
      <canvas ref={ref} role="img" aria-label="Live traces of page speed, queries, errors and memory" />
      {lines.map(([key, name, unit], i) => (
        <p key={key} className="trace" style={{ top: `${i * 25}%` }}>{name} <b>{m ? `${m[key].toLocaleString('en-IN')} ${unit}` : 'waiting'}</b></p>
      ))}
    </div>
  );
}

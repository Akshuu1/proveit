import { useState } from 'react';

export default function Crowd({ crowd, onRun, disabled, live }) {
  const [at, setAt] = useState(3);
  const sizes = [10, 25, 50, 100], i = at;
  const good = crowd.healthy[i], bad = crowd.broken[i];
  const top = Math.max(1, ...crowd.healthy.map((c) => c.p95), ...crowd.broken.map((c) => c.p95));
  const times = good && bad ? Math.round(bad.p95 / Math.max(1, good.p95)) : null;
  return (
    <section className="lime" id="crowd">
      <div className="wrap">
        <h2>{times ? `One sloppy loop makes the shop ${times} times slower` : 'What happens when everyone shows up?'}</h2>
        <p className="lead">Same shop, same crowd. The only difference is one database query per product instead of one for the whole list. Drag to add customers.</p>
        <div className="crowdgrid">
          <div>
            <label htmlFor="users" className="big">{sizes[i]} customers</label>
            <input id="users" type="range" min="0" max="3" step="1" value={at} onChange={(e) => setAt(Number(e.target.value))} aria-valuetext={`${sizes[i]} customers`} />
            <div className="ticks">{sizes.map((s) => <span key={s}>{s}</span>)}</div>
            {live && <button className="btn dark" disabled={disabled} onClick={onRun}>{crowd.busy ? 'Crowd is shopping…' : 'Run it on my machine'}</button>}
          </div>
          <div className="bars">
            {[['Healthy shop', good, 'ok'], ['With the bug', bad, 'bad']].map(([name, r, k]) => (
              <div key={k}>
                <p><span>{name}</span><b>{r ? `${r.p95.toLocaleString('en-IN')} ms` : 'measuring…'}</b></p>
                <div className="track"><i className={k} style={{ width: r ? `${Math.max(0.8, (r.p95 / top) * 100)}%` : 0 }} /></div>
                <small>{r ? `${r.rps} pages per second, ${r.errors} errors` : ' '}</small>
              </div>
            ))}
            <small>95 out of 100 pages were faster than this. {crowd.mine ? 'Measured on your machine.' : 'Recorded earlier on a 4-core machine.'}</small>
          </div>
        </div>
        {crowd.advice.length > 0 && <>
          <h3>Things nobody asked about, but should</h3>
          <div className="advice">
            {crowd.advice.map((a) => (
              <details key={a.title}>
                <summary><b>{a.title}</b><span>{['For later', 'Low', 'Medium', 'High'][a.impact]}{a.fix ? ` impact, ${a.effort.toLowerCase()} effort` : ''}</span></summary>
                <p>{a.why} <em>{a.evidence}</em></p>
                {a.fix && <pre>{a.fix}</pre>}
              </details>
            ))}
          </div>
        </>}
      </div>
    </section>
  );
}

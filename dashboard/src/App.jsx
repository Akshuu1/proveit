import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { bugs } from '../../bugs/index.js';
import selftest from '../../results/selftest.json';
import ranking from '../../results/ranking.json';
import Crowd from './Crowd.jsx';
import Log from './Log.jsx';
import Polygraph from './Polygraph.jsx';
import Shop from './Shop.jsx';
import { empty, emptyCrowd, next, nextCrowd } from './story.js';

const steps = [['Break', ['breaking', 'broken']], ['Notice', ['detecting']], ['Fix', ['fixing']], ['Prove', ['proving']], ['Ship', ['shipped', 'rolling-back']]];
const areas = [...new Set(bugs.map((b) => b.area))];
const load = (name) => fetch(`./replays/${name}.json`).then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); });
// Real AI recordings first; the scripted ones cover bugs no AI has tried.
const recording = (bug) => (ranking.recorded.includes(bug) ? `ai/${bug}` : bug);
// Real AI runs last minutes. A replay is sped up to about half a minute, but stops at the moments worth reading.
const pauses = { incident: 1200, diff: 900, claim: 1500, verdict: 1800, tool: 200 };
const reducer = (s, a) => (a.reset ? a.reset : (a.batch ?? [a]).reduce(next, s));

export default function App() {
  const [story, tell] = useReducer(reducer, empty);
  const [crowd, setCrowd] = useState(emptyCrowd);
  const [mode, setMode] = useState('loading'); // live | replay
  const [info, setInfo] = useState({ agents: [], scores: ranking.scores });
  const [agent, setAgent] = useState('');
  const [pick, setPick] = useState('null-crash');
  const [playing, setPlaying] = useState(null);
  const [error, setError] = useState('');
  const socket = useRef(null), timer = useRef(null), wanted = useRef(0);

  // Plays a recorded run. "jump" shows the end straight away.
  const play = useCallback(async (name, jump) => {
    clearTimeout(timer.current); const me = ++wanted.current;
    try {
      const events = (await load(name)); if (me !== wanted.current) return;
      setError('');
      const from = events.findIndex((e) => e.type === 'start');
      tell({ reset: { ...empty, app: 'healthy' } });
      if (jump) { setPlaying(null); return tell({ batch: events.slice(from) }); }
      const speed = Math.max(1.5, (events.at(-1).t - events[from].t) / 20_000);
      let i = from; setPlaying({ events, at: () => i });
      const step = () => {
        const now = events[i].t, batch = [];
        while (i < events.length && events[i].t <= now) batch.push(events[i++]);
        tell({ batch });
        if (i >= events.length) return setPlaying(null);
        const pause = Math.max(...batch.map((e) => pauses[e.type] ?? 0));
        timer.current = setTimeout(step, Math.max(pause, Math.min(1600, (events[i].t - now) / speed)));
      };
      step();
    } catch { setError('That recording could not be loaded. Reload the page to try again.'); setPlaying(null); }
  }, []);
  const skip = () => { clearTimeout(timer.current); tell({ batch: playing.events.slice(playing.at()) }); setPlaying(null); };

  useEffect(() => {
    let off = false;
    load('crowd').then((ev) => !off && setCrowd(ev.reduce(nextCrowd, emptyCrowd))).catch(() => {});
    play(recording('null-crash'), true);
    const replayOnly = () => !off && setMode('replay');
    fetch('./api/info').then((r) => (r.ok ? r.json() : Promise.reject())).then((data) => {
      if (off) return;
      setInfo({ ...data, scores: data.scores.length ? data.scores : ranking.scores }); setAgent(data.agents[0].id);
      const ws = new WebSocket(new URL('./live', location.href).href.replace(/^http/, 'ws'));
      socket.current = ws;
      ws.onmessage = (m) => {
        const e = JSON.parse(m.data);
        if (e.type === 'full') { setError('All live seats are taken, so you are watching recorded runs.'); return replayOnly(); }
        if (e.type === 'scores') return setInfo((i) => ({ ...i, scores: e.scores }));
        if (e.type === 'state' && e.state === 'healthy') setMode('live');
        if (e.type === 'start') { clearTimeout(timer.current); wanted.current++; }
        if (e.type.startsWith('crowd') || e.type === 'advice') return setCrowd((c) => nextCrowd(c, e));
        tell(e);
      };
      ws.onclose = replayOnly;
    }).catch(replayOnly);
    return () => { off = true; clearTimeout(timer.current); socket.current?.close(); };
  }, [play]);

  const live = mode === 'live';
  const busy = Boolean(playing) || crowd.busy || (live && !['healthy', 'starting'].includes(story.app)) || mode === 'loading';
  const send = (msg) => socket.current.send(JSON.stringify({ ...msg, agent }));
  const run = (bug) => { setPick(bug); live ? send({ do: 'break', bug }) : play(recording(bug)); };
  const chaos = () => (live ? send({ do: 'chaos' }) : play('chaos'));
  const random = () => run(bugs[Math.floor(Math.random() * bugs.length)].id);

  const names = story.bugs.map((id) => bugs.find((b) => b.id === id)?.title);
  const who = story.run && (story.run.scripted ? 'scripted agent, no AI' : `${story.run.agent} ${story.run.model ?? ''}`);
  const stepNow = steps.findIndex(([, s]) => s.includes(story.app));
  const checks = Object.values(story.checks);
  const caught = selftest.bugs.filter((b) => b.noticed).length, refused = selftest.bugs.filter((b) => b.fakeRejected).length;

  return <>
    <nav><div className="wrap">
      <a href="#top" className="logo">ProveIt</a>
      <a href="#run">The run</a><a href="#crowd">Crowd test</a><a href="#score">Scores</a><a href="#how">How it works</a>
    </div></nav>

    <section className="lilac" id="top"><div className="wrap">
      <div className="hero">
        <div>
          <h1>The AI says it’s fixed. Is that cap?</h1>
          <p className="lead">Break a real little shop. An agent hunts the bug and claims a fix. Then a verifier with zero AI in it checks if that’s true.</p>
          <div className="actions">
            <button className="break" onClick={random} disabled={busy}>{busy && mode !== 'loading' ? 'On it…' : 'Break it'}</button>
            <button className="btn" onClick={chaos} disabled={busy}>Chaos, 3 bugs at once</button>
            {playing && <button className="btn" onClick={skip}>Skip to the end</button>}
          </div>
          {live && <label className="agent" htmlFor="agent">Who fixes it?
            <select id="agent" value={agent} onChange={(e) => setAgent(e.target.value)} disabled={busy}>
              {info.agents.map((a) => <option key={a.id} value={a.id}>{a.label}{a.model ? `: ${a.model}` : ''}</option>)}
            </select></label>}
          <p className="mode">{error || (live ? 'Live: this is your own private copy of the shop.' : ranking.recorded.length ? 'Replay, sped up: real recorded runs of Qwen 3.5 4B, a small AI model. Only Chaos uses a scripted agent.' : 'Replay: real recorded runs, with a scripted agent in place of an AI.')}</p>
        </div>
        <Shop story={story} />
      </div>

      <div className="machine">
        <div className="top">
          <p><b>{names.length ? names.join(' + ') : 'Shop is healthy'}</b>{who && <span>{who}</span>}</p>
          <ol className="steps">{steps.map(([s], i) => <li key={s} className={i === stepNow ? 'now' : (stepNow > i || (stepNow < 0 && story.end)) ? 'done' : ''}>{s}</li>)}</ol>
        </div>
        <Polygraph metrics={story.metrics} />
        {story.verdict && <div key={story.log.length} className={`stamp ${story.verdict.proven ? 'yes' : 'no'}`} role="status">{story.verdict.proven ? 'No cap' : story.verdict.claimed ? 'Cap' : 'No fix'}</div>}
      </div>

      <h2 className="pickhead">Or choose what breaks</h2>
      <div className="picker">{areas.map((a) => <div key={a}><h3>{a}</h3>{bugs.filter((b) => b.area === a).map((b) =>
        <button key={b.id} className={story.bugs.includes(b.id) ? 'on' : ''} aria-pressed={pick === b.id} disabled={busy} onClick={() => run(b.id)}>{b.title}</button>)}</div>)}
        {!live && <div><h3>Bad ending</h3><button disabled={busy} onClick={() => play(ranking.recorded.includes('retry-storm') ? 'ai/retry-storm' : 'rollback')}>Agent never gets it</button></div>}
      </div>
    </div></section>

    <section className="white" id="run"><div className="wrap">
      <h2>{story.end ? (story.end.outcome === 'fixed' ? `Fixed for real in ${story.end.seconds}s, after ${story.end.caps} false ${story.end.caps === 1 ? 'claim' : 'claims'}` : story.end.outcome === 'error' ? 'The agent could not finish, so the shop was restored' : `${story.end.caps || 'No'} ${story.end.caps ? `false ${story.end.caps === 1 ? 'claim' : 'claims'}` : 'fix found'}, so the shop was rolled back`) : 'Happening now'}</h2>
      <div className="rungrid">
        <Log log={story.log} />
        <div className="checks"><h3>12 checks, no AI involved</h3>
          <ul>{checks.map((c) => <li key={c.id} className={c.stale ? 'stale' : c.ok ? 'ok' : 'bad'}><span>{c.label}</span><b>{c.stale ? 'checking…' : c.measured}</b></li>)}
            {!checks.length && <li className="stale"><span>Waiting for something to break</span></li>}</ul>
        </div>
      </div>
    </div></section>

    <Crowd crowd={crowd} live={live} disabled={busy} onRun={() => { setCrowd({ ...emptyCrowd, busy: true, mine: true }); send({ do: 'crowd' }); }} />

    <section className="ink" id="score"><div className="wrap">
      <h2>Who checks the lie detector?</h2>
      <p className="lead">Before judging any AI, it was tested on itself: a healthy shop, 12 known bugs, 12 fixes that only sound right, and 12 real ones.</p>
      <div className="facts">
        <p><b>{caught}/{selftest.bugs.length}</b>bugs noticed</p>
        <p><b>{refused}/{selftest.bugs.length}</b>fake fixes refused</p>
        <p><b>{selftest.bugs.filter((b) => b.realAccepted).length}/{selftest.bugs.length}</b>real fixes accepted</p>
        <p><b>{selftest.healthy.falseAlarms}</b>false alarms in {selftest.healthy.runs} healthy runs</p>
      </div>
      <h3>AI ranking</h3>
      {info.scores.some((s) => s.runs < 30) && <p className="lead">Early numbers: only a few runs per bug, so treat them as a first look. Time depends on the computer.</p>}
      {info.scores.length ? <div className="ranks">{info.scores.map((s) => <div key={s.agent + s.model}>
        <p><b>{s.model}</b><span>{s.fixed} of {s.runs} bugs fixed, about {s.seconds}s each</span></p>
        <div className="track"><i style={{ width: `${s.claims ? (s.caps / s.claims) * 100 : 0}%` }} /></div>
        <p>{s.caps} of {s.claims} “fixed” claims were cap</p></div>)}</div>
        : <div className="none"><p>No AI has been tested yet, so there is nothing to rank. Scripted runs never count here, because the script already knows the answers.</p><pre>npm run bench -- gemini 3</pre></div>}
    </div></section>

    <section className="lilac" id="how"><div className="wrap">
      <h2>The agent never marks its own homework</h2>
      <ol className="how">
        <li><b>The SDK watches</b><p>A small package inside the shop sends speed, errors, queries and memory over a WebSocket. If the server goes away, the shop carries on.</p></li>
        <li><b>Normal code notices</b><p>Rules and customer-style checks find the problem. The AI is only called when something is wrong, so quiet days cost nothing.</p></li>
        <li><b>The agent gets a copy</b><p>It can read and edit the shop’s code. It is not told which bug it is, and it cannot run commands or see the tests.</p></li>
        <li><b>The verifier decides</b><p>The fixed copy starts next to the broken one and gets all 12 checks with random inputs. Pass, and it goes live. Fail three times, and it is rolled back.</p></li>
      </ol>
      <div className="two">
        <div><h3>Add it to an Express app</h3><pre>{`import { start } from './sdk/index.js';

const monitor = start({
  url: 'ws://localhost:4000/ingest',
  key: 'my-app',
});
app.use(monitor.middleware);
// your routes
app.use(monitor.errorHandler);`}</pre></div>
        <div><h3>What it can’t do yet</h3><ul>
          <li>The full break and fix loop only works on this shop. In another app the SDK measures, but does not repair.</li>
          <li>The 12 bugs were planted. Real outages are messier.</li>
          <li>AI-written code runs in a restricted Node process. That is fine for a demo on your own machine, not for strangers’ code on a public server.</li>
        </ul></div>
      </div>
    </div></section>
    <footer><div className="wrap"><b className="logo">ProveIt</b><span>React, Node.js, Express, WebSocket, PostgreSQL</span></div></footer>
  </>;
}

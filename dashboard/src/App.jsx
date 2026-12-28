import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { bugs } from '../../bugs/index.js';
import ranking from '../../results/ranking.json';
import About from './About.jsx';
import Crowd from './Crowd.jsx';
import Editor from './Editor.jsx';
import Icon from './Icon.jsx';
import Proof from './Proof.jsx';
import Signals from './Signals.jsx';
import Trace, { clock } from './Trace.jsx';
import { modelName } from './names.js';
import { empty, emptyCrowd, next, nextCrowd } from './story.js';
import { makeTape } from './tape.js';

const areas = [...new Set(bugs.map((b) => b.area))];
const load = (name) => fetch(`./replays/${name}.json`).then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); });
// Real AI recordings first; the scripted ones cover bugs no AI has tried.
const recording = (bug) => (ranking.recorded.includes(bug) ? `ai/${bug}` : bug);
const first = 'n-plus-one';
const states = { starting: 'Starting the shop', breaking: 'Planting the bug', broken: 'Shop is running, bug inside', detecting: 'Running the checks', fixing: 'Agent is working', proving: 'Verifying the claim', shipped: 'Fix is live', 'rolling-back': 'Rolling back', healthy: 'Shop is healthy' };
// Name the reason when the run stands still.
const doing = (story) => { const e = story.log.at(-1); return story.app === 'proving' && e?.kind === 'verdict' ? (e.proven ? 'The claim is true' : 'Stopped on a false claim') : story.app === 'detecting' && e?.kind === 'incident' ? 'Stopped on a failed check' : states[story.app]; };
const ending = (end) => (end.outcome === 'fixed' ? `Fixed, ${end.caps ? `after ${end.caps} false ${end.caps === 1 ? 'claim' : 'claims'}` : 'first claim was true'}` : end.outcome === 'error' ? 'Agent could not finish, shop restored' : 'Not fixed, shop rolled back');

export default function App() {
  const [tape, setTape] = useState(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [liveStory, tell] = useReducer(next, empty);
  const [watching, watch] = useState('tape'); // tape | live
  const [mode, setMode] = useState('loading'); // live | replay
  const [crowd, setCrowd] = useState(emptyCrowd);
  const [info, setInfo] = useState({ agents: [], scores: ranking.scores });
  const [agent, setAgent] = useState('');
  const [error, setError] = useState('');
  const socket = useRef(null), wanted = useRef(0);

  const open = useCallback(async (name, atFalseClaim) => {
    const me = ++wanted.current;
    try {
      const t = makeTape(name, await load(name)); if (me !== wanted.current) return;
      setError(''); setTape(t); watch('tape');
      setFrame(atFalseClaim ? Math.max(0, t.frames.findIndex((f) => f.mark === 'rejected')) : 0);
      setPlaying(!atFalseClaim);
    } catch { setError('That recording could not be loaded. Reload the page to try again.'); setPlaying(false); }
  }, []);

  // Playing is only a timer that moves one frame further.
  const lastFrame = tape ? tape.frames.length - 1 : 0;
  useEffect(() => {
    if (!playing || !tape) return;
    if (frame >= lastFrame) return setPlaying(false);
    const timer = setTimeout(() => setFrame(frame + 1), tape.frames[frame + 1].ms - tape.frames[frame].ms);
    return () => clearTimeout(timer);
  }, [playing, tape, frame, lastFrame]);
  const goTo = (f) => { setPlaying(false); setFrame(Math.min(lastFrame, Math.max(0, f))); };
  const stepTo = (way) => { let f = frame + way; while (f > 0 && f < lastFrame && !tape.frames[f].stop) f += way; goTo(f); };
  const press = () => { if (!playing && frame >= lastFrame) setFrame(0); setPlaying(!playing); };

  useEffect(() => {
    let off = false;
    load('crowd').then((ev) => !off && setCrowd(ev.reduce(nextCrowd, emptyCrowd))).catch(() => {});
    open(recording(first), true);
    const replayOnly = () => { if (!off) { setMode('replay'); watch('tape'); } };
    fetch('./api/info').then((r) => (r.ok ? r.json() : Promise.reject())).then((data) => {
      if (off) return;
      setInfo({ ...data, scores: data.scores.length ? data.scores : ranking.scores }); setAgent(data.agents[0].id);
      const ws = new WebSocket(new URL('./live', location.href).href.replace(/^http/, 'ws'));
      socket.current = ws;
      ws.onmessage = (m) => {
        const e = { t: Date.now(), ...JSON.parse(m.data) };
        if (e.type === 'full') { setError('All live seats are taken, so you are watching recorded runs.'); return replayOnly(); }
        if (e.type === 'scores') return setInfo((i) => ({ ...i, scores: e.scores }));
        if (e.type === 'state' && e.state === 'healthy') setMode('live');
        if (e.type === 'start') { wanted.current++; setPlaying(false); watch('live'); }
        if (e.type.startsWith('crowd') || e.type === 'advice') return setCrowd((c) => nextCrowd(c, e));
        tell(e);
      };
      ws.onclose = replayOnly;
    }).catch(replayOnly);
    return () => { off = true; socket.current?.close(); };
  }, [open]);

  const replay = watching === 'tape', live = mode === 'live';
  const recorded = useMemo(() => (tape ? tape.events.slice(0, tape.frames[frame]?.end).reduce(next, { ...empty, app: 'healthy' }) : empty), [tape, frame]);
  const story = replay ? recorded : liveStory;
  const busy = crowd.busy || (live && !['healthy', 'starting'].includes(liveStory.app)) || mode === 'loading';
  const send = (msg) => socket.current.send(JSON.stringify({ ...msg, agent }));
  const run = (id) => { if (id === 'chaos') return live ? send({ do: 'chaos' }) : open('chaos'); live ? send({ do: 'break', bug: id }) : open(recording(id)); };

  const chaos = story.bugs.length > 1, current = chaos ? 'chaos' : story.bugs[0] ?? '';
  const title = chaos ? 'Three bugs at once' : bugs.find((b) => b.id === current)?.title ?? 'No run open';
  const who = story.run && (story.run.scripted ? 'a scripted agent, no AI' : modelName(`${story.run.agent} ${story.run.model ?? ''}`));
  const took = replay && tape ? tape.events.at(-1).t - tape.events[0].t : 0;

  return <>
    <header className="bar"><div className="wide">
      <a href="#top" className="logo"><Icon name="ok" />ProveIt</a>
      <nav><a href="#crowd" className="extra">Load test</a><a href="#score">Scores</a><a href="#how">How it works</a><a href="https://github.com/Akshuu1/proveit">GitHub</a></nav>
    </div></header>

    <main id="top" className="wide">
      <div className="intro">
        <h1>The debugger for AI bug fixes</h1>
        <p>An AI agent says it fixed the bug. ProveIt runs its code, measures the result, and stops on the claim that isn’t true.</p>
      </div>

      <div className="bench">
        <div className="toolbar">
          <label className="pick" htmlFor="bug">Bug<select id="bug" value={current} disabled={live && busy} onChange={(e) => run(e.target.value)}>
            {areas.map((a) => <optgroup key={a} label={a}>{bugs.filter((b) => b.area === a).map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</optgroup>)}
            <option value="chaos">Three bugs at once</option></select></label>
          {replay && tape && <div className="controls">
            <button className="main" onClick={press}><Icon name={playing ? 'pause' : 'play'} />{playing ? 'Pause' : frame >= lastFrame ? 'Replay' : 'Continue'}</button>
            <button onClick={() => stepTo(-1)} disabled={!frame} aria-label="Step back" title="Step back"><Icon name="back" /></button>
            <button onClick={() => stepTo(1)} disabled={frame >= lastFrame} aria-label="Step forward" title="Step forward"><Icon name="forward" /></button>
            <button onClick={() => { setFrame(0); setPlaying(true); }} aria-label="Start over" title="Start over"><Icon name="restart" /></button>
          </div>}
          {replay && tape && <div className="scrub">
            <input type="range" min="0" max={tape.length} step="any" value={tape.frames[frame].ms} aria-label="Position in the run" aria-valuetext={clock(tape.frames[frame].t - tape.frames[0].t)}
              onChange={(e) => goTo(tape.frames.findLastIndex((f) => f.ms <= Number(e.target.value)))} />
            {tape.frames.map((f, i) => f.mark && <i key={i} className={f.mark} style={{ '--at': f.ms / tape.length }} />)}
          </div>}
          {live && <label className="pick who" htmlFor="agent">Agent<select id="agent" value={agent} onChange={(e) => setAgent(e.target.value)} disabled={busy}>
            {info.agents.map((a) => <option key={a.id} value={a.id}>{a.label}{a.model ? `: ${a.model}` : ''}</option>)}</select></label>}
          <p className={`state ${story.end ? (story.end.outcome === 'fixed' ? 'good' : 'bad') : doing(story).includes('false') ? 'bad' : ''}`} role="status">{story.end ? ending(story.end) : doing(story)}</p>
        </div>

        <aside className="pane bugs" aria-label="Bugs">{areas.map((a) => <div key={a}><h2>{a}</h2>{bugs.filter((b) => b.area === a).map((b) => {
          const r = ranking.runs[b.id];
          return <button key={b.id} aria-pressed={current === b.id} disabled={live && busy} onClick={() => run(b.id)}>
            <Icon name={!r ? 'wait' : r.outcome === 'fixed' ? 'ok' : 'bad'} /><span>{b.title}</span>{r?.caps > 0 && <small title="False claims in the recorded run">{r.caps} false</small>}</button>;
        })}</div>)}
          <div><h2>All together</h2><button aria-pressed={current === 'chaos'} disabled={live && busy} onClick={() => run('chaos')}><Icon name="alert" /><span>Three bugs at once</span></button></div>
        </aside>

        <Editor story={story} />
        <Trace story={story} onJump={replay ? (at) => goTo(tape.frames.findIndex((f) => f.end > at)) : null} />
        <Proof story={story} />
        <Signals metrics={story.metrics} />
        <p className="status"><span><b>{title}</b>{who && `, ${who}`}</span><span>{error || (replay ? (tape ? `Recorded run, ${clock(took)} long, sped up` : 'Loading the recording…') : 'Live, on your own private copy of the shop')}</span></p>
      </div>
    </main>

    <Crowd crowd={crowd} live={live} disabled={busy} onRun={() => { setCrowd({ ...emptyCrowd, busy: true, mine: true }); send({ do: 'crowd' }); }} />
    <About scores={info.scores} />
  </>;
}

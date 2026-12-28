import { useEffect, useReducer, useRef, useState } from 'react';
import ranking from '../../results/ranking.json';
import Game from './Game.jsx';
import Test from './Test.jsx';
import { empty, emptyCrowd, next, nextCrowd } from './story.js';

const page = () => (location.hash === '#test' ? 'test' : 'play');
const models = [[/^ollama qwen3\.5-4b$/, 'Qwen 3.5 4B, a small AI on a normal computer'], [/^groq openai\/gpt-oss-120b/, 'GPT-OSS 120B on Groq, with two backups']];
const modelName = (name) => models.find(([p]) => p.test(name))?.[1] ?? name;

export default function App() {
  const [view, setView] = useState(page);
  const [story, tell] = useReducer(next, empty);
  const [crowd, setCrowd] = useState(emptyCrowd);
  const [live, setLive] = useState(false);
  const [info, setInfo] = useState({ agents: [], scores: ranking.scores });
  const [note, setNote] = useState('');
  const socket = useRef(null);

  useEffect(() => {
    const change = () => { setView(page()); scrollTo(0, 0); };
    addEventListener('hashchange', change); return () => removeEventListener('hashchange', change);
  }, []);

  // The server only exists when ProveIt runs on your own computer. Online, this quietly finds nothing.
  useEffect(() => {
    let off = false;
    fetch('./replays/crowd.json').then((r) => r.json()).then((ev) => !off && setCrowd(ev.reduce(nextCrowd, emptyCrowd))).catch(() => {});
    fetch('./api/info').then((r) => (r.ok ? r.json() : Promise.reject())).then((data) => {
      if (off) return;
      setInfo({ agents: data.agents, scores: data.scores.length ? data.scores : ranking.scores });
      const ws = new WebSocket(new URL('./live', location.href).href.split('#')[0].replace(/^http/, 'ws'));
      socket.current = ws;
      ws.onmessage = (m) => {
        const e = JSON.parse(m.data);
        if (e.type === 'full') return setNote('All seats are taken. Close another ProveIt tab and reload.');
        if (e.type === 'scores') return setInfo((i) => ({ ...i, scores: e.scores }));
        if (e.type === 'state' && e.state === 'healthy') { setLive(true); setNote(''); }
        if (e.type === 'problem') { setNote(e.text); setCrowd((c) => ({ ...c, busy: false })); }
        if (e.type.startsWith('crowd') || e.type === 'advice') return setCrowd((c) => nextCrowd(c, e));
        tell(e);
      };
      ws.onclose = () => { if (off) return; setLive(false); setNote((n) => n || 'The connection to ProveIt closed. Reload the page to start again.'); };
    }).catch(() => {});
    return () => { off = true; socket.current?.close(); };
  }, []);

  const busy = crowd.busy || !['healthy', 'starting'].includes(story.app);
  const send = (msg) => socket.current.send(JSON.stringify(msg));
  const claims = info.scores.reduce((n, s) => n + s.claims, 0), lies = info.scores.reduce((n, s) => n + s.caps, 0);

  return <>
    <header><div className="wrap">
      <a href="#play" className="logo">ProveIt</a>
      <nav><a href="#play" aria-current={view === 'play' ? 'page' : undefined}>Spot the lie</a><a href="#test" aria-current={view === 'test' ? 'page' : undefined}>Test your AI</a><a className="extra" href="https://github.com/Akshuu1/proveit">GitHub</a></nav>
    </div></header>

    {view === 'test' ? <Test live={live} story={story} agents={info.agents} busy={busy} send={send} note={note} crowd={crowd} onCrowd={() => { setCrowd({ ...emptyCrowd, busy: true, mine: true }); send({ do: 'crowd', agent: info.agents[0].id }); }} />
      : <main className="wrap">
        <div className="intro"><h1>Can you tell when an AI is lying?</h1>
          <p>An AI tried to repair a broken online shop and said “it’s fixed”. You decide if that’s true. Then see what happened when the code ran.</p></div>
        <Game onTest={() => { location.hash = 'test'; }} />

        <section className="proof">
          <h2>{claims ? `AI said “it’s fixed” ${claims} times. ${lies} times it wasn’t.` : 'No AI has been tested yet'}</h2>
          <p>ProveIt plants a bug in a small shop, lets an AI repair it, then runs the repaired shop and checks it 18 ways. No AI takes part in that decision.</p>
          <table><thead><tr><th scope="col">AI</th><th scope="col">False claims</th><th scope="col">Bugs fixed</th></tr></thead>
            <tbody>{info.scores.map((s) => <tr key={s.agent + s.model}><th scope="row">{modelName(s.model)}</th><td>{s.caps} of {s.claims}</td><td>{s.fixed} of {s.runs}</td></tr>)}</tbody></table>
          <p className="fine">A first look on the first 12 bugs, with one or two runs each. The rounds above are real recordings of the small AI.</p>
          <a className="main" href="#test">Test your own AI</a>
        </section>
      </main>}
    <footer><div className="wrap"><b>ProveIt</b><span>Built with React, Node.js, Express, WebSocket and PostgreSQL</span><a href="https://github.com/Akshuu1/proveit">Source on GitHub</a></div></footer>
  </>;
}

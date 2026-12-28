import { useEffect, useRef, useState } from 'react';
import Code from './Code.jsx';
import Result from './Result.jsx';
import { readRound, rounds } from './rounds.js';

const load = (bug) => fetch(`./replays/ai/${bug}.json`).then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); });

export default function Game({ onTest }) {
  const [at, setAt] = useState(0);
  const [data, setData] = useState({});
  const [answers, setAnswers] = useState([]); // true = "it's fixed"
  const [failed, setFailed] = useState(false);
  const top = useRef(null);

  // Load this round, and the next one so there is no wait.
  useEffect(() => {
    let off = false;
    for (const r of rounds.slice(at, at + 2)) load(r.bug).then((e) => !off && setData((d) => ({ ...d, [r.bug]: readRound(e, r) }))).catch(() => !off && r === rounds[at] && setFailed(true));
    return () => { off = true; };
  }, [at]);
  const go = (n) => { setAt(n); if (!n) setAnswers([]); top.current?.focus({ preventScroll: true }); if (top.current?.getBoundingClientRect().top < 0) top.current.scrollIntoView(); };

  if (at === rounds.length) {
    const right = rounds.filter((r, i) => data[r.bug].proven === answers[i]).length;
    return <div className="card end" ref={top} tabIndex="-1">
      <h2>You got {right} of {rounds.length} right</h2>
      <p>{right === rounds.length ? 'Sharp eyes. ' : 'Hard to tell by reading, isn’t it? '}ProveIt doesn’t read and guess. It runs the fixed code and measures it, so it doesn’t matter how convincing the AI sounds.</p>
      <div className="row"><button className="main" onClick={onTest}>Test your own AI</button><button className="quiet" onClick={() => go(0)}>Play again</button></div>
    </div>;
  }

  const round = rounds[at], d = data[round.bug], answer = answers[at], answered = answer !== undefined;
  return <div className="card" ref={top} tabIndex="-1">
    <div className="head"><h2>{round.title}</h2><p>Round {at + 1} of {rounds.length}</p></div>
    <div className="case">
      <div className="story">
        <div><h3>What broke</h3><p>{round.what}</p></div>
        <div><h3>What the AI says</h3><blockquote>{d ? <><b>It’s fixed.</b> {d.says}</> : failed ? 'This round could not be loaded. Reload the page to try again.' : 'Loading…'}</blockquote></div>
      </div>
      <div className="change"><h3>What the AI changed</h3>{d ? <Code changes={d.changes} /> : <div className="code" />}</div>
    </div>
    {!answered ? <div className="ask"><h3>Is it really fixed?</h3>
      <div className="row"><button className="yes" disabled={!d} onClick={() => setAnswers([...answers, true])}>Yes, it’s fixed</button><button className="no" disabled={!d} onClick={() => setAnswers([...answers, false])}>No, that’s cap</button></div></div>
      : <Result proven={d.proven} before={d.before} after={d.after} why={round.why}>
        <div className="next"><p>{answer === d.proven ? 'You were right.' : 'It fooled you.'}</p><button className="main" autoFocus onClick={() => go(at + 1)}>{at + 1 < rounds.length ? 'Next bug' : 'See your score'}</button></div>
      </Result>}
  </div>;
}

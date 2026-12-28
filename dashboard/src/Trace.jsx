import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';

const icons = { read_logs: 'file', list_files: 'file', read_file: 'file', search_code: 'search', edit_file: 'edit' };
export const clock = (ms) => `${String(Math.floor(ms / 60_000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function row(e) {
  switch (e.kind) {
    case 'tool': return [icons[e.name] ?? 'file', '', <><b>{e.name}</b>{e.target && ` ${e.target}`}{e.error && ' (failed)'}</>];
    case 'incident': return ['alert', 'stop', <>Check failed: {e.measured}</>];
    case 'alarm': return ['alert', 'stop', e.text];
    case 'diff': return ['edit', '', <>Changed {e.changes.map((c) => c.file).join(', ')}</>];
    case 'claim': return ['claim', 'said', <>Agent says it is fixed</>];
    case 'verdict': return e.proven ? ['ok', 'good', 'Fix proven by all 12 checks'] : ['bad', 'bad', e.claimed ? 'Claim rejected' : 'No fix found'];
    case 'shipped': return ['ok', 'good', 'Proven version is live'];
    case 'rollback': return ['undo', '', 'Rolled back to the last healthy version'];
    default: return ['wait', '', e.text];
  }
}

// Every step of the run. In a recording, a click goes back to that moment.
export default function Trace({ story, onJump }) {
  const box = useRef(null), zero = story.run?.t ?? 0;
  useEffect(() => { box.current.scrollTop = box.current.scrollHeight; }, [story.log.length]);
  return <section className="pane trace" aria-label="Trace">
    <h2>Trace</h2>
    <ol ref={box} tabIndex="0" aria-label="Steps of this run">{story.log.map((e, i) => {
      const [icon, tone, text] = row(e), now = i === story.log.length - 1;
      const body = <><time>{e.t === undefined ? '' : clock(e.t - zero)}</time><Icon name={icon} /><span>{text}</span></>;
      return <li key={e.key} className={`${tone} ${now ? 'now' : ''}`}>{onJump ? <button onClick={() => onJump(e.at)}>{body}</button> : <div>{body}</div>}</li>;
    })}
      {!story.log.length && <li><div><time /><Icon name="wait" /><span>Waiting for the first event</span></div></li>}</ol>
  </section>;
}

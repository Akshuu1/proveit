import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { broken, bugFiles, colour, edited } from './source.js';
import Icon from './Icon.jsx';

const short = (f) => f.replace('src/', '');

// The code pane: the broken file first, then the agent's edit, with the result pinned to the line it is about.
export default function Editor({ story }) {
  const last = (kind) => story.log.findLast((e) => e.kind === kind);
  const diff = last('diff'), incident = last('incident'), verdict = last('verdict');
  const files = useMemo(() => [...new Set([...(diff?.changes.map((c) => short(c.file)) ?? []), ...bugFiles(story.bugs)])], [diff, story.bugs]);
  const [chosen, choose] = useState(null);
  useEffect(() => choose(null), [diff?.key, story.run]);
  const file = files.includes(chosen) ? chosen : files[0];
  const change = diff?.changes.find((c) => short(c.file) === file);
  const rows = useMemo(() => (!file ? [] : change ? edited(file, story.bugs, change.lines) : broken(file, story.bugs)), [file, change, story.bugs]);
  const anchor = rows.findLastIndex((r) => r.kind);

  const judged = change && verdict && verdict.key > diff.key;
  const note = judged
    ? { kind: verdict.proven ? 'good' : 'bad', head: verdict.proven ? 'Fix proven' : verdict.claimed ? 'Claim rejected' : 'No fix found', text: verdict.proven ? 'The failure is gone and nothing else broke.' : `${verdict.reasons.join('. ')}.` }
    : !change && incident && file === bugFiles(story.bugs)[0] ? { kind: 'stop', head: incident.measured, text: incident.symptom } : null;

  const box = useRef(null);
  useEffect(() => {
    const el = box.current?.querySelector('[data-anchor]');
    if (el) box.current.scrollTop = el.offsetTop - box.current.clientHeight * 0.5;
  }, [file, change, anchor, note?.head]);

  return <section className="pane editor" aria-label="Code">
    <div className="tabs">
      {files.map((f) => <button key={f} aria-pressed={f === file} onClick={() => choose(f)}><Icon name="file" />{f}</button>)}
      <span>{change ? `Agent’s edit, attempt ${diff.attempt ?? story.log.filter((e) => e.kind === 'diff' && e.key <= diff.key).length}` : file ? 'The bug. The agent is not told where it is.' : ''}</span>
    </div>
    <div className="code" ref={box} tabIndex="0" role="region" aria-label={file ? `src/${file}` : 'No file open'}>
      <div className="lines">
        {rows.map((r, i) => <Fragment key={i}>
          <div className={`line ${r.kind}`} data-anchor={i === anchor ? '' : undefined}><i>{r.n}</i><i>{r.kind === 'add' ? '+' : r.kind === 'del' ? '−' : ''}</i><code>{colour(r.code).map(([k, text], j) => <span key={j} className={k}>{text}</span>)}{'\n'}</code></div>
          {i === anchor && note && <div className={`note ${note.kind}`} role="status"><Icon name={note.kind === 'good' ? 'ok' : note.kind === 'bad' ? 'bad' : 'alert'} /><p><b>{note.head}</b> {note.text}</p></div>}
        </Fragment>)}
      </div>
    </div>
  </section>;
}

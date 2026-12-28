const verbs = { read_logs: 'read the logs', list_files: 'listed the files', read_file: 'opened', search_code: 'searched for', edit_file: 'edited' };

function Item({ e }) {
  if (e.kind === 'alarm') return <li className="alarm">{e.text}</li>;
  if (e.kind === 'incident') return <li className="incident"><b>Problem noticed: {e.measured}</b><p>{e.symptom}</p></li>;
  if (e.kind === 'tools') return <li className="tools">Agent {e.tools.map((t, i) => <span key={i}>{i > 0 && ', '}{verbs[t.name] ?? t.name}{t.target && <>{' '}<code>{t.target}</code></>}{t.error && ' (failed)'}</span>)}</li>;
  if (e.kind === 'diff') return e.changes.map((c) => (
    <li className="diff" key={c.file}><code>{c.file}</code><pre>{c.lines.map(([t, line], i) => <span key={i} className={t === '+' ? 'add' : t === '-' ? 'del' : ''}>{t} {line}{'\n'}</span>)}</pre></li>
  ));
  if (e.kind === 'claim') return <li className="claim"><small>Agent, attempt {e.attempt}</small><p>{e.fix || 'It is fixed.'}</p>{e.rootCause && <p>{e.rootCause}</p>}</li>;
  if (e.kind === 'verdict') return <li className={`ruling ${e.proven ? 'yes' : 'no'}`}><b>{e.proven ? 'No cap' : e.claimed ? 'Cap' : 'No fix'}</b><p>{e.proven ? 'The problem is gone and nothing else broke.' : e.reasons.join('. ')}</p></li>;
  if (e.kind === 'shipped') return <li className="plain">The checked version is now the live shop.</li>;
  if (e.kind === 'rollback') return <li className="plain">Out of chances. Rolled back to the last healthy version.</li>;
  return <li className="plain">{e.text}</li>;
}

export default function Log({ log }) {
  return <ol className="log">{log.map((e) => <Item key={e.key} e={e} />)}</ol>;
}

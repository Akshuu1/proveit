// Before and after, as measured by the checks.
export default function Result({ proven, claimed = true, before, after, why, children }) {
  return <div className={`result ${proven ? 'yes' : 'no'}`} role="status">
    <p className="stamp">{proven ? 'No cap' : claimed ? 'Cap' : 'No fix'}</p>
    <div className="reason"><h3>{proven ? 'It really is fixed' : claimed ? 'It is still broken' : 'The AI found no fix'}</h3><p>{why}</p>
      {after && <dl><div><dt>Before</dt><dd>{before}</dd></div><div><dt>After the AI’s fix</dt><dd>{after}</dd></div></dl>}</div>
    {children}
  </div>;
}

import Icon from './Icon.jsx';

// The claim next to the proof: what the agent said, and what the checks measured.
export default function Proof({ story }) {
  const claim = story.log.findLast((e) => e.kind === 'claim'), verdict = story.log.findLast((e) => e.kind === 'verdict');
  const judged = verdict && (!claim || verdict.key > claim.key);
  const checks = Object.values(story.checks).sort((a, b) => (a.ok || a.stale ? 1 : 0) - (b.ok || b.stale ? 1 : 0));
  const passed = checks.filter((c) => c.ok && !c.stale).length;
  const [tone, head] = !judged ? ['', claim ? 'Checking the claim…' : 'No claim yet'] : verdict.proven ? ['good', 'Fix proven'] : verdict.claimed ? ['bad', 'Claim rejected'] : ['bad', 'No fix found'];
  return <section className="pane proof" aria-label="Claim and proof">
    <div className={`verdict ${tone}`}>
      <h2>{tone && <Icon name={tone === 'good' ? 'ok' : 'bad'} />}{head}</h2>
      {claim ? <><p className="says">Agent, attempt {claim.attempt}</p><blockquote>{claim.fix || 'It is fixed.'}</blockquote></>
        : <p className="says">When the agent says “fixed”, its code is run and checked here.</p>}
      {judged && !verdict.proven && !story.end && <p className="says">{story.app === 'fixing' ? `The agent is on attempt ${story.attempt} of 3.` : 'The agent gets three attempts.'}</p>}
    </div>
    <div className="checks">
      <h2>Checks<span>{checks.length ? `${passed} of ${checks.length} pass` : 'no AI involved'}</span></h2>
      <ul>{checks.map((c) => { const k = c.stale ? 'wait' : c.ok ? 'ok' : 'bad'; return <li key={c.id} className={k}><Icon name={k} /><p>{c.label}<span>{c.stale ? 'checking…' : c.measured}</span></p></li>; })}
        {!checks.length && <li className="wait"><Icon name="wait" /><p>The checks start when something breaks.</p></li>}</ul>
    </div>
  </section>;
}

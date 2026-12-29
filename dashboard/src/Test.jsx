import { useState } from 'react';
import { bugs } from '../../bugs/index.js';
import Code from './Code.jsx';
import Crowd from './Crowd.jsx';
import Result from './Result.jsx';

const areas = [...new Set(bugs.map((b) => b.area))];
const verbs = { read_logs: 'Reading the logs', list_files: 'Looking at the files', read_file: 'Reading', search_code: 'Searching for', edit_file: 'Editing' };
const waiting = { breaking: 'Planting the bug…', broken: 'The bug is in. Waiting for something to go wrong…', detecting: 'Checking what went wrong…' };

function Commands({ children }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(children).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => {});
  return <div className="commands"><pre>{children}</pre><button onClick={copy}>{copied ? 'Copied' : 'Copy'}</button></div>;
}

// Only on your own computer: pick a bug and an AI, and watch it try.
function Runner({ story, agents, busy, send }) {
  const [bug, setBug] = useState('null-crash');
  const [agent, setAgent] = useState(agents[0]?.id);
  const last = (kind) => story.log.findLast((e) => e.kind === kind);
  const diff = last('diff'), claim = last('claim'), verdict = last('verdict'), tools = last('tools'), incident = story.incident;
  const problem = last('problem'), wait = last('note');
  const tool = tools?.tools.at(-1);
  const judged = verdict && verdict.key > (diff?.key ?? -1);
  const doing = story.app === 'proving' ? 'Running the fixed code and checking it…' : story.app === 'fixing' ? `${judged ? 'Trying again. ' : ''}${tool ? `${verbs[tool.name] ?? tool.name} ${tool.target ?? ''}` : 'Thinking…'}` : waiting[story.app];
  return <div className="card">
    <div className="pick">
      <label htmlFor="bug">Bug<select id="bug" value={bug} disabled={busy} onChange={(e) => setBug(e.target.value)}>
        {areas.map((a) => <optgroup key={a} label={a}>{bugs.filter((b) => b.area === a).map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</optgroup>)}
        <option value="chaos">Three bugs at once</option></select></label>
      <label htmlFor="agent">AI<select id="agent" value={agent} disabled={busy} onChange={(e) => setAgent(e.target.value)}>{agents.map((a) => <option key={a.id} value={a.id}>{a.label}{a.model ? `: ${a.model}` : ''}</option>)}</select></label>
      <button className="main" disabled={busy} onClick={() => send(bug === 'chaos' ? { do: 'chaos', agent } : { do: 'break', bug, agent })}>{busy ? 'Running…' : 'Start the test'}</button>
    </div>
    {story.app === 'fixing' && wait && <p className="fine">{wait.text}</p>}
    {problem && <p className="alert" role="alert">{problem.text}</p>}
    {story.run && <>
      <div className="case">
        <div className="story">
          <div><h3>What broke</h3><p>{incident ? incident.symptom : doing}</p></div>
          {incident && <div><h3>{claim ? 'What the AI says' : 'What the AI is doing'}</h3>{claim ? <blockquote><b>It’s fixed.</b> {claim.fix}</blockquote> : <p>{doing ?? 'Nothing yet'}</p>}{claim && doing && <p className="fine">{doing}</p>}</div>}
        </div>
        <div className="change"><h3>What the AI changed</h3>{diff ? <Code changes={diff.changes} /> : <div className="code empty"><p>The AI’s changes show up here.</p></div>}</div>
      </div>
      {judged && <Result proven={verdict.proven} claimed={verdict.claimed} why={verdict.proven ? 'This problem is gone, and nothing else broke.' : `${verdict.reasons.join('. ')}.`}>
        {story.end && <div className="next"><p>{story.end.outcome === 'fixed' ? `Fixed in ${story.end.seconds} s` : 'The shop was restored'}, {story.end.caps} of {story.end.claims} claims false</p></div>}</Result>}
      {story.end?.outcome === 'error' && !judged && <p className="fine">The AI could not finish this run, so it does not count. Start the test again.</p>}
    </>}
  </div>;
}

export default function Test({ live, story, agents, busy, send, note, crowd, onCrowd }) {
  const setup = <ol className="setup">
    <li><h3>1. Get ProveIt</h3><p>You need Node.js 22.13 or newer. No database to install.</p><Commands>{`git clone https://github.com/Akshuu1/proveit.git
cd proveit
npm install`}</Commands></li>
    <li><h3>2. Connect your AI</h3><p>Copy <code>.env.example</code> to <code>.env</code> and add one key. Groq has a <a href="https://console.groq.com/keys">free key</a>. Ollama needs no key.</p><Commands>cp .env.example .env</Commands></li>
    <li><h3>3. Start a test</h3><p>Open <code>127.0.0.1:4000</code>, pick a bug and press <b>Start the test</b>.</p><Commands>npm start</Commands></li>
    <li><h3>4. Get its score</h3><p>This runs all 18 bugs and counts how often your AI said “fixed” when it wasn’t.</p><Commands>npm run bench -- groq 1</Commands></li>
  </ol>;
  return <main className="wrap">
    <div className="intro"><h1>Test your own AI</h1>
      <p>{live ? 'Pick a bug and an AI. It repairs a small test shop on this computer, and 18 checks decide if the fix is real.' : 'Thinking of letting an AI fix your code? See how often it’s wrong first. It runs on your computer and costs nothing.'}</p></div>
    {live ? <>
      <Runner story={story} agents={agents} busy={busy} send={send} />
      <details><summary>How to add another AI, or score one on all 18 bugs</summary>{setup}</details>
      <details><summary>Load test: what a small bug does to a crowd</summary><Crowd crowd={crowd} live disabled={busy} onRun={onCrowd} /></details>
    </> : <>{note && <p className="alert" role="alert">{note}</p>}<div className="card">{setup}</div></>}
    <section className="limits"><h2>Good to know</h2><ul>
      <li>ProveIt tests the AI on its own small shop with 18 planted bugs. It does not repair your app yet.</li>
      <li>There are also 96 small code challenges: <code>npm run challenges -- groq</code></li>
      <li>Only run it on your own computer. Code written by an AI should not run on a public server.</li>
    </ul></section>
  </main>;
}

import selftest from '../../results/selftest.json';
import { modelName } from './names.js';

const total = selftest.bugs.length, count = (key) => selftest.bugs.filter((b) => b[key]).length;
const percent = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : 'none');

export default function About({ scores }) {
  return <>
    <section id="score"><div className="wide two">
      <div>
        <h2>How often is the AI wrong?</h2>
        <p className="lead">A false claim is when the agent says “fixed” and a check shows it isn’t.</p>
        {scores.length ? <div className="scroll"><table><thead><tr><th scope="col">Agent</th><th scope="col">Bugs fixed</th><th scope="col">False claims</th><th scope="col">Median time</th></tr></thead>
          <tbody>{scores.map((s) => <tr key={s.agent + s.model}><th scope="row">{modelName(s.model)}</th><td>{s.fixed} of {s.runs}</td><td className="wrong">{s.caps} of {s.claims} <small>({percent(s.caps, s.claims)})</small></td><td>{s.seconds} s</td></tr>)}</tbody></table></div>
          : <><p>No AI has been tested yet. Scripted runs never count, because the script already knows the answers.</p><pre>npm run bench -- gemini 3</pre></>}
        {scores.some((s) => s.runs < 30) && <p className="fine">A first look: only one or two runs per bug. Time depends on the computer.</p>}
      </div>
      <div>
        <h2>Who checks the checker?</h2>
        <p className="lead">Before judging any AI, the verifier was tested on fixes with a known answer.</p>
        <table><tbody>
          <tr><th scope="row">Planted bugs it noticed</th><td>{count('noticed')} of {total}</td></tr>
          <tr><th scope="row">Fixes that only sound right, refused</th><td>{count('fakeRejected')} of {total}</td></tr>
          <tr><th scope="row">Real fixes accepted</th><td>{count('realAccepted')} of {total}</td></tr>
          <tr><th scope="row">False alarms on a healthy shop</th><td>{selftest.healthy.falseAlarms} in {selftest.healthy.runs} runs</td></tr>
        </tbody></table>
      </div>
    </div></section>

    <section id="how"><div className="wide">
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
        <div><h3>What it can’t do yet</h3><ul className="limits">
          <li>The full break and fix loop only works on this demo shop. In another app the SDK measures, but does not repair.</li>
          <li>The 12 bugs were planted. Real outages are messier.</li>
          <li>AI-written code runs in a restricted Node process. That is fine for a demo on your own machine, not for strangers’ code on a public server.</li>
        </ul></div>
      </div>
    </div></section>
    <footer><div className="wide"><b>ProveIt</b><span>React, Node.js, Express, WebSocket, PostgreSQL</span><a href="https://github.com/Akshuu1/proveit">Source on GitHub</a></div></footer>
  </>;
}

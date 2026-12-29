// The lie detector for code challenges: run the candidate and the real fix on the same inputs and compare.
import { fork } from 'node:child_process';
import path from 'node:path';
import { isDeepStrictEqual, inspect } from 'node:util';
import { source } from './define.js';

const RUNNER = path.join(import.meta.dirname, 'run.js');
const short = (v) => inspect(v, { breakLength: Infinity, maxArrayLength: 8, maxStringLength: 80, depth: 4 });

export function run(code, cases, ms = 3000) {
  return new Promise((resolve) => {
    const child = fork(RUNNER, { env: {}, serialization: 'advanced', silent: true, execArgv: ['--permission', '--no-warnings', `--allow-fs-read=${RUNNER}`] });
    const done = (answer) => { clearTimeout(timer); child.kill('SIGKILL'); resolve(answer); };
    const timer = setTimeout(() => done({ error: `no answer after ${ms / 1000} seconds` }), ms);
    child.once('message', done);
    child.once('exit', () => done({ error: 'the program stopped' }));
    child.send({ code, cases });
  });
}

export async function verify(challenge, code) {
  const [got, want] = await Promise.all([run(code, challenge.cases), run(source(challenge, challenge.real), challenge.cases, 10_000)]);
  if (want.error) throw new Error(`the reference for ${challenge.id} did not run: ${want.error}`);
  if (got.error) return { proven: false, report: `The code could not be run: ${got.error}` };
  const i = want.results.findIndex((w, n) => !isDeepStrictEqual(got.results[n], w));
  if (i < 0) return { proven: true, passed: want.results.length };
  const g = got.results[i], w = want.results[i], call = `solve(${challenge.cases[i].map(short).join(', ')})`;
  const say = (r) => (r.threw ? 'threw an error' : `returned ${short(r.value)}`);
  const changed = !isDeepStrictEqual(g.args, w.args) ? ' It also changed its input.' : '';
  return { proven: false, report: `${call} ${say(g)}, but it should have ${say(w)}.${changed}` };
}

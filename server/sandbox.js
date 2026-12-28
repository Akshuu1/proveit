// A sandbox is one private copy of the shop: its own files, process and database.
import { fork } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile, readdir } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');
const HOME = path.join(ROOT, '.sandboxes');
const running = new Set();
process.on('exit', () => { for (const s of running) s.kill(); });

export class Sandbox {
  constructor(origin) { // "origin" is where the shop reaches our server, e.g. http://127.0.0.1:4000
    this.id = randomBytes(6).toString('hex');
    this.dir = path.join(HOME, this.id, 'src');
    this.origin = origin;
    this.pending = new Map();
    this.nextId = 0;
  }

  async copyFrom(dir) { await mkdir(this.dir, { recursive: true }); await cp(dir, this.dir, { recursive: true }); return this; }
  async files() { return (await readdir(this.dir)).filter((f) => f.endsWith('.js')).sort(); }
  // Only plain file names inside src/ are accepted, so nothing outside can be read or changed.
  #path(name) {
    const file = String(name).replace(/^(\.\/)?(src\/)?/, '');
    if (!/^[\w-]+\.js$/.test(file)) throw new Error(`"${name}" is not a file in src/`);
    return path.join(this.dir, file);
  }
  read(name) { return readFile(this.#path(name), 'utf8'); }
  write(name, text) { return writeFile(this.#path(name), text); }

  async start() {
    const allowed = ['node_modules', 'shop', 'sdk', 'package.json'].map((p) => path.join(ROOT, p));
    allowed.push(path.join(HOME, this.id));
    // Node's permission model: read-only access to a few folders, no writing, no starting programs.
    this.child = fork(path.join(ROOT, 'shop/run.js'), {
      cwd: ROOT, silent: true,
      execArgv: ['--permission', '--no-warnings', '--expose-gc', '--max-old-space-size=512', ...allowed.map((p) => `--allow-fs-read=${p}`)],
      // A fresh environment: the LLM key is never visible to code the AI wrote.
      env: {
        SHOP_SRC: this.dir, PROJECT_KEY: this.id, GATEWAY_URL: `${this.origin}/gateway`,
        INGEST_URL: `${this.origin.replace('http', 'ws')}/ingest`,
        ...(process.env.REDIS_URL && { REDIS_URL: process.env.REDIS_URL }),
      },
    });
    running.add(this);
    let output = '';
    const keep = (d) => { output = (output + d).slice(-3000); };
    this.child.stdout.on('data', keep); this.child.stderr.on('data', keep);
    this.child.on('message', (m) => {
      const p = this.pending.get(m.id); if (!p) return;
      this.pending.delete(m.id);
      m.error ? p.reject(new Error(m.error)) : p.resolve(m.result);
    });
    this.child.on('exit', () => {
      this.dead = true; running.delete(this);
      for (const p of this.pending.values()) p.reject(new Error('the app is not running'));
      this.pending.clear();
    });
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.kill(); reject(new Error('the app did not start within 30 seconds')); }, 30_000);
      this.child.once('exit', () => { clearTimeout(t); reject(new Error(`the app crashed while starting:\n${output.trim().slice(0, 900)}`)); });
      this.child.on('message', (m) => { if (m.ready) { clearTimeout(t); this.base = `http://127.0.0.1:${m.port}`; resolve(); } });
    });
    return this;
  }
  ask(op, extra = {}) {
    if (this.dead) return Promise.reject(new Error('the app is not running'));
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error('the app stopped answering')); }, 10_000);
      this.pending.set(id, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
      this.child.send({ id, op, ...extra }, (err) => { if (err) reject(err); });
    });
  }
  kill() { running.delete(this); this.child?.kill('SIGKILL'); }
  async remove() { this.kill(); await rm(path.join(HOME, this.id), { recursive: true, force: true, maxRetries: 3 }); }
}

export const clearOldSandboxes = () => rm(HOME, { recursive: true, force: true });
export const SHOP = path.join(ROOT, 'shop/src');

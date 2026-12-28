// Ties everything together: web pages, the SDK's incoming reports, and one Engine per visitor.
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { bugs, findBug } from '../bugs/index.js';
import { Engine, agents, chaosPick } from './engine.js';
import { Gateway } from './gateway.js';
import { ROOT } from './sandbox.js';
import { save, scores } from './scores.js';

export async function startServer({ port = 4000, host = '127.0.0.1', maxVisitors = 3, pace } = {}) {
  const gateway = new Gateway(), hub = new Map(), visitors = new Set();
  const app = express();
  app.post('/gateway/{*path}', express.json(), (req, res) => { req.params.path = req.params.path.join('/'); gateway.handler(req, res); });
  app.get('/api/info', async (req, res) => res.json({ agents: agents(), scores: await scores() }));
  app.use('/results', express.static(path.join(ROOT, 'results'), { index: false, extensions: false }));
  app.use(express.static(path.join(ROOT, 'dashboard/dist')));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/ingest') return wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => {});
      ws.on('message', (m) => { try { hub.get(url.searchParams.get('key'))?.(JSON.parse(m)); } catch {} });
    });
    // Other websites open in the same browser must not be able to drive this one.
    const origin = req.headers.origin;
    if (url.pathname !== '/live' || (origin && new URL(origin).host !== req.headers.host)) return socket.destroy();
    wss.handleUpgrade(req, socket, head, visitor);
  });

  async function visitor(ws) {
    const send = (e) => { if (ws.readyState === 1) ws.send(JSON.stringify(e)); };
    if (visitors.size >= maxVisitors) { send({ type: 'full' }); return ws.close(); }
    const engine = new Engine({ origin, gateway, hub, emit: send, pace });
    visitors.add(engine);
    let idle; const awake = () => { clearTimeout(idle); idle = setTimeout(() => ws.close(4000, 'idle'), 15 * 60_000); }; awake();
    ws.on('error', () => {});
    ws.on('close', () => { clearTimeout(idle); visitors.delete(engine); engine.close(); });
    ws.on('message', async (raw) => {
      awake();
      try {
        const m = JSON.parse(raw);
        if (engine.busy || !engine.live) return;
        if (m.do === 'break' || m.do === 'chaos') {
          const ids = m.do === 'chaos' ? chaosPick() : [findBug(m.bug)?.id ?? bugs[Math.floor(Math.random() * bugs.length)].id];
          const record = await engine.run(ids, String(m.agent));
          if (!engine.closed) { await save(record); send({ type: 'scores', scores: await scores() }); }
        }
        if (m.do === 'crowd') await engine.crowdTest();
      } catch (err) { send({ type: 'problem', text: err.message }); }
    });
    try { await engine.open(); } catch (err) { send({ type: 'problem', text: err.message }); }
  }

  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, gateway, hub, async close() { await Promise.all([...visitors].map((e) => e.close())); wss.clients.forEach((c) => c.terminate()); server.close(); } };
}

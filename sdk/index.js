// ProveIt SDK: a small package that watches an Express app and streams what it sees.
//
//   const monitor = start({ url: 'ws://localhost:4000/ingest', key: 'my-app' });
//   app.use(monitor.middleware);      // first
//   app.use(monitor.errorHandler);    // after your routes
//
// Rule number one: whatever happens in here, the app must keep working.
import { AsyncLocalStorage } from 'node:async_hooks';
import WebSocket from 'ws';

const MAX_QUEUE = 60; // about one minute of reports while the server is away

export function redact(text) {
  return String(text)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/\b\d(?:[ -]?\d){12,18}\b/g, '[card]')
    .replace(/\b(bearer|token|password|secret|api[_-]?key)\b(["'\s:=]+)[^\s"',}]+/gi, '$1$2[hidden]');
}

export function start({ url, key, everyMs = 1000 }) {
  const requests = new AsyncLocalStorage();
  let routes = {}, errors = [], queue = [], socket = null, retry = 0, stopped = false, reconnect;

  function connect() {
    if (stopped || !url) return;
    try {
      socket = new WebSocket(`${url}?key=${encodeURIComponent(key)}`);
      socket.on('open', () => { retry = 0; flush(); });
      socket.on('error', () => {}); // 'close' always follows
      socket.on('close', () => {
        socket = null;
        if (stopped) return;
        reconnect = setTimeout(connect, Math.min(30_000, 500 * 2 ** retry++));
        reconnect.unref();
      });
    } catch { /* never hurt the app */ }
  }
  function flush() {
    while (queue.length && socket?.readyState === WebSocket.OPEN) socket.send(queue.shift());
  }

  const timer = setInterval(() => {
    // Sent even when nothing happened: a missing report is how the server knows the app is down.
    queue.push(JSON.stringify({ at: Date.now(), heapMB: process.memoryUsage().heapUsed / 1e6, routes, errors }));
    if (queue.length > MAX_QUEUE) queue.shift();
    routes = {}; errors = [];
    flush();
  }, everyMs);
  timer.unref();
  connect();

  return {
    middleware(req, res, next) {
      const seen = { queries: 0, dbMs: 0 }, began = performance.now();
      const writeHead = res.writeHead;
      res.writeHead = function (...args) {
        try { res.setHeader('server-timing', `db;dur=${seen.dbMs.toFixed(1)};desc="${seen.queries}"`); } catch {}
        return writeHead.apply(this, args);
      };
      res.on('finish', () => {
        const name = `${req.method} ${req.route?.path ?? req.path}`;
        const r = (routes[name] ??= { n: 0, errors: 0, ms: [], queries: 0 });
        r.n++;
        if (res.statusCode >= 500) r.errors++;
        if (r.ms.length < 200) r.ms.push(Math.round((performance.now() - began) * 10) / 10);
        r.queries = Math.max(r.queries, seen.queries);
      });
      requests.run(seen, next);
    },
    errorHandler(err, req, res, next) {
      if (errors.length < 10 && !(err.status < 500)) {
        const where = String(err.stack).split('\n').find((l) => l.includes('/src/'))?.match(/src\/[\w.]+:\d+/)?.[0];
        errors.push({ route: `${req.method} ${req.route?.path ?? req.path}`, message: redact(err.message).slice(0, 300), where });
      }
      next(err);
    },
    query(ms) { const seen = requests.getStore(); if (seen) { seen.queries++; seen.dbMs += ms; } },
    stop() { stopped = true; clearInterval(timer); clearTimeout(reconnect); socket?.close(); },
  };
}

# ProveIt

**A lie detector for AI bug fixes.** Break a small online shop, let an agent fix it, and let a verifier with no AI in it decide whether the fix is real.

## Run it

You need Node.js 22.13 or newer. Nothing else.

```bash
npm install
npm start
```

Open http://127.0.0.1:4000. Without a key you get two scripted stand-ins that already know the answers. They show how the system works, not how good an AI is.

## Use a real AI for free

1. Copy `.env.example` to `.env` and add a key from Google AI Studio or Groq, or install Ollama and use no key at all.
2. `npm run models` lists the models you can use. Put one in `.env`. It must support tools.
3. `npm run bench -- gemini 3` lets it try every bug three times. The results appear under Scores.

Free tiers have daily limits that change. Do not add a card and you cannot be billed.

## How it works

```
shop + SDK  --WebSocket-->  monitor (rules)  -->  agent (LLM)  -->  verifier (12 checks)
                                                      ^                 |        |
                                                      +---- rejected ---+     proven: goes live
                                                       (3 tries, then rollback)
```

| Folder | What it does |
|---|---|
| `shop/` | The shop: Express and PostgreSQL (PGlite, runs inside Node) |
| `sdk/` | Watches an Express app and streams what it sees |
| `server/` | One private shop per visitor, monitoring, crowd test, design advice |
| `agent/` | The AI loop, its tools and the free providers |
| `verifier/` | The lie detector |
| `bugs/` | The 12 bugs, each with a fake fix and a real one |
| `dashboard/` | React page, live or replay |

## Commands

| Command | What it does |
|---|---|
| `npm test` | Tests for the agent loop, sandbox, SDK and advice |
| `npm run selftest` | Tests the lie detector: 12 bugs, 12 fake fixes, 12 real fixes, healthy shops |
| `npm run bench -- <agent> [times] [bug]` | Measures how often an AI's claim is false |
| `npm run record -- <agent>` | Records runs for the public replay page |

## Limits

- The break and fix loop only works on this shop. In another app the SDK only measures.
- The bugs were planted by hand, and the verifier knows what a healthy shop looks like. Real outages are messier.
- Code written by the AI runs under Node's permission model: it cannot read other files, write, or start programs. It can still use the network, so do not run this as a public live server. Publish the replay page instead.
- Database time is simulated with a 1 ms trip per query, because PGlite has no network in between.

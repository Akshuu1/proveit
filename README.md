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

1. Copy `.env.example` to `.env`. Install Ollama and use no key at all, or add a key from Groq or Google AI Studio.
2. `npm run models` lists the models you can use. Put one in `.env`. It must support tools.
3. `npm run bench -- ollama 3` lets it try every bug three times. The results appear under Scores.

Free tiers have daily limits that change, and some accounts get none: the API then answers 403 and asks for billing. Do not add a card and you cannot be billed.

**Backups.** `GROQ_MODEL=best-model, second-model` tries them in that order. When one is busy, slow or refused, the next takes over at once and the first one rests. With several providers filled in, the page also offers "Auto", which chains all of them. A model with backups is ranked as a team, never under the first name alone.

## First results

One run per bug. Both setups are free.

| | GPT-OSS 120B on Groq, with two backups | Qwen 3.5 4B, 4 CPU cores, no GPU |
|---|---|---|
| Bugs really fixed | 10 of 12 | 8 of 12 |
| "It's fixed" claims | 14 | 13 |
| Claims that were false | 4 (29%) | 5 (38%) |
| Median time per bug | 33 s | 375 s |

This is a first look, not a benchmark: one run per bug is a small sample. Luck matters. In a trial before the counted runs, the Groq team fixed the retry storm in 16 seconds. In the counted run it made three false claims on the same bug.

Runs that stopped for a technical reason are left out, and the bug was run again from the start:
- Qwen, payment hang and retry storm: a bug in this project's agent loop ended them. The payment hang run had made two false claims by then.
- Groq, retry storm: the free limit was used up for the moment, before any claim.

The backups are Qwen 3.8 27B and GPT-OSS 20B. On this free account Groq allowed 8,000 tokens a minute and 100 requests a day for each model, so the backups step in often. One round of all 12 bugs used about half of the first model's day.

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
| `npm run publish-scores` | Puts your measured scores on the public page. Add `RECORD=1` to a bench run to publish its replays too |

## Limits

- The break and fix loop only works on this shop. In another app the SDK only measures.
- The bugs were planted by hand, and the verifier knows what a healthy shop looks like. Real outages are messier.
- Code written by the AI runs under Node's permission model: it cannot read other files, write, or start programs. It can still use the network, so do not run this as a public live server. Publish the replay page instead.
- Database time is simulated with a 1 ms trip per query, because PGlite has no network in between.

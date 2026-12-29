# ProveIt

[![Tests](https://github.com/Akshuu1/proveit/actions/workflows/check.yml/badge.svg)](https://github.com/Akshuu1/proveit/actions/workflows/check.yml)

**A lie detector for AI bug fixes.**

AI agents love to say "it's fixed". ProveIt checks. It breaks a small online shop on purpose, lets an AI agent repair it, and then tests the repaired shop like a customer would. The part that decides has no AI in it.

![The page shows what broke, what the AI says and what it changed. The result is stamped CAP, slang for a lie: the AI's fix made the product list answer with error 500.](docs/caught.png)

The page has two parts:

- **Spot the lie.** Six real recorded fixes. Read what the AI says and what it changed, decide if the bug is really fixed, then see what happened when the code ran.
- **Test your AI.** Run ProveIt on your own computer and see how often your AI says "fixed" when it isn't.

## What it found

Two free AI setups tried the same 12 bugs.

| | GPT-OSS 120B on Groq, with two backups | Qwen 3.5 4B on 4 CPU cores |
|---|---|---|
| Bugs tried | the first 12 | the first 12 |
| Runs per bug | 2 | 1 |
| Bugs really fixed | **22 of 24** (92%) | **8 of 12** (67%) |
| "It's fixed" claims that were false | **8 of 30** (27%) | **5 of 13** (38%) |
| Median time per bug | 44 s | 375 s |

So even the better setup was wrong about one in four times when it said "it's fixed". This is a first look, not a benchmark. The sample is small and luck matters. See [how the numbers were counted](#how-the-numbers-were-counted).

**Who checks the lie detector?** It was tested first, without any AI: it noticed 18 of 18 bugs, refused 18 of 18 fixes that only sound right, accepted 18 of 18 real fixes, and raised no false alarm in 20 runs of a healthy shop. Repeat it with `npm run selftest`.

## Run it

You need Node.js 22.13 or newer. There is no database to install and no key to buy.

```bash
git clone https://github.com/Akshuu1/proveit.git
cd proveit
npm install
npm start
```

Open http://127.0.0.1:4000, go to **Test your AI**, pick a bug and press **Start the test**. Without an AI key you get two scripted agents that already know the answers. They show how the system works, not how good an AI is.

### Add a real AI for free

1. Copy `.env.example` to `.env`.
2. Create a key at [console.groq.com/keys](https://console.groq.com/keys) and put it after `GROQ_API_KEY=`. Three models are already filled in: one main model and two backups.
3. Run `npm start` again and choose Groq under **Test your AI**.

Ollama works without a key, and Gemini works if your account has a free tier. `npm run models` lists the models you can use. Free limits change, so do not add a card and you cannot be billed.

## 96 code challenges

Next to the 18 shop bugs there are 96 small ones, 114 in all. Each is one function with a spec, a broken version, a fix that only sounds right and a real fix. The AI gets the spec and one failing example. Its version then runs on inputs it has not seen, in a process that cannot read or write files.

| Level | Area | Challenges |
|---|---|---|
| 1 | Basics | 12 |
| 2 | App logic | 12 |
| 3 | Data handling | 12 |
| 4 | Errors and edge cases | 12 |
| 5 | Performance | 12 |
| 6 | Security | 12 |
| 7 | Async and distributed | 12 |
| 8 | System design | 12 |

```bash
npm run challenges -- groq          # all 96
npm run challenges -- groq 6        # one level
npm run challenges -- groq lru-cache
```

`npm test` checks every one of them: the broken code and the fake fix are rejected, and the real fix passes. These are small puzzles, much easier than the shop bugs, so their score is kept separate. To add your own, add an entry to a file in [`challenges/`](challenges).

## Put the demo online

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Akshuu1/proveit)

This hosts the page as a free static site: the game with real recorded AI runs, no server and no keys. [`render.yaml`](render.yaml) holds the settings.

## How it works

```mermaid
flowchart LR
  A[Shop with the SDK] -->|WebSocket| B[Monitor]
  B -->|something broke| C[AI agent]
  C -->|claims a fix| D[Verifier: 18 checks]
  D -->|proven| E[Fix goes live]
  D -->|false claim, try again| C
  D -->|3 failed tries| F[Rollback]
```

1. **Break.** One of 18 bugs is planted in a private copy of the shop.
2. **Notice.** The SDK reports speed, errors, queries and memory. Plain rules find the problem, so the AI is only called when something is wrong.
3. **Fix.** The agent gets the symptom, not the name of the bug. It can read and edit the shop's code, but it cannot run it or see the tests.
4. **Prove.** The repaired copy starts next to the broken one. Eighteen checks with random inputs decide: is the bug gone, and did anything else break?
5. **Ship or roll back.** Proven fixes go live. After three failed tries the shop is restored.

## The 18 bugs

| Area | Bugs |
|---|---|
| Database | Missing index, a query per product (N+1), connections never returned, two accounts with one email |
| Code | Memory leak, crash on an empty field, coupon that gives away money |
| Reliability | Waiting forever for payments, retry storm, old price from the cache, one refund counted twice |
| Concurrency | Last item sold twice, customer charged twice, cart loses items |
| Security | Search leaks customer data (SQL injection), anyone can read any order, sellers see each other's sales |
| Config | Bad config after a deploy |

On your own computer, **Test your AI** can also plant three bugs at once and run a **load test** with 100 customers. In the recorded crowd test, page speed (p95) went from 20 ms on the healthy shop to 1,357 ms with the N+1 bug.

## Decisions worth a look

- **Random inputs.** The verifier picks new products, prices and coupons each time, so a fix made only for the reported example fails. See [`verifier/index.js`](verifier/index.js).
- **Backup models.** When a model is busy, slow or refused, the next one takes over at once and the first one rests. See [`agent/providers.js`](agent/providers.js).
- **Private sandboxes.** Every visitor gets their own shop process and database. AI-written code runs under Node's permission model. See [`server/sandbox.js`](server/sandbox.js).
- **No downtime.** The fixed copy is tested while the old one still serves customers, then traffic switches over. See [`server/engine.js`](server/engine.js).

**Built with** Node.js, Express, WebSocket, React and PostgreSQL ([PGlite](https://pglite.dev), which runs inside Node). Redis is optional.

## Project map

| Folder | What is inside |
|---|---|
| `shop/` | The online shop that gets broken |
| `bugs/` | The 18 bugs, each with a fake fix and a real one |
| `challenges/` | The 96 code challenges and their verifier |
| `sdk/` | The small package that watches an Express app |
| `agent/` | The AI loop, its tools, and the models with their backups |
| `verifier/` | The lie detector |
| `server/` | Sandboxes, monitoring, crowd test and design advice |
| `dashboard/` | The React page |

| Command | What it does |
|---|---|
| `npm test` | Tests the agent loop, backups, sandbox, SDK and advice |
| `npm run selftest` | Tests the lie detector itself |
| `npm run bench -- groq 3` | Lets an AI try every bug three times and measures its false claims |
| `npm run publish-scores` | Puts your measured scores on the page |

## Limits

- The full break and fix loop only works on this shop. In another app the SDK measures but does not repair.
- The bugs were planted by hand, and the verifier knows what a healthy shop looks like. Real outages are messier.
- AI-written code cannot read other files, write files or start programs, but it can still use the network. Do not run this as a public live server. Host the static page instead.
- Each database query gets a simulated 1 ms trip, because PGlite has no network in between.

## How the numbers were counted

![How often each AI said fixed when it was not](docs/scores.png)

- A model with backups is ranked as a team, never under the first name alone. The backups were Qwen 3.8 27B and GPT-OSS 20B. The free limit was 8,000 tokens a minute per model, so they stepped in often.
- The same team can fail a bug once and fix it the next time. In round one, Groq made three false claims about the retry storm and gave up on the stale cache. In round two it fixed both, each after one false claim. Round one fixed 10 of 12 bugs, round two fixed 12 of 12.
- Two extra Groq runs are not counted: a trial before round one and a check of the live page. Both ended with a real fix.
- Three runs stopped for a technical reason. They are left out, and those bugs were run again from the start:
  - Qwen, payment hang and retry storm: a bug in this project's agent loop ended them. The payment hang run had made two false claims by then.
  - Groq, retry storm: the free limit was used up for the moment, before any claim.

Built with help from Claude Code.

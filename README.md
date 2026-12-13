<div align="center">
  <img src="docs/banner.svg" alt="padho — free courses, roz apne aap" width="920" />

  <p><b>An autonomous free-course scout.</b> Open the page and it runs itself: four live sources are scanned, paid items are filtered out, the best eight are ranked for your profile, and every pick ships with a Hinglish three-line reason — streamed into a live console.</p>

  <p>
    <a href="https://github.com/ramparolkar29/padho/actions/workflows/ci.yml"><img src="https://github.com/ramparolkar29/padho/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
    <img src="https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/React-19-087ea4?logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
    <a href="https://padho-chi.vercel.app"><img src="https://img.shields.io/badge/live-padho--chi.vercel.app-e0613e?logo=vercel&logoColor=white" alt="Live" /></a>
    <img src="https://img.shields.io/badge/Gemini-summaries-4285f4?logo=google&logoColor=white" alt="Gemini" />
    <img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="MIT License" />
  </p>

  <p>
    <a href="https://padho-chi.vercel.app"><b>Live demo</b></a> &nbsp;·&nbsp;
    <a href="https://github.com/ramparolkar29/padho/issues/new">Report a bug</a> &nbsp;·&nbsp;
    <a href="https://github.com/ramparolkar29/padho/issues/new">Request a feature</a>
  </p>
</div>

![padho landing page](docs/screenshots/landing.png)

## Why padho

Learning content is scattered across a dozen platforms, half of it paid, and none of it personalized. padho is a small autonomous agent that does one job well: find the free stuff worth your time and hand it over with a reason.

| | |
|---|---|
| **Autonomous scout** | The pipeline starts the moment the page loads — no buttons required. Every stage streams into a terminal-style console over SSE. |
| **Four real sources** | Dev.to API, Microsoft Learn catalog, Hugging Face, and freeCodeCamp RSS. Live fetch only — a dead source degrades gracefully, never into fake data. |
| **Free-only + deduped** | Paid items are dropped and duplicates collapsed before ranking (~118 scanned → 8 picks). |
| **Profile ranking** | Learn-intent scoring tuned for an AI/ML builder profile; the top eight by match score make the feed. |
| **Hinglish why-lines** | Gemini writes a ≤45-word reason plus a practical tip per pick, using fetched facts only. Falls back to a template if the model is unavailable. |
| **Certification library** | Owner-added cert links are enriched server-side (page fetch + Gemini: title, summary, tags, domain, level) and published with domain filters. |
| **Daily digest** | A 9:00 AM IST cron emails the picks and skips any URL already sent in the previous digest. |
| **Hidden owner panel** | Secret path, SHA-256 key check, HttpOnly cookie, per-IP login rate limiting. `/owner` is a 404 for everyone else. |
| **Cinematic intro** | A one-time launch reel — wide on desktop, portrait on mobile, muted-until-tap, skippable, replayable with `?intro=1`. |

## How it works

![architecture](docs/architecture.svg)

1. **Scouts** fetch four public catalogs in parallel (direct APIs and RSS).
2. **Free filter** keeps 100% free items, removes duplicates, and drops URLs sent in the previous digest.
3. **Ranker** scores the pool against a learn-intent profile and keeps the top eight.
4. **Writer** asks Gemini for a short Hinglish reason and a practical tip per pick — from fetched facts only.
5. **Approval desk** renders the cards; each pick can be added to a local plan with one tap.
6. **Deliver** streams everything to the public feed. The private digest path is separate: the owner panel can send it on demand, and a Vercel cron sends it daily at 9 AM IST.

![picks feed](docs/screenshots/picks.png)

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, Route Handlers, streaming SSE) |
| UI | React 19 + TypeScript, hand-rolled CSS — no UI framework |
| Type | Space Grotesk + JetBrains Mono via `next/font` |
| AI | Google Gemini (`generateContent`, JSON response mode) for summaries and cert enrichment |
| Email | Resend |
| Persistence | Local JSON in dev, Upstash Redis in production (optional) |
| Hosting | Vercel — serverless functions, CDN, cron |
| Security | CSP, HSTS, frame-deny, nosniff, referrer and permissions policies |

## Getting started

**Prerequisites:** Node.js 20+ and npm.

```bash
git clone https://github.com/ramparolkar29/padho.git
cd padho
npm ci
cp .env.example .env.local   # fill in the values
npm run dev -- -p 3111
```

Open [http://localhost:3111](http://localhost:3111). The scout runs automatically and streams results into the console.

The owner panel lives at your own secret slug: set `OWNER_PATH` and `OWNER_KEY` in `.env.local`, then open `http://localhost:3111/<OWNER_PATH>`.

## Configuration

Everything is configured through the environment — [`.env.example`](.env.example) carries the placeholders.

<details>
<summary><b>Environment variables</b> — click to expand</summary>

| Variable | Required | Used for |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Hinglish summaries and cert enrichment |
| `GEMINI_MODEL` | Optional | Model override |
| `RESEND_API_KEY` | Digest only | Sending the email digest |
| `MAIL_TO` | Digest only | Private digest recipient |
| `MAIL_FROM` | Optional | Verified sender; defaults to `padho <onboarding@resend.dev>` |
| `CRON_SECRET` | Deploy | Bearer auth for the daily cron call to `/api/digest` |
| `OWNER_PATH` | Yes | Secret URL slug for the owner panel |
| `OWNER_KEY` | Yes | Owner login key (hashed, never stored in plain text) |
| `NEXT_PUBLIC_SITE_URL` | Deploy | Absolute links inside the digest email |
| `UPSTASH_REDIS_REST_URL` | Production | Persistent cert library and digest history |
| `UPSTASH_REDIS_REST_TOKEN` | Production | Same as above |

</details>

## Deploying

Ships on Vercel: serverless functions, CDN caching and a daily cron.

<details>
<summary><b>Deploy on Vercel</b> — env, cron and persistence</summary>

1. Import the repository on [Vercel](https://vercel.com/new) and add the environment variables above.
2. The daily cron is declared in `vercel.json` (`30 3 * * *` — 03:30 UTC, 9:00 AM IST) and authenticates with `CRON_SECRET`.
3. Vercel's filesystem is read-only, so add Upstash Redis for the cert library and digest history. Without it, the app still serves the feed and sends digests, but owner writes and the repeat-skip check won't persist.
4. On Resend's free plan without a verified domain, `MAIL_TO` must be the account's own address.
5. Security headers are applied by `next.config.mjs` in production builds — no extra configuration needed.

</details>

## Project structure

<details>
<summary><b>Folder layout</b> — click to expand</summary>

```
app/
  api/
    scout/route.ts          # SSE pipeline stream
    certs/route.ts          # public list + owner add/remove
    digest/route.ts         # owner/cron email trigger
    owner/login/route.ts    # key -> signed cookie, rate limited
  owner/                    # gate, panel, add cert, send digest
  ScoutBoard.tsx            # live console + picks feed
  CertsSection.tsx          # public filtered cert grid
components/                 # boot screen, intro reel, crab, cursor, dot field
lib/
  sources.ts                # four live source fetchers
  collect.ts / scout.ts     # fetch -> filter -> rank pipeline
  writer.ts                 # Gemini summaries (template fallback)
  certs.ts                  # cert store + page fetch + enrichment
  digest.ts / mail.ts       # digest builder, Resend sender
  history.ts                # sent-URL history (Upstash or local)
  owner.ts                  # token and cookie helpers
middleware.ts               # secret-path rewrite, /owner 404, noindex
docs/                       # banner, architecture, screenshots
vercel.json                 # daily cron
```

</details>

## Security

- **No secrets in the repository.** Everything is read from the environment; `.env.example` carries placeholders only.
- **Owner panel** sits behind a secret slug, a timing-safe key check, an HttpOnly cookie and a login rate limit — `/owner` is always a 404.
- **Digest endpoint** requires the owner cookie or a `CRON_SECRET` bearer token, plus a same-origin check on POST.
- **Production headers** include CSP, HSTS, `frame-ancestors 'none'`, `nosniff`, and strict referrer / permissions policies.

<details>
<summary><b>Full security notes</b> — click to expand</summary>

- Owner access uses a timing-safe SHA-256 token comparison and a 5-attempt / 10-minute lockout per IP.
- The real panel sits behind a secret slug and is marked `X-Robots-Tag: noindex`.
- Cert enrichment fetches block localhost and private network ranges and time out after 12 seconds.
- Failures return calm error states; internals and credentials are never echoed to the client.

</details>

## Limitations

- Without Upstash, persistence falls back to the local filesystem — fine in development, not on serverless.
- Resend's free tier can only deliver to its own verified address.
- Upstream sources change without notice; the pipeline is built to fail calmly and keep serving the last good state.

## License

MIT — see [LICENSE](LICENSE). Use it, fork it, build on it; just keep the copyright notice and license text with copies.

# Notebook Lab: learn how AI works by building it, in the browser

Notebook Lab teaches how AI works in two ways.

- **Lessons anybody can take on their own** (`/learn`). Short interactive lessons in real Python: the learner writes the tokenizer, the softmax, the sampling and the attention a few lines at a time, and every step is checked as they go. Free, no account needed. Ten lessons so far.
- **Notebooks for a course.** A teacher sets an assignment as an ordinary `.ipynb` notebook (speech to text, text to speech, language models, the transformer, diffusion), students do it **in the browser** and submit, and the teacher sees and grades the submissions.

Python runs in the learner's tab, models run on the learner's own graphics card, and the server only stores data: accounts, progress in the lessons, courses, notebooks, submissions and grades. It never runs anybody's code.

**Status.** The notebook engine was the first stage (the "prototype"); the second added accounts, courses, assignments and submissions; this one adds the lessons ([what they are](#the-lessons), [what is still to come](#next-steps)). Everything described here was tested where it was built, including the API on a local copy of the Cloudflare runtime, but the site has **not been deployed yet** and the model paths have **not been run on a real laptop** yet. Both lists are below: [deployment](#deployment-for-the-owner) and the [laptop checklist](#test-checklist-for-a-real-laptop).

## What it is

- **Lessons** at `/learn` and `/lesson/<name>`. A lesson is an introduction and four to six steps. A step explains one idea and has a few lines of Python with a gap (`...`) to fill in. "Run" (or Shift+Enter) runs the code in the tab and then checks it. A wrong answer gets a sentence that says what is off, not a stack trace; a mistake that stops Python shows the traceback. Each step has hints, one at a time, and the answer on request. A step that passes is done and the next one appears; after the last one comes a recap and the next lesson. The course page at `/learn` is laid out like the course page of Cell by Cell: a ring with how much is done and a button to continue, then each track with its drawing and its own progress bar, and the lessons as cards with their level and ideas. A lesson has a bar for its steps, and the steps hang on a line of numbers that turn into ticks. Progress (the steps done and the code typed) is kept in the browser, so a reload or a closed tab loses nothing ([the lessons](#the-lessons)).
- **A notebook page.** Code cells (CodeMirror 6, Python highlighting) and Markdown cells (with formulas). Run a cell with Shift+Enter or Ctrl+Enter, run all, add, delete, move and convert cells, clear outputs, restart. Outputs stream while a cell runs: text, errors with tracebacks, the value of the last line, HTML, images, audio players, tables.
- **Real `.ipynb` files.** Open one from disk (button or drag and drop), download it again as nbformat 4.5. Cell ids, tags, unknown metadata, attachments and outputs survive the round trip, so the files open in Jupyter and Colab.
- **Python in a Web Worker** (Pyodide). A long computation never freezes the page; "Restart" terminates the worker and starts a new one.
- **`lab`**, a small Python package that connects notebooks to what only the browser can do: models on the graphics card through Transformers.js, audio decoding and recording, rich outputs, and models hosted by Hugging Face with the student's own token.
- **Check cells.** A code cell with the tag `check` shows *Check passed* or *Check failed* after it runs, and the page counts them.
- **The playground** at `/playground`. Without an account the app is the notebook page with six sample notebooks, saved in the browser only. On a deployment without a database this is all there is of the app. `/playground?sample=03-llm-tokens-and-sampling` opens one of the samples (the name is checked against the list).
- **A landing page** at `/`: what the product is, the ten lessons by track with a link to each, the six sample notebooks, how it works for a teacher, plain facts and the limits. It is a document of its own with its content in the HTML, readable without JavaScript, and it loads none of the app ([the landing page and the look](#the-landing-page-and-the-look)).

With an account:

- **Progress that follows you.** The progress in the lessons is saved to the account and merged with what other devices saved, so a lesson started on one computer continues on another. What somebody did before signing up joins their new account. Signing out takes the progress out of the browser.
- **Accounts.** Email, password and name; a role chosen at sign-up (teacher or student) that only decides which part of "My courses" comes first. Sign in and out, change name and password, delete the account, reset a forgotten password. No email verification.
- **Courses.** A teacher creates a course and gets a join code (8 characters without look-alikes such as 0/O and 1/I/L). The code can be replaced and joining switched off. The teacher sees the roster (name, email, date joined), can remove a student, archive or delete the course. A student joins with the code and can leave. Anybody can teach some courses and be a student in others: what a person may do is decided per course, never by the role.
- **Assignments.** Made from a notebook: an uploaded `.ipynb`, a sample, the notebook open in the playground, or an empty one. Title, instructions (Markdown, sanitized), due date and time (stored as UTC, shown in local time), points. States: *draft* (invisible to students), *published*, *closed* (no more submissions; can be opened again). The starter can be edited in the normal editor before publishing; replacing it afterwards reaches only students who have not opened the assignment yet. Students only ever receive the starter.
- **Student work.** Opening an assignment makes the student's own copy. It is saved on the server while they type (with a visible state) and in the browser, so that work survives a closed tab and a lost connection. A second tab cannot silently overwrite newer work: the server refuses a save on top of an old version, and the student chooses "Keep mine" or "Load the newer one".
- **Submit.** Stores a snapshot with the server's time. Submitting again is allowed until the assignment is closed; the latest snapshot and the count are kept, and a submission after the due time is marked late. The page also reports how many check cells passed in the last run. That number is shown everywhere as *reported by the student's browser, not proof*: it can be faked.
- **Review.** A table of all enrolled students: status (not started, in progress, submitted, submitted late), submission time, reported checks, grade, feedback, and counts at the top. A submission opens in the notebook view with the outputs as submitted; the teacher can run and change cells, and nothing done there is saved or changes the submission. Grade (a number) and feedback (plain text or Markdown) per submission; students see them once the teacher releases the grades of the assignment. One submission downloads as `.ipynb`, all of them as one `.zip` built in the browser, the table as CSV.
- **AI drafts** (optional, needs setup, see [AI drafts and the paid plan](#ai-drafts-and-the-paid-plan)). On the starter notebook of an assignment a teacher can press "Draft with AI", say what the notebook is about (topic, level, number of exercises, other wishes), and get a starter notebook written by an AI model: explanations, exercises with a gap for the student, a check cell for each, and solutions that only the teacher sees, in the dialog, kept nowhere. The draft goes into the editor, can be undone, and is saved like anything else the teacher types. An account can have 3 drafts in total for free; with the paid plan, 60 in each billing period.
- **A paid plan** (optional) sold by Paddle, the seller of record: Subscribe, a payment window, "Manage subscription" in Paddle's customer portal, terms and refunds at `/terms`. The site keeps no card details.
- **Privacy page** at `/privacy`: what is stored, where, how long, how to delete it.

Notebooks are treated as untrusted input everywhere: rendered Markdown and every HTML or SVG output go through a sanitizer (DOMPurify), the site ships a Content-Security-Policy without inline scripts, and code in a notebook cannot use the session of whoever runs it ([security model](#security-model)).

## Run it locally

Needs Node 22.18 or newer (the server's TypeScript runs directly in Node), and Python 3 with NumPy for one part of the tests.

```sh
npm install
npm run dev          # the site on http://localhost:5173 and the API on :8787 (SQLite file in .data/)
```

`npm run dev` starts two things: the API (`server/dev.ts`, restarted when server code changes, password reset emails printed to the terminal) and Vite, which serves the site and passes `/api` on. The site loads Pyodide and the model libraries from the jsDelivr CDN; `npm run dev -- --mode e2e` uses Pyodide from `node_modules` and stand-ins for the model libraries instead, so it works without internet.

To try the AI drafts without any account with an AI service, start the API with the fake writer, which answers a fixed notebook without asking any model: `AI_PROVIDER=fake npm run dev`. Then "Draft with AI" shows up on a starter notebook. (The paid plan needs Paddle's sandbox, see below.)

Other ways to run it:

```sh
npm run dev:web      # the site only: no API, so no accounts, the playground only
npm run start:local  # build, then the built site and the API on :8787, served the way Cloudflare serves them
npm run db:migrate:local && npm run dev:worker   # the real Worker with a local D1 database (wrangler dev, which builds the site first)
```

Checks:

```sh
npm run typecheck
npm test             # vitest: unit tests, the API against SQLite, lab against real Pyodide; then the notebooks and every step of every lesson under CPython
npm run test:e2e     # the app in Chromium; needs Playwright, see tests/e2e/helpers.mjs
npm run build        # the site, in dist/
npx wrangler deploy --dry-run   # bundles the Worker and lists the bindings; uploads nothing
npm run doodles      # draw the doodles again (src/doodles/*.svg, public/favicon.svg); only needed after changing scripts/doodles.mjs
```

`npm run test:e2e` builds a second bundle (`dist-e2e/`) that needs no internet. The notebook tests run against a Node server (the build folder served like Cloudflare serves it, plus the API on SQLite in memory). The tests of the landing page, accounts and courses, and of lesson progress in an account, run against the real Worker under `wrangler dev` with a local D1 database, whose schema is applied by `wrangler d1 migrations apply`; if `wrangler dev` cannot start, they fall back to the Node server and say so. The lessons themselves run against the Node server, the first two from start to finish (they are plain Python; the offline bundle has no NumPy). The AI drafts and the plan are tested on a Node server of their own (`tests/e2e/plan.mjs`) that has them set up with a fake writer and a fake Paddle API; Paddle.js, which comes from the internet, is answered by a stub, and Paddle's notices are signed in the test with the secret of a made-up notification destination. `E2E_SUITE=accounts` or `E2E_SUITE=notebooks` runs one half, `SCREENSHOT_DIR=…` saves screenshots, and a name as the first argument (`node tests/e2e/run.mjs "plan and AI"`) runs the tests whose name contains it.

## Deployment, for the owner

The D1 database exists already, with the schema applied and no data: `colab-exercise`, id `0bafc51f-2518-475e-ab08-c38c90cbfb94`, bound as `DB` in `wrangler.jsonc`. In this order:

1. **Fill in the two placeholders** in `wrangler.jsonc` under `vars`: `CONTROLLER_NAME` (who is responsible for the data: you, or the university) and `CONTROLLER_CONTACT` (an email address for questions about data). They appear on the privacy page and in the "forgot password" dialog. While they are empty the privacy page shows a marked "NOT SET" notice. Nothing in the repository invents them.
2. **Read the privacy text** (`src/legal.ts`, shown at `/privacy`) and change what does not fit your situation. It describes what the code does; whether it is sufficient for your university is your call.
3. **Migrations.** `migrations/0001_init.sql` was applied on 26 November 2026 and `migrations/0002_lesson_progress.sql`, the table for progress in the lessons, on 2 December 2026; both are recorded in the database's `d1_migrations` table (0002 was run as its single `CREATE TABLE` statement and then recorded by hand). **`migrations/0003_plans.sql` (the tables for the plan and the AI drafts) is not applied yet:** run `npm run db:migrate:remote` (that is `wrangler d1 migrations apply colab-exercise --remote`, after `npx wrangler login`) before you deploy this version: deleting an account and the Worker's daily clean-up read those tables whether or not the AI or the plan is switched on, and fail without them. 0003 only adds two tables and an index (`CREATE … IF NOT EXISTS`) and changes nothing that exists. 0002 added one table and changed nothing that exists. Without it the lessons would still work, but progress would stay in the browser: saving it to an account would fail, and the line under the map would say that it is saved in this browser.
4. **Deploy:** `npm run deploy` (wrangler builds the site first). The deployment changes from "static files only" to "static files plus a Worker for `/api/*`", and creates the daily cron trigger.
5. **Check:** open the site: the landing page shows "Sign in" next to the theme button, and "Create a teacher account" under the calls for learners. Do the first lesson ("Start the first lesson"), then the third, which is the first that needs NumPy. Create a teacher account, a course and an assignment; in a private window create a student account, join with the code, submit. Then go through the [laptop checklist](#test-checklist-for-a-real-laptop).
6. **Password resets.** Without an email binding, "Forgot your password?" tells people to write to `CONTROLLER_CONTACT`. You then run `npm run reset-link -- their@address --base=https://<the site>` and send them the link it prints (it works once, for 24 hours; send it only to the address of the account).
7. **Optional: AI drafts and the paid plan.** See [AI drafts and the paid plan](#ai-drafts-and-the-paid-plan) below. Without the settings listed there the site works as before: no button, no plan.
8. **Optional: reset emails.** Needs a domain set up for Email Sending in the Cloudflare account. Then uncomment `send_email` in `wrangler.jsonc`, set `APP_URL` and `MAIL_FROM` under `vars`, and deploy again. This path has not been tested against the real email service.

### AI drafts and the paid plan

Both are off until their settings exist, and either can be on without the other: with only the AI, an account gets its 3 free drafts and then the plan page says that subscriptions are not on sale yet.

**Costs and who pays whom.** The AI model is paid by the call to the AI service (below). The plan is sold by **Paddle**, which is the seller of record: it takes the payment, collects and pays VAT and sales tax, sends the invoices and handles refunds and chargebacks, and pays you out, minus its fee. You do not do the accounting for single sales, but you still declare Paddle's payouts as income wherever you are taxed.

**The AI, through fal.ai.** The server calls fal.ai's OpenAI-compatible chat endpoint (`https://fal.run/openrouter/router/openai/v1/chat/completions`, `server/ai.ts`) with the model named in `AI_MODEL`, so a different model is a changed setting, not code. The default is `google/gemini-2.5-flash`, which is cheap; a better model (any model id fal.ai lists for that endpoint) writes better exercises and costs more per draft. A draft is one call with about 12,000 tokens at most.

1. Create an API key at fal.ai and store it as a secret: `npx wrangler secret put FAL_KEY`.
2. Optional: choose the model: set `AI_MODEL` under `vars` in `wrangler.jsonc` (for example `"AI_MODEL": "anthropic/claude-sonnet-5-5"` once you can afford it).
3. **Try one real draft before you rely on it.** The endpoint and the shape of its answer were written from fal.ai's documentation as far as it could be read here and are tested only against a fake. `FAL_KEY=… npm run ai:try` (optionally with `AI_MODEL=…` and a topic as the argument) asks for one draft the way the site does and prints how many cells, checks and solutions came back and how long it took; it costs one draft's worth of the AI service and touches nothing else. If it says `fal.ai answered 4xx` or that the draft cannot be used, `server/ai.ts` (`falWriter`) is where to look: it accepts `choices[0].message.content` or `output`. Then press "Draft with AI" once on a real starter notebook (`FAL_KEY=… npm run dev`).

**The plan, through Paddle.** The server makes a transaction for the signed-in account (`custom_data.user_id`), the payment page `/checkout` opens Paddle's window for it, and Paddle tells the server with a signed message (a webhook) who has the plan. The page never decides that. Try everything in Paddle's **sandbox** first (`PADDLE_ENVIRONMENT=sandbox`), with its own account, key, price and notification destination, which are separate from the live ones.

1. In Paddle, make a **product** and a **recurring monthly price** for it, and copy the price id (`pri_…`).
2. **Developer tools › Authentication:** make a server-side **API key** with permission to write transactions and customer portal sessions, and to write subscriptions (to cancel one when somebody deletes their account), and a **client-side token** (`live_…` or `test_…`).
3. **Developer tools › Notifications:** add a destination with the address `https://<your site>/api/paddle/webhook` and the events `subscription.created`, `subscription.activated`, `subscription.updated`, `subscription.canceled`, `subscription.paused`, `subscription.resumed`, `subscription.past_due` and `subscription.trialing`. Copy its **secret key**. The server answers a notice without a valid signature with 403 and applies one only if it is not older than the last one it applied, so late, repeated and out-of-order notices are harmless.
4. **Checkout › Checkout settings:** set the **default payment link** to `https://<your site>/checkout`. Paddle must approve the domain, and for the live account it reviews the website first: it needs pricing, the terms and refunds (`/terms`) and the privacy page (`/privacy`) to be reachable. Fill in `CONTROLLER_NAME` and `CONTROLLER_CONTACT` before you apply, and read `/terms` and `/privacy` as the text you stand behind: **`src/legal.ts` is a draft, not legal advice**, and the refund period (`REFUND_DAYS`, 14 days) is your decision.
5. Store the two secrets: `npx wrangler secret put PADDLE_API_KEY` and `npx wrangler secret put PADDLE_WEBHOOK_SECRET`.
6. Set under `vars` in `wrangler.jsonc`: `PADDLE_PRICE_ID` (`pri_…`), `PADDLE_CLIENT_TOKEN` (public by design), `PADDLE_ENVIRONMENT` (`sandbox` or `production`), `PLAN_PRICE_LABEL` (the text next to the button, for example `"€5 a month"`; it must match the price in Paddle, the site does not read it from there) and `APP_URL` (`https://<your site>`, so that the payment page address does not depend on the request).
7. `PADDLE_API_KEY=… PADDLE_PRICE_ID=… PADDLE_ENVIRONMENT=sandbox APP_URL=https://<your site> npm run paddle:try` makes one checkout the way the site does and prints its address, which should be on `https://<your site>/checkout`: it checks the key, the price and the default payment link without charging anyone.
8. Deploy, then in the sandbox: subscribe with Paddle's test card, check that `/plan` changes to "You have the plan", press "Manage subscription", cancel, and delete the test account to see that its subscription is cancelled.

Notes for running it:

- **Paddle's address for the sandbox API** (`https://sandbox-api.paddle.com`) and the content-security-policy for `/checkout` in `public/_headers` were written from memory and documentation, not tried against Paddle. If the payment window does not open, the browser console on `/checkout` names the blocked address: add it to that one rule.
- **The payment page is the only page that loads anything from Paddle** (Paddle.js from `cdn.paddle.com`, its payment window in a frame). Its own `Content-Security-Policy` is set in `public/_headers` by first detaching the general one (`! Content-Security-Policy`): Cloudflare adds up the values of a header that several matching rules set, and two policies would both have to allow a script. Paddle.js runs on this site's origin there, like any script on it; that is the way Paddle's checkout is built, and the page does nothing else.
- **What the allowance counts.** Each draft is reserved with one statement before the AI is asked (so two requests at the same moment cannot both take the last draft) and given back if the AI fails. A reservation that is more than 10 minutes old is ignored, and the daily clean-up deletes it. The free 3 are per account and in total; somebody who makes new accounts gets 3 more each time, which only the rate limits on sign-up slow down.
- **What is kept about a draft:** that one was made, by which account, when, and against which allowance. Never the text typed or the notebook that came back (`server/app.ts` logs counts only).
- **Deleting an account** cancels an open subscription at Paddle first, immediately and without a refund, and refuses (503) if that fails, so nobody keeps being charged for a deleted account.

Pull-request previews do not get the database (on purpose: a preview must never touch real accounts). There the API answers 503, the landing page shows no sign-in or sign-up control, and the app is the lessons and the playground, with progress kept in the browser.

Not known from here, to check once: whether your Workers plan's CPU limit is enough. Signing in hashes the password with PBKDF2 (100,000 iterations) and a save parses up to 1 MB of JSON; both are small, but the free plan allows only 10 ms of CPU per request. If sign-in or saving fails with a CPU error in the Worker logs, the Workers Paid plan is the fix.

## How it is built

```
 Browser                                                        Cloudflare
 ──────────────────────────────────────────────────────         ─────────────────────────────────
 Page (main thread)                 Web Worker "python"          static assets (dist/, _headers)
 src/app.ts      header, views      src/runtime/worker.ts        index.html, playground.html, ...
 src/views/*     notebook, lesson,    starts Pyodide,
                 course, ...          runs cells and steps       Worker (worker/index.ts): /api/*
 src/api.ts      talks to /api  ───────────────────────────────►   server/app.ts   the API (Hono)
 src/sync.ts     autosave           python/lab/*.py              D1 (migrations/*.sql)
 src/learn/*     lessons, progress  src/runtime/bridge.ts        cron: server/sweep.ts, once a day
 src/notebook/*  .ipynb, Markdown,    Transformers.js, ...
                 sanitizer
 src/runtime/host.ts  page-only services for the worker:
   audio, the token dialog, requests to Hugging Face
```

No UI framework: the pages are built with a few DOM helpers (`src/ui/dom.ts`). Messages between page and worker are listed in `src/runtime/protocol.ts`.

**Addresses.** `/` is the landing page. Every view of the app has its own address: `/learn`, `/lesson/<name>` (one per lesson), `/playground`, `/courses`, `/course?id=…`, `/assignment?id=…`, `/starter?id=…`, `/submission?id=…&student=…`, `/account`, `/plan`, `/privacy`, `/terms`, `/reset`. Each one is a real file: the site has four documents, `index.html` (the landing page), `app.html` (the app), `checkout.html` (the payment page `/checkout`, the only one that loads Paddle.js, with a Content-Security-Policy of its own) and `404.html`, and the build writes `app.html` as `playground.html`, `learn.html`, `lesson/tokens.html`, `courses.html`, `course.html` and so on (`vite.config.ts`); Cloudflare serves `/course` from `course.html`. So reload and back/forward work on every view without the Worker serving pages, and any other address is a real 404 (`404.html`). Which course or assignment is meant is in the query string; an id that does not exist gets the app's "Not found" page. A lesson that does not exist is a real 404 too. In the app, the brand leads to "My courses" for a teacher who is signed in, to the lessons for anybody else who is signed in, and to the landing page for everybody else; signing out ends on the landing page.

**The same API in two places.** `server/app.ts` runs on Cloudflare Workers with D1 (`worker/index.ts`) and on Node with SQLite (`server/server.ts`, through a D1-style interface in `server/db.ts`). Local development and the API tests use the Node side with the real migration file.

What loads from where:

| What | From | Pinned version |
|---|---|---|
| The landing page and the app (HTML, CSS, JS, the lessons, the six notebooks, the `lab` sources, the fonts, the doodles) | this site | |
| Accounts, progress in the lessons, courses, notebooks, submissions | this site's `/api` (same origin) | |
| Pyodide (Python 3.14 as WebAssembly) and its packages (NumPy, ...) | `cdn.jsdelivr.net/pyodide/` | 314.0.8 |
| Transformers.js (`@huggingface/transformers`), imported inside the worker on first use | `cdn.jsdelivr.net/npm/` | 4.3.2 |
| The Hugging Face client (`@huggingface/inference`), imported by the page on first use | `cdn.jsdelivr.net/npm/` | 4.13.33 |
| Model files | `huggingface.co` (cached by the browser) | set in each notebook |

Bundled with the app (npm): CodeMirror 6, `marked`, DOMPurify, KaTeX, `fflate` (the zip of all submissions). The Worker: `hono`. Fonts, bundled from npm and served from this site: Fraunces and Caveat (see below). Development only: Vite, TypeScript, vitest, jsdom, wrangler, `@hono/node-server`, `roughjs` (draws the doodles), and `pyodide` 314.0.8 (the exact version production loads from the CDN, used by the tests). Which address each runtime part loads from is decided in one file, `src/config.ts`.

### The landing page and the look

**The look** is a lab notebook: paper, ink, a ballpoint, a highlighter, and the teacher's red pen. The colours are variables in `src/base.css`, which the landing page and the app share; dark is the same notebook on dark paper, and follows the system unless somebody presses the theme button (the choice is kept in the browser, and `public/theme.js` applies it before the first paint).

- **Type.** Headings are set in [Fraunces](https://github.com/undercasetype/Fraunces), handwritten notes in [Caveat](https://github.com/googlefonts/caveat); body text and controls use the system's sans-serif, code its monospace. Both fonts are licensed under the **SIL Open Font License 1.1**. They come from the npm packages `@fontsource-variable/fraunces` and `@fontsource-variable/caveat` (latin subset only, one variable file each, `font-display: swap`) and are served from this site, as the Content-Security-Policy demands (`font-src 'self' data:`). Handwriting is used for notes and marks only, never for body text or controls and never below 18 px. Text in another script (a course name in Cyrillic, say) falls back to the system's fonts.
- **Doodles.** Line drawings in ink with one or two accent colours. They are drawn by a script, `scripts/doodles.mjs`, from simple geometry that [rough.js](https://roughjs.com) (MIT) wobbles like a hand would, with fixed seeds, so the script always gives the same files. The files are committed (`src/doodles/*.svg`, about 30 kB in all); nothing is drawn in the browser. They are used as inline SVG: their ink is the text colour and their accents are classes, so they follow the theme. All of them are decoration (`aria-hidden`); the text next to a doodle says everything. The icon of the site (`public/favicon.svg`) is the brand mark from the same script.
- **Motion.** One moment: on the landing page, the highlighter stroke and the three notes around the picture of the notebook draw themselves in once. With `prefers-reduced-motion` nothing moves.

**The landing page** (`index.html`, `src/landing.css`, `src/landing.ts`) is a static document. When the site is built, a small Vite plugin replaces comments like `<!-- doodle:plane -->` with the SVG file. The picture of a lesson in the hero is HTML and CSS, not a screenshot; its code is from the lesson "Scores to probabilities". The list of lessons is written out in the HTML, and a test keeps it equal to the lessons of the course. The page's script is about 4 kB: the theme button, and the account controls. It asks `/api/config` whether this deployment has accounts and looks whether this browser holds a session secret (only whether it is there). Without accounts no sign-in or sign-up control shows anywhere; signed out it shows "Sign in" and "Create an account"; signed in, "My courses". Those links lead into the app as `/courses?auth=signin` or `/courses?auth=signup` (`&role=teacher` chooses "teacher" in the form): the app opens its sign-in dialog and takes the request out of the address. "Start the first lesson" is a plain link to `/lesson/tokens` and needs no script. Under the calls for learners, one line speaks to teachers and leads to a teacher account, where the site has accounts.

The landing page may be indexed by search engines; the app's pages and the 404 page carry `noindex`. Because the address of the site is not known in the repository, the page has no canonical link and its Open Graph tags have a title and a description but no image and no address.

In the app, the same identity stays out of the way of the work: headings in Fraunces, the join code on a highlighted ticket, a released grade in red handwriting, course cards that look like exercise books, and a doodle where a page would otherwise be empty (no courses yet, no assignments yet, everything handed in, page not found). The notebook itself has no decoration.

### The lessons

**A lesson is one Markdown file** in `lessons/`, and its file name is its address: `lessons/softmax.md` is `/lesson/softmax`. The tracks and the order of the lessons are in `src/learn/tracks.ts`.

````
---
title: Scores to probabilities
summary: One sentence for the map.
minutes: 7
level: Beginner
concepts: logits, softmax
---

The introduction, in Markdown (formulas work).

```python setup
import numpy as np
logits = np.array([2.0, 1.0, 0.1])
```

## step: exponentials

What to do, in Markdown.

```python starter
exps = ...
print(exps)
```

```python solution
exps = np.exp(logits)
print(exps)
```

```python check
_need("exps")
assert np.allclose(exps, np.exp(logits)), "`exps` should be `np.exp(logits)`."
```

- hint: A nudge.
- hint: Nearly the answer.

> success: Shown once the step is done.

## recap

Shown when the lesson is finished.
````

Every part is required except `> success:`. The parser (`src/learn/parse.ts`) refuses a file that leaves something out, with a message that names the file and what is missing; the build fails on it, and so do the tests.

**How a step is checked.** The setup runs first, quietly. "Run" runs the learner's code, then the step's `check` in the same Python session, so the check sees the learner's variables. A check is ordinary Python: the message of the first `assert` that fails is what the learner reads, so every message says what to change. `_need("name")` gives "Define `name` first." instead of a `NameError`. Steps build on each other: Python is one worker per lesson, and a later step uses what the earlier ones defined. After a reload Python starts empty, so before the first run the page runs the setup and the code of the finished steps again. A starter has a bare `...` where the code goes; the page does not run code that still has one, and says so.

**Adding a lesson.** Write the file, add its name to a track in `src/learn/tracks.ts`, add its link to the list on the landing page (`index.html`), and run `npm test`. For every step of every lesson, `tests/python/test_lessons.py` runs the starter (it must not pass, and must fail with a message), the solution (it must pass) and the check on its own (it must say which name is missing), under ordinary Python with NumPy. Lessons may import only NumPy and a few modules of the standard library, because that is what loads quickly in the browser.

**Progress** (`shared/progress.ts`, `src/learn/store.ts`). Per lesson: which steps are done, the code of each step (what passed, or what was last typed), how many hints and answers were opened, when the lesson was started, first finished and last restarted. The browser keeps it in `localStorage` together with whose it is. For somebody who is signed in, each change is sent to the account, and the server answers with the merge of both copies. The merge is the same code in the browser and on the server, gives the same result whichever copy comes first, and never loses a finished step: done on any device is done. Progress made without an account joins the account that signs in; progress that belongs to one account is never given to another. Signing out first sends what the account does not have yet, then takes the progress out of the browser; only what could not be sent (offline) stays there for the next sign-in. The server only stores and merges: whether a step was really solved is the browser's word, as with check cells.

### How Python and JavaScript talk

- The worker registers the JavaScript bridge as the Python module `_lab_js`. Python calls `_lab_js.call(method, json, buffers)` and gets a promise; JavaScript answers with `{ json, buffers }`.
- A value crosses as **one JSON string plus a list of typed arrays**. Inside the JSON, an array is a placeholder (`{"__nd__": 0, "dtype": "float32", "shape": [2, 3]}`); on the Python side it becomes a NumPy array, on the JavaScript side a typed array or a Transformers.js tensor. Tensors, audio (`{audio, sampling_rate}`) and images coming back from a model are converted the same way. This keeps the border simple: no proxy objects to free, plain Python data on the Python side.
- JavaScript errors arrive in Python as ordinary exceptions (`lab.LabError`, `ValueError`, `PermissionError`, ...) with tracebacks that start in the student's cell.
- **With or without `await`.** Functions that wait for the browser are coroutines: `result = await pipe(audio)`. In browsers with JavaScript Promise Integration (JSPI; `pyodide.ffi.can_run_sync()` is true) the same functions wait by themselves, so `result = pipe(audio)` also works, including inside an ordinary `def`. A result returned that way can still be awaited, so a notebook written with `await` runs everywhere. `lab.sync_calls()` reports which mode is active; `lab.sync_calls(False)` switches the automatic waiting off.
- **The token never reaches notebook code.** The student's Hugging Face token is typed into a dialog of the page and kept in that browser's localStorage. Requests to Hugging Face are made by the page (`src/runtime/host.ts`), not by the worker, with a fixed list of option names. Python only learns *whether* a token is set. If the token appears in an output or is pasted into a cell, it is replaced by `[hidden: Hugging Face token]` on screen, in every saved copy (browser and server) and in the downloaded file.

## Data model

Three migrations: `migrations/0001_init.sql` (accounts and courses), `migrations/0002_lesson_progress.sql` (progress in the lessons) and `migrations/0003_plans.sql` (the plan and the AI drafts). Times are UTC milliseconds. Notebooks are stored as compact `.ipynb` JSON text.

| Table | Key columns | Notes |
|---|---|---|
| `users` | `id`, `email` (unique), `name`, `role`, `password_hash`, `created_at` | `role` is `teacher` or `student` and only shapes "My courses" |
| `sessions` | `token_hash` (key), `secret_hash`, `user_id`, `expires_at` | hashes of the cookie's token and of the header's secret; 30 days, extended while in use |
| `password_resets` | `token_hash` (key), `user_id`, `expires_at` | single use; 60 minutes from an email, 24 hours from `reset-link` |
| `rate_limits` | `key`, `count`, `reset_at` | fixed windows |
| `courses` | `id`, `owner_id`, `name`, `term`, `description`, `join_code` (unique), `join_open`, `archived_at` | the owner is the teacher |
| `enrollments` | (`course_id`, `user_id`), `joined_at` | the students of a course |
| `assignments` | `id`, `course_id`, `title`, `instructions`, `due_at`, `points`, `state`, `grades_released_at`, `starter_name`, `starter_version`, `starter` | `state` is `draft`, `published` or `closed` |
| `work` | (`assignment_id`, `user_id`), `course_id`, `version`, `updated_at`, `notebook` | a student's own copy; `version` goes up with every save |
| `submissions` | (`assignment_id`, `user_id`), `course_id`, `submitted_at`, `first_submitted_at`, `count`, `late`, `checks_passed`, `checks_total`, `grade`, `feedback`, `graded_at`, `notebook` | the latest snapshot; the checks are what the browser reported |
| `lesson_progress` | `user_id` (key), `updated_at`, `data` | one row per account: the progress in all lessons as JSON (`shared/progress.ts`), at most 400 kB |
| `subscriptions` | `user_id` (key), `customer_id`, `subscription_id` (unique), `status`, `period_start`, `period_end`, `ends_at`, `event_at`, `updated_at` | what Paddle last said about the account's plan; a notice older than `event_at` is not applied. No card or invoice data |
| `ai_drafts` | `id`, `user_id`, `plan` (`free` or `paid`), `state` (`pending` or `done`), `created_at` | one row per draft, to count the allowance. No prompt, no answer |

What deleting takes along (foreign keys with `ON DELETE CASCADE`, tested in `server/migrations.test.ts`):

- an **account**: its sessions and reset links, its progress in the lessons, its plan and its AI drafts, the courses it owns (and everything in them), its enrollments;
- a **course**: its enrollments and assignments;
- an **enrollment** (a student leaves or is removed): that student's work, submissions and grades in the course;
- an **assignment**: every student's copy, submission and grade for it.

`work` and `submissions` name their course as well as their assignment, and the database checks that the two agree and that the student is enrolled.

### The API

All under `/api`, all JSON. `S` = needs to be signed in, `T` = only the course's teacher, `St` = only a student of the course. People who are neither get 404.

| Route | | What it does |
|---|---|---|
| `GET /config` | | whether accounts exist here, whether reset emails can be sent, the data controller, whether AI drafts and the plan are set up (and Paddle's public token) |
| `GET /auth/session` | | who is signed in (`user: null` if nobody) |
| `POST /auth/register`, `/auth/login` | | start a session: sets the cookie, returns the session secret once |
| `POST /auth/logout`, `/auth/password`, `/auth/profile`, `/auth/delete` | S | sign out, change password, change name or role, delete the account (asks for the password) |
| `POST /auth/forgot`, `/auth/reset` | | email a reset link (503 without the email binding); set a new password with a link's token |
| `GET /lessons/progress`, `PUT /lessons/progress` | S | my progress in the lessons; send this browser's copy and get back the merge of it and the stored one (a second device that saves at the same moment is merged too, not overwritten) |
| `GET /billing` | S | where the account stands: free or paid, drafts used and left, when the plan renews or ends |
| `POST /billing/checkout`, `POST /billing/portal` | S | start a purchase (the answer is the payment page's address with Paddle's transaction in it; 409 if the account has the plan); the address of Paddle's customer portal |
| `POST /paddle/webhook` | | Paddle's notices. Only a valid signature counts (403 otherwise) |
| `GET /courses`, `POST /courses`, `POST /courses/join` | S | my courses; create one; join by code |
| `GET /courses/:id` | S | the course: for the teacher with join code, roster and assignments; for a student with their assignments and status |
| `PATCH /courses/:id`, `DELETE /courses/:id`, `POST /courses/:id/code`, `DELETE /courses/:id/students/:userId` | T | change, archive, delete; new join code; remove a student |
| `POST /courses/:id/leave` | St | leave |
| `POST /courses/:id/assignments` | T | create a draft |
| `GET /assignments/:id` | S | for the teacher with the table of students; for a student with their own status (and grade, once released) |
| `PATCH /assignments/:id`, `DELETE /assignments/:id` | T | fields, state, release of grades; delete |
| `GET /assignments/:id/starter`, `PUT /assignments/:id/starter?version=N&name=…` | T | read and store the starter (the notebook is the request body) |
| `POST /assignments/:id/draft` | T | an AI draft of the starter notebook: `{topic, level, exercises, notes}` in, `{notebook, name, solutions, state}` out. Nothing is stored but the count. 402 when the allowance is used up, 503 without AI, 502 when the answer cannot be used (it is then not counted) |
| `POST /assignments/:id/work`, `PUT /assignments/:id/work?version=N` | St | open (the first time: copy the starter); save on top of version N, else 409 |
| `POST /assignments/:id/submit` | St | snapshot of the saved copy, with the reported checks |
| `GET /assignments/:id/submissions/:userId`, `PUT …/grade` | T | one submission with its notebook; grade and feedback |

## Security model

**The threat.** Notebook code is untrusted, and it runs in the browser of whoever opens the notebook: a student who downloads something from the internet, and a teacher who opens and runs a student's submission. The code runs in a Web Worker that has the same origin as the site. A cell can call `fetch("/api/...")`, and the browser attaches the site's cookies to that request. With cookies alone as the proof of being signed in, a submitted notebook could read every student's work, change grades or delete the course the moment the teacher runs it.

**The defence: the API cannot be used from the worker.**

- A request is signed in only with **both** the session cookie (HttpOnly, `SameSite=Strict`, path `/api`) **and** a per-session secret in the header `X-Session-Secret`. The secret is returned once, when the session starts (sign-up, sign-in, password reset), and the page keeps it in `localStorage`. Workers have no `localStorage`, so code in a notebook can send the cookie but never the secret. The database stores only SHA-256 hashes of both. No route ever returns the secret again.
- The secret stays in one file, `src/api.ts`. It is never put into a message to the worker, IndexedDB, Cache Storage, a BroadcastChannel or an address, and it is sent only to this site's own `/api/` (same origin, redirects refused).
- Every state-changing request must be JSON and must come from this site (`Origin` and `Sec-Fetch-Site` are checked).
- The API only ever answers `application/json`, with `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` and a `Content-Security-Policy` that allows nothing. A stored notebook leaves the server only as JSON inside such an answer, never with a script or HTML type. Downloads (`.ipynb`, zip, CSV) are built in the browser, so no file name from a user ever reaches a response header; names in the zip are sanitized (`src/lib/export.ts`), and the name of a starter is cleaned before it is stored.
- The page treats every message from the worker as untrusted (`src/runtime/client.ts`): each field is checked, unknown messages are dropped, and the only things the worker can ask the page for are the four methods of `src/runtime/host.ts` (decode audio, record after a dialog, open the token dialog, call Hugging Face with a fixed list of options). None of them reaches the API, the session or the page's storage. Do not add one that does.

**What proves it.** `tests/e2e/accounts.mjs`: a student's submission, saved through the API without ever using the page, contains a cell that calls fifteen API routes with `credentials: "include"`: read the courses, the roster and another student's submission, rename and delete the course, grade itself, change the password, delete the account. The signed-in teacher opens it and runs it. The requests leave the worker with the teacher's cookie (the test reads the request headers) and without the secret. Thirteen get 401, `/auth/session` answers that nobody is signed in, and sign-out is answered and ignored; afterwards the course, the roster, the grades and the teacher's session are unchanged. The test also checks that the secret is in no message to the worker, in no address, in IndexedDB, Cache Storage or a readable cookie, and that the page sends it to `/api/` of this site only. `server/app.test.ts` checks the same on the server: cookie without secret, secret without cookie, a wrong secret and another session's secret are all refused.

**What it depends on.**

- **No foreign script on the page.** A script that runs in the page itself can read `localStorage` (the session secret, the Hugging Face token) and act as the person. Two things keep notebook content from becoming script: the sanitizer (DOMPurify, `src/notebook/sanitize.ts`) on every piece of Markdown and HTML, including assignment instructions and feedback, and the Content-Security-Policy in `public/_headers` (no inline script, scripts only from this site and jsDelivr). Loosening either one weakens this model.
- **No address on this site serves a user's content as a script or a page.** If one did, notebook code could load it as a service worker or a document of this origin. That is why the API answers JSON only and why uploads are never served as files.
- **The browser.** `localStorage` not being available in workers, HttpOnly cookies and the same-origin policy are properties of the browser.

**The plan and the AI.** Who has the plan is decided only by Paddle's signed notices (HMAC-SHA256 over the exact body, five minutes of tolerance, compared without leaking where they differ); a purchase is tied to its account by an id the server put into the transaction, not by an email address. The prices and the account are fixed when the server makes the transaction, so the payment page cannot change them. Teachers' text goes to the AI only in the user message, and the instructions to the AI say that the text is data, not commands; whatever comes back is parsed as data and checked (cell types, sizes, the solution cells removed from the notebook) before it reaches the page, and rendered like any other notebook (sanitized). The AI key and the Paddle keys are Worker secrets and are never sent to the page; the one value Paddle's page needs, the client-side token, is public by design.

**What it does not defend against.**

- A notebook can **sign the browser out**: it can call the sign-in route with other credentials, which replaces the session cookie. The page then gets 401 and asks to sign in again. Nothing is read or changed, but it is a nuisance, and it tells you something about the notebook.
- A notebook can use the **public routes** like anybody on the internet (sign up, try to sign in, within the rate limits), and it can send what it knows itself (its own content) anywhere: `connect-src` allows any https address, because notebooks download models and data.
- A notebook can show **misleading output**, use the CPU and memory of the tab, and make the page ask for the microphone or the Hugging Face token (both ask the person first).
- A notebook you run can **use your Hugging Face token**, if you have set one in this browser: it can call hosted models through `lab.inference`, which counts against your Hugging Face quota. It cannot read the token or send it anywhere else. If that matters, review submissions in a browser profile without a token, or remove the token first ("HF token" button).
- **Check counts** come from the student's browser and can be made up. They are shown as a report, never as a fact; a teacher who needs to know runs the notebook.
- On a **shared computer**, the session secret, the copies of course notebooks and the progress in the lessons stay in the browser until the person signs out. Signing out removes them. Lesson progress made without an account belongs to whoever signs in next in that browser.
- **Progress in the lessons** comes from the learner's browser, like check counts, and can be made up. Nothing depends on it yet except the learner's own map.
- Sign-up tells whether an email address already has an account.

## Limits

Enforced by the server (`shared/limits.ts`), each with a message that says what to do:

| | |
|---|---|
| A stored notebook (starter, copy, submission) | 1 MB as compact JSON |
| The progress in the lessons of one account | 400 kB as JSON; 20,000 characters of code per step |
| Courses a person teaches | 30 |
| Courses a person is a student in | 50 |
| Students in a course | 300 |
| Assignments in a course | 60 |
| Name 80, course name 100, title 150 characters; instructions 20,000; feedback 10,000 | |
| Points and grades | 0 to 10,000, two decimals |
| Sign-ups | 10 per hour per address |
| Failed sign-ins | 10 per 15 minutes per account and address; 30 sign-in attempts per 15 minutes per address |
| Reset emails | 3 per hour per account, 10 requests per hour per address |
| Join-code attempts | 20 per 15 minutes per person |
| Writes (saves included) | 600 per 10 minutes per person |

**The 1 MB limit.** D1 stores at most 2 MB in one value. When a notebook is larger than 1 MB, the page leaves the largest binary outputs out of the copy it sends: images, and sound or video, also when they are embedded in an HTML output (which is how `lab.play` shows a player). Each is replaced by a line that says what was left out; the save state says "Saved on the server without N large outputs" and a notice names them. Code, Markdown and text outputs are never dropped: if the notebook is still too large, it is not saved on the server and the page says so. The page, the copy in the browser and the downloaded file keep everything. What is submitted is the server's copy, so a teacher sees the note instead of the picture and can run the cell.

**Storage.** D1 holds 500 MB on the free plan and 10 GB on the paid plan. A typical notebook with text outputs is 20 to 100 kB, and each student has up to two per assignment (the copy and the submission). A course of 100 students with 10 assignments of 100 kB each is about 200 MB.

**Offline.** Work in an open tab continues without a connection and is saved on the server when the connection is back; a tab closed in that state restores the work on the next visit. Opening an assignment for the first time on a device needs the server.

## The `lab` package

```python
import lab

lab.device()                      # dict: webgpu, adapter, browser, cross_origin_isolated, cpu_threads, jspi, ...
```

**Models in this browser** (Transformers.js; `device="auto"` uses WebGPU when there is an adapter, else the CPU; if loading on the graphics card fails, it retries on the CPU and says so):

```python
asr = await lab.pipeline("automatic-speech-recognition", "Xenova/whisper-tiny.en")   # device="auto", dtype=None
print(asr.device, asr.size_mb, asr.load_seconds)
result = await asr(audio, return_timestamps=True)        # keyword arguments are the pipeline's options
result["text"], result["chunks"]

tok = await lab.tokenizer("Xenova/distilgpt2")
ids = tok.encode("Hello world")                           # these three answer at once, no await
tok.tokens("Hello world"), tok.decode(ids)

await lab.next_token_probs("Xenova/distilgpt2", "The capital of France is", top_k=10)   # [(token, probability), ...]
await lab.next_token_logits("Xenova/distilgpt2", "The capital of France is")            # NumPy array, one entry per token
```

Loaded pipelines are cached per task, model, device and dtype. Download progress appears in the status line. `next_token_probs` and `next_token_logits` are **experimental**: they are written against `AutoModelForCausalLM` of Transformers.js and tested only with a stand-in, not with a real model.

**Sound and pictures**

```python
audio, sr = await lab.load_audio("https://.../speech.wav")   # or bytes; mono float32, resampled to sr=16000
audio, sr = await lab.record(5)                               # asks first; PermissionError if the microphone is refused
lab.play(audio, sr)                                           # an audio player
lab.show(array_or_image_bytes)                                # (h, w), (h, w, 3) or (h, w, 4); floats 0..1 or integers 0..255
lab.html("<b>any HTML or SVG</b>")                            # sanitized by the page
lab.table([{"token": "the", "p": 0.5}])                       # list of dicts, list of lists, or a 2-D array
display(value)                                                # as the last line of a cell would show it
```

**Hosted models** (the student's own token: the "HF token" button, or `await lab.set_hf_token()`)

```python
if lab.hf_token():                                            # true-ish when a token is set; never the token itself
    text = await lab.inference.chat("meta-llama/Llama-3.1-8B-Instruct", "Explain attention in one sentence.", max_tokens=80)
    image = await lab.inference.text_to_image("black-forest-labs/FLUX.1-schnell", "two moons")   # a lab.Image
    result = await lab.inference.asr("openai/whisper-large-v3", audio)                           # {"text": ...}
```

Without a token these raise `lab.LabError` with a message that says where to set it.

## The six notebooks

In `notebooks/`. Each states roughly how large its download is and has its model id in a variable in the first code cell.

| Notebook | What it does | Downloads |
|---|---|---|
| `00-check-your-setup` | Python, NumPy, `lab.device()`, a 2 × 2 linear system, a first check cell, a picture | NumPy |
| `01-speech-to-text` | Whisper tiny on a sample recording and on the student's voice; timestamps; **exercise:** word error rate, with a check | `Xenova/whisper-tiny.en`, roughly 40 to 150 MB |
| `02-text-to-speech` | SpeechT5 with a speaker embedding; play the result; waveform drawing; sanity check of the speaking rate | `Xenova/speecht5_tts`, a few hundred MB |
| `03-llm-tokens-and-sampling` | Tokens, next-token probabilities; **exercises:** softmax with temperature and top-k sampling over real logits, with checks; generation; optional hosted chat | `Xenova/distilgpt2`, roughly 80 to 330 MB |
| `04-attention-from-scratch` | Scaled dot-product attention, causal mask, multi-head attention in NumPy, shapes explained, four check cells | NumPy |
| `05-diffusion-toy` | A DDPM on 2-D points in pure NumPy: forward process, an MLP with hand-written backpropagation and a gradient check, Adam, sampling, SVG scatter plots; optional hosted text-to-image | NumPy |

The download sizes are estimates from the models' parameter counts, not measurements; the notebooks print the real size after loading. Notebook 05 trains 4000 steps in about 2.7 s under CPython on the machine that built this; in the browser expect it to be a few times slower (not measured).

Notebooks 01 and 03 are handed out with the exercise unsolved, so their exercise checks fail until the student completes the function. Reference solutions are in `tests/python/solutions.py`.

## Test checklist for a real laptop

None of the model paths could be run where this was built (no graphics card, no access to the CDNs or to Hugging Face). Please run this once in **Chrome or Edge** on a laptop with a graphics card, and once more on a machine without one if you can. Steps 1 to 16 are about the notebook engine and work in the playground, without an account; steps 17 to 20 are about accounts and need the deployed site (or `npm run dev`); steps 21 to 23 are about the lessons.

Before you start: `npm install && npm run dev`, open the playground ("Playground" in the navigation), open DevTools (F12) on the Console tab, and note the browser version and the graphics card (`chrome://gpu`, or the output of notebook 00).

| # | Do | Expect | Note down |
|---|---|---|---|
| 1 | Open the playground. Run the first cell of **00**. | Status line: "Loading Python (Pyodide)…", then "Idle · Python 3.14… · graphics card available (WebGPU)". Output `Running in: emscripten`. | Seconds until the first output. Any red line in the console. |
| 2 | **00**, Run all. | NumPy loads ("Loading package numpy…"), `lab.device()` lists `webgpu: True` and an adapter, the check says *Check passed*, a grey picture with a circle appears. | The `adapter` line; `jspi`; `cross_origin_isolated` (should be False). |
| 3 | **04**, Run all. | Four checks pass, three attention pictures. | Seconds for the whole notebook. |
| 4 | **05**, Run all. | The loss settles near 0.7 (it starts near 2); "trained 4000 steps in … s"; scatter plots show two moons emerging from noise; three checks pass. | The training time it prints. |
| 5 | **01**, run the cells down to the timestamp table. | Audio player with the Kennedy recording (11 s). Model loads with progress in the status line. Text: "And so my fellow Americans, ask not what your country can do for you…". A table with timestamps. | The printed `model files: … MB, loaded in … s, running on …`; the real-time factor; whether it ran on `webgpu` or fell back (a line starting with "lab: … did not load on the graphics card"). |
| 6 | **01**, complete `word_error_rate` (or paste the solution from `tests/python/solutions.py`), run the check and the two cells after it. | *Check passed*; WER 0.0 or close. | |
| 7 | **01**, run the recording cell, press "Start recording", speak. | The browser asks for the microphone; the dialog counts down; a player with your voice; a transcript. Then press Cancel on a second try: `lab.LabError: The recording was cancelled.` Block the microphone in the address bar and try again: `PermissionError`. | Whether the recording sounds right (not too fast or slow). |
| 8 | **02**, Run all. | A voice says the sentence; the waveform drawing shows bursts; the check passes. | Size, load time, device, real-time factor. Does `DTYPE = "q8"` still sound acceptable? If WebGPU fails here, the fallback message. |
| 9 | **03**, run down to the logits cell. | A token table; ten likely next tokens (" Paris" should be near the top); `shape: (50257,)`. | Size, load time. **This is the least certain part** (`next_token_logits`). If it fails, copy the error. |
| 10 | **03**, paste the two solutions, run the rest. | Both checks pass; three generated continuations; the built-in generator prints text. | Seconds per generated token (each step re-runs the model). |
| 11 | Press **HF token**, paste a token, run the last code cell of **03** and of **05**. | A two-sentence answer; a generated picture. | Whether the model ids still exist with an inference provider; any error text. Then Download the notebook and search the file for your token: it must not be there. |
| 12 | In any notebook: write `x = pipe_or_any_lab_call(...)` **without** `await` (for example `tok = lab.tokenizer("Xenova/distilgpt2")`). | With JSPI (`lab.sync_calls()` is True) it works. | |
| 13 | Run a cell with `while True: pass`, then press **Restart**. | The page stays responsive; the cell ends with "The runtime was restarted…". | |
| 14 | Download a notebook with outputs and open it in Jupyter or upload it to Colab. | It opens; text, images and the audio player show (Colab may ask to trust HTML outputs). | Anything that looks different. |
| 15 | `npm run build && npm run db:migrate:local && npx wrangler dev`, repeat steps 2 and 5 at the address it prints. | The same results under the site's Content-Security-Policy. | Console lines that start with "Refused to …": they name what `public/_headers` must allow. |
| 16 | Open the page on a phone. | Notebooks are readable, nothing scrolls sideways. Running models there is not a goal. | |
| 17 | On the deployed site: create a teacher account, a course, and an assignment from sample **01**. Publish it. | The course page shows a join code; the assignment page shows the empty table. | Anything unclear in the wording. |
| 18 | In a private window: create a student account, join with the code, open the assignment, run the Whisper cells, wait for "Saved on the server", reload. | The work and its outputs are back after the reload. With an audio player in the outputs the notebook may pass 1 MB: then the state says "Saved on the server without N large outputs" and a notice names them. | The size of the notebook when that happens (Download, then look at the file). |
| 19 | As the student: Submit. As the teacher: reload the assignment page, open the submission, run a cell, give a grade and feedback, release. As the student: reload. | The teacher sees the outputs as submitted; the student sees grade and feedback only after the release. | |
| 20 | As the teacher: "Download all (.zip)" and "Export table (.csv)"; open the CSV in Excel or LibreOffice. | One notebook per student in the zip; names and feedback show as text in the spreadsheet. | |
| 21 | Signed out, press "Start the first lesson" on the start page and do **Text becomes tokens**: once with a wrong answer, once with a hint, then right. | The first run shows "Starting Python…" on the button. A wrong answer gets a sentence, the right one "Correct" and the next step. After the last step: "Lesson finished" and the next lesson. | Seconds until the first step is checked. Anything unclear in a step's text or a check's message. |
| 22 | Do **Scores to probabilities** (lesson 3), the first that needs NumPy, and one lesson of the attention track. | NumPy loads on the first run ("Loading package numpy…" under the steps), then steps are checked as in step 21. Formulas in the texts are typeset. | **Whether NumPy lessons work at all in the browser** (they were only run under ordinary Python here). Seconds for the first run. |
| 23 | Do two steps of a lesson signed out, then "Create a free account" on the lessons page. In another browser, sign in and open the same lesson. Finish a step there, then reload the first browser. | The two steps are done in the second browser, with your code; the third shows up in the first after the reload. After signing out, the map shows no progress. | Needs migration 0002 on the database (applied on the live one). If the line under the map says the progress is not in your account, copy what it says. |

### What was verified here, and what was not

"Here" is the machine this was built on: no graphics card, no access to jsDelivr, Hugging Face or Cloudflare.

**Two end-to-end tests fail with Chromium 157**, the browser the lessons were built with: "untrusted notebooks: scripts … never run" and "a teacher sets an assignment …", each on its last line, and the eight tests that build on the second one then do not run. Both expect a console without Content-Security-Policy errors. That Chromium writes such an error as soon as the sanitizer parses a forbidden `onerror=` or `onload=`, although the parsing happens in a detached document where nothing can run. Every other assertion of both tests passes: no handler, script or frame reaches the page, and no injected code runs. The same two tests fail on the code as it was before the lessons. With that one console line ignored, the tests of accounts, courses, the landing page and the lessons all pass (26 of 26). The tests were left as they are; they need a way to tell the page's own document from the sanitizer's.

| | Verified in this environment | Not verified |
|---|---|---|
| Notebook engine | In Chromium with real Pyodide 314.0.8 (served from the npm package): running cells, streaming, errors, top-level await, restart (also of an endless loop), keyboard, open/download round trip, drag and drop, check cells, autosave (also with full storage), 1280 and 390 px, light and dark, no console errors. The same tests pass with the new site header and with the API next to the site | Other browsers (Firefox, Safari); Pyodide loaded from the CDN |
| Accounts, courses, assignments | In Chromium against the **real Worker under `wrangler dev`** (workerd) with a **local D1** whose schema was applied by `wrangler d1 migrations apply`, and again against the Node server: a teacher signs up, makes a course and an assignment, edits the starter, publishes; a student in a second browser context joins, works, reloads, submits; the teacher sees it, runs a cell, grades, releases; the student sees the grade. Conflicts between two tabs, work while offline, the 1 MB limit, new join code, joining off, removing a student, closing, leaving, name and password changes, password reset with a link from `scripts/reset-link.ts`, deleting the account | **A real deployment; the remote D1 database** (it was not touched: the migration has only been applied to local databases); Cloudflare's limits on CPU time |
| Authorization | 50 API tests on SQLite with the real migrations: every route's validation; a student cannot read another student's work, the starter of a draft, grades before the release, or anything in a course they are not in; a teacher cannot touch another teacher's course; removed students lose access; cookie without the header secret is refused, and the reverse | |
| Session security | The attack described under "Security model", in the browser against the real Worker; malicious Markdown, stored HTML/SVG outputs, instructions and feedback: nothing runs. Pages and Pyodide run under the Content-Security-Policy of `public/_headers`, served by wrangler | The policy with the real CDN libraries (the ONNX runtime may need something more); a review by somebody else |
| Database | The migrations apply to an empty database statement by statement, and again; foreign keys; what deleting an account, a course, an assignment or an enrollment removes (SQLite and local D1) | Applying it to the remote database |
| Downloads | Zip of all submissions (names sanitized and unique, contents checked after unzipping), CSV (formula escaping checked on a student named `=HYPERLINK(...)`), single notebooks | Opening the CSV in Excel |
| Without a database | The real Worker without the D1 binding: the API answers 503, the landing page shows no account control, the app is the lessons and the playground with no sign-in button and no offer of an account, no console errors. The same on a server without any API | A real pull-request preview |
| Lessons | Every step of all ten lessons under CPython 3.13 with NumPy 2.5: the starter does not pass and fails with a message, the solution passes, the check names what is missing. In Chromium with real Pyodide: the first lesson by hand (untouched starter, wrong answer, error, hints, answer, reload in the middle, a draft kept, the recap, doing it again) and the second with its own answers at 390 px; the map; a lesson that does not exist is a 404. Progress in an account, against the real Worker with local D1: a visitor's step joins the account they create, shows up in a second browser, a step done there shows up in the first, signing out empties the browser, another account's leftovers are not taken over. The merge: order does not matter, repeating changes nothing, a save from another device that lands between the server's read and its write is merged, not overwritten (API test) | **NumPy lessons in the browser** (eight of the ten; NumPy cannot be downloaded here). Pyodide from the CDN. Real phones. Whether the texts teach well: nobody but their author has done the lessons |
| Landing page | In Chromium under the Content-Security-Policy: no console errors; both fonts from this site and nothing from anywhere else; no chunk of the app requested; one `h1`; no sideways scrolling at 1280 and 390 px, light and dark; the right account controls signed out and signed in; the calls and the lesson links lead to the right lessons, and all six notebook links open the right notebook; sign-up and sign-in started from the landing page; no animation with reduced motion; tab order and visible focus | Real phones; Firefox and Safari; how it looks before the fonts have loaded on a slow connection; a screen reader |
| Cron | `scheduled()` with a database runs the sweep; the sweep deletes exactly the expired rows (SQLite) | The trigger firing on Cloudflare |
| Email | The reset email and its single-use link on the Node server (emails handed to the test); without the binding, the dialog names the contact and the link script works against local D1 | **Sending through Cloudflare's email service** (`send_email` is commented out; the call to the binding is written the way Cell by Cell's Worker makes it and has not run) |
| Layout | Teacher home, course, assignment table, submission review, account, privacy, student home, course and assignment at 1280 and 390 px: nothing sticks out sideways; light and dark; tab order and visible focus on the course page; dialogs take and release the keyboard | A screen reader; real phones |
| NumPy | The NumPy notebooks (00, 04, 05) and the NumPy code of 01 to 03 run under CPython 3.13 with NumPy 2.5; the NumPy side of the converter and of `lab.show`/`lab.play` is tested there | **NumPy inside Pyodide in the browser** (the package cannot be downloaded here; the failure message was tested instead) |
| `lab` bridge | Against stand-ins with the same shapes as Transformers.js: conversion both ways, tensors, audio, images, caching, progress in the status line, CPU fallback, error messages; in the browser and in Node | **Real model downloads; WebGPU execution; the exact model ids;** real output formats of every pipeline |
| Tokens and probabilities | Tokenizer calls and the softmax/top-k of `next_token_probs` against a stand-in model with known logits | `AutoModelForCausalLM` with a real ONNX model (experimental) |
| Calls without `await` | JSPI was available in the test Chromium: `lab` calls work with and without `await` against the stand-ins | The same with real, long-running model calls |
| Audio | Decoding and resampling a WAV file on the page; recording from Chromium's fake microphone through the dialog; cancel; a simulated refusal | A real microphone and the real permission prompt; mp3/ogg/flac files; the Hugging Face sample file |
| Hosted models | The page-side client against a stand-in: arguments, missing token, the token never in Python, outputs, autosave or the file | **The real Inference API**, the model ids, provider routing, error texts |
| Deploy | `npm run build`; `wrangler deploy --dry-run` (bundles the Worker, lists the D1 binding and the variables) | A real deployment |
| CI | The commands of `.github/workflows/ci.yml`, run by hand | The workflow on GitHub |

## Known limits

- **No PyTorch, TensorFlow or JAX.** Pyodide has NumPy, SciPy, scikit-learn, pandas, matplotlib and pure-Python packages. Models run through Transformers.js (ONNX), for inference only.
- **No training of real models.** Training in NumPy on the CPU is fine for toy problems (notebook 05). Fine-tuning a transformer is not possible here.
- **Hardware decides.** WebGPU needs a recent Chrome or Edge (and a supported graphics card); elsewhere models run on the CPU in a single thread and are much slower. Models must fit into the memory of the tab: small models (tens to a few hundred MB) are realistic, multi-gigabyte ones are not. Every student downloads every model once.
- **Checks in the browser can be tampered with.** A student can edit a check cell, remove the tag, or report any numbers at all. The numbers a submission carries are labelled as reported by the student's browser. Grades that must be trusted need a run on a machine the student does not control; the teacher's "run it yourself" in the review view is the manual version of that.
- **The lessons are a first version.** Ten lessons, three tracks. No points, streaks, tests or certificates yet. A step is checked in the learner's browser, so "done" is the learner's word.
- **A lesson's steps go in order.** A later step cannot be opened before the earlier ones are done, and a finished step cannot be edited without starting the lesson again.
- **One teacher per course.** No co-teachers or teaching assistants, no groups, no per-student deadlines.
- **Grades are per submission.** A student who did not submit cannot be given a grade. A grade given before a re-submission stays and is marked as given for an earlier submission.
- **Leaving a course deletes the work.** A student who leaves, or is removed, loses their copy, submissions and grades in that course at once; the dialogs say so. There is no trash.
- **No history.** The server keeps the latest saved copy and the latest submission, not earlier versions.
- **Stopping a cell means restarting.** Without cross-origin isolation there is no way to interrupt Python, so the only stop is "Restart", which also forgets the variables and the loaded models (the files stay cached).
- **Cross-origin isolation is off.** The site does not send COOP/COEP headers. Turning them on would give the CPU fallback several threads, but then every cross-origin file must be served in a compatible way. That has to be tested with jsDelivr and Hugging Face first.
- **Browser storage.** The playground, the progress in the lessons and the local copies of course notebooks use localStorage (about 5 MB per site). When it is full, a notebook is kept there without outputs and the page says so; course notebooks are on the server anyway.
- **matplotlib** figures are shown after a cell on a best-effort basis that has not been tested; the samples draw with `lab.show` and SVG instead.
- **Secrets in localStorage** (the session secret, a Hugging Face token) are readable by any script that runs in the page. The sanitizer and the Content-Security-Policy are there to keep foreign scripts out; see "Security model".
- **The AI can be wrong.** A draft can have errors in its text, exercises, solutions and checks, and its checks can be too lax or too strict. The dialog and the terms say that the teacher must read and run it. The server checks the shape of a draft, not whether its solutions pass its checks.
- **The AI service and Paddle are untried against the live services.** The AI call and the sandbox address of Paddle's API are written from documentation and tested against fakes; the content-security-policy of the payment page is a best guess. See [AI drafts and the paid plan](#ai-drafts-and-the-paid-plan) for what to try first.
- **One plan, one price, one currency.** No yearly price, no seats for a department, no free trial, no coupons from the site (Paddle can do some of them, but the page does not know about them).
- **Free drafts and new accounts.** The 3 free drafts belong to an account, so a new account has 3 more; only the sign-up rate limit slows that down.
- No analytics. One cookie, the session cookie, and only for people who sign in (on the payment page Paddle's window may set its own).

## Next steps

1. **Deploy and run the checklists above**, and fix what they find: NumPy in the lessons, model ids, dtype defaults per device, the Content-Security-Policy, `next_token_logits`, the CPU limit.
2. **More of the course.** More lessons and tracks (a neural network from scratch, training with gradient descent, a tiny transformer end to end, diffusion). Then what makes people come back: points and levels, a daily goal and streaks, review of earlier lessons, a test at the end of each track, a certificate. And pages a search engine can read: the app's pages carry `noindex` today, so only the landing page can be found.
3. **Grading that can be trusted:** read nbgrader's metadata (`grade`, `solution`, `locked`, `points`) in addition to the `check` tag, lock test cells in the student view, keep hidden tests out of the student's copy, and re-run submissions in a controlled runtime (for NumPy-only work, the same notebooks run under ordinary CPython, as the tests here do).
4. **Teaching in practice:** co-teachers, extensions for single students, comments on cells, a history of submissions, email when grades are released.
5. **Hand-off to Colab** for assignments that need PyTorch or a real GPU: an "Open in Colab" action for the same `.ipynb`, with a `lab` package for Colab that offers the same calls on top of `transformers`.
6. **Runtime work:** interrupt instead of restart and multi-threaded CPU fallback (both need cross-origin isolation), a model cache page (what is downloaded, how large, delete), streaming text generation, self-hosting Pyodide and the libraries so that a class does not depend on a CDN, tests in Firefox and Safari.
7. **Larger notebooks:** store notebooks in R2 instead of D1 if 1 MB turns out to be too small for audio and image work.

## Repository layout

```
index.html                the landing page ("/"); src/landing.ts, src/landing.css
app.html, src/            the app (TypeScript); written as playground.html, courses.html, ... by the build
checkout.html             the payment page ("/checkout"); src/checkout.ts loads Paddle.js
404.html                  what an unknown address gets
lessons/                  the lessons of the self-paced course, one Markdown file each
  src/base.css            colours, fonts, buttons, header and footer, shared by the landing page and the app
  src/styles.css          the app's style sheet
  src/doodles/            the doodles (SVG, drawn by scripts/doodles.mjs)
  src/app.ts              header, navigation, which view shows
  src/views/              notebook, the lesson map and a lesson, courses, course, assignment, review, account, privacy
  src/learn/              the lessons: reading the files, the tracks, progress in this browser
  src/api.ts, session.ts  the page's side of the API; who is signed in
  src/sync.ts             autosave to the server on top of the copy in the browser
  src/notebook/           .ipynb, Markdown, sanitizer, fitting a notebook into 1 MB
  src/runtime/            the Python worker and what the page does for it
shared/limits.ts          limits and rules that server and page both use
shared/progress.ts        progress in the lessons: its shape, its limits, and the merge of two copies
shared/plan.ts            the plan: the allowance of drafts, what the AI dialog may ask, the shape of the plan's state
server/                   the API (Hono), SQLite for local runs, rate limits, the daily sweep; ai.ts (AI drafts through fal.ai), paddle.ts (Paddle's API and notices), billing.ts (the plan and the allowance), settings.ts (their environment variables)
worker/index.ts           Cloudflare Workers entry
migrations/               the D1 schema
scripts/                  dev.mjs (API + Vite), reset-link.ts, ai-try.ts and paddle-try.ts (try the AI and Paddle once), doodles.mjs (draws the doodles and the icon), lessons-json.ts (the lessons for the Python tests)
python/lab/               the lab package (Python, bundled into the worker)
notebooks/                the six sample notebooks
public/_headers           security headers for the pages and files
public/theme.js           applies the chosen theme before the first paint
wrangler.jsonc            Cloudflare: assets, Worker for /api/*, D1, cron
tests/unit/               vitest: lab against Pyodide in Node, project checks (more tests sit next to the code in src/ and server/)
tests/python/             the notebooks, the lab package and every step of every lesson under CPython
tests/e2e/                the landing page and the app in Chromium (Playwright), against the Node server and the Worker under wrangler dev
tests/stubs/              stand-ins for Transformers.js and the Hugging Face client
```

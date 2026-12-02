# Project Blueprint

A concept prototype for [cynbit.in](https://cynbit.in): a four-step project scoper that replaces
the contact form. Visitors describe their project and get a tailored plan straight away:
suggested services, Cynbit's six phases fitted to their deadline, matching case studies, risks
to check and questions for the first call.

**Live:** https://cynbit-tech.vercel.app

**Not operated by Cynbit Technologies.** It sends nothing to Cynbit and uses only public content
from their website.

Why it exists, how it was built and what it measured: [docs/REPORT.md](docs/REPORT.md).

## What it fixes

On cynbit.in today, a contact form submit that hits a network error leaves the button stuck on
"Architecting Connection..." with no error, and a reload loses the message. Here:

- answers are saved as a draft in the browser and restored after a reload
- a submit that fails or takes over 10 seconds shows a clear error and can be retried
- a retry of the same answers reuses one id, so it is never saved twice
- the whole form works without JavaScript, and nothing is hidden until scripts load

## Stack

Next.js 15 (App Router, the same major version as cynbit.in), React 19, TypeScript, Tailwind CSS 4,
PostgreSQL through [`postgres`](https://github.com/porsager/postgres), and Bun for installs and tests.

## Run it locally

Needs [Bun](https://bun.sh), PostgreSQL and, for the browser checks, Google Chrome.

```sh
bun install
createdb cynbit_blueprint
cp .env.example .env.local        # then put your connection string in .env.local
bun run db:setup
bun run dev                       # http://localhost:3000
```

Deep links prefill the form: `/?service=cloud` or `/?from=fintech-payments-evolution`.

## Checks

```sh
bun test                                    # rules, validation, API
TEST_DATABASE_URL=postgres://... bun test   # also runs the database tests; they remove their rows
bun run typecheck
bun run build && bun run start              # then, in a second terminal:
bun run e2e http://localhost:3000           # 22 browser checks, including network failure
bun run measure https://cynbit.in/contact http://localhost:3000/
```

`e2e` saves a few test leads in the database the server uses. Set `CHROME` if Chrome is not in
its default location.

## Deploy (Vercel and Supabase)

1. Create a project on [Supabase](https://supabase.com). Under **Connect**, copy two connection
   strings, and add `?sslmode=require` to the end of each:
   - the **Session pooler** string (port 5432), to create the table
   - the **Transaction pooler** string (port 6543), for the deployed app
2. Create the table from your machine with the session pooler string:
   `DATABASE_URL="<session pooler string>" bun run db:setup`.
   This also turns on row-level security, so Supabase's public API cannot read the leads.
3. Import this repository in [Vercel](https://vercel.com). It detects Next.js and Bun.
4. In the project's settings, add the environment variable `DATABASE_URL` with the transaction
   pooler string.
5. Deploy, then run `bun run e2e https://<your-deployment>` to check it.

## Layout

| Path | What it holds |
|---|---|
| `lib/catalog.ts` | Cynbit's services, phases and case studies |
| `lib/blueprint.ts` | The rules that turn answers into a plan |
| `lib/lead.ts` | Form validation |
| `lib/db.ts` | Saving leads and reading plans |
| `app/blueprint-form.tsx` | The four-step form |
| `app/api/blueprint/route.ts` | The submit endpoint |
| `app/blueprint/[id]/page.tsx` | The plan page |
| `scripts/` | Browser checks and load measurement |

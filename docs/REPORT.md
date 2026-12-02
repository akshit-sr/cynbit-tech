# Technical report: Project Blueprint for cynbit.in

*Concept prototype, December 2026. Not affiliated with or operated by Cynbit Technologies.*

**Live:** https://cynbit-tech.vercel.app · **Code:** https://github.com/akshit-sr/cynbit-tech

## Summary

Cynbit's contact page promises to "analyze your requirements and prepare a tailored strategic
overview before we connect", but collects only a name, an email and free text, and loses the
message when the network fails. This prototype replaces it with a four-step scoper that gives
the visitor an instant, tailored plan and cannot silently lose a submission.

| | cynbit.in/contact today | Prototype |
|---|---|---|
| Failed submit | Button stuck, no error, message lost on reload | Error shown, answers kept, safe retry |
| Main content on a slow phone (median LCP) | 5.0 s | 0.96 s |
| LCP minus server response time | 3.8 s | 0.6 s |
| Page weight | 1.7 MB | 142 KB |
| Visible without JavaScript | Main area blank | Whole form |
| Form fields tied to their labels | 0 of 5 | All 27 |
| Project details captured | Free text | Goals, industry, deadline, budget, notes |
| What the visitor gets back | "Inquiry Received." | A plan they can share or print |

Both measured live, five alternating runs each. See [Results](#speed).

## 1. Problem

### How the site was analysed

- **User view:** every page in the sitemap (82 URLs) was crawled, and the key flows were walked
  through at phone and desktop sizes.
- **Developer view:** the HTML and JavaScript the site ships were read, and pages were measured in
  headless Chrome with Lighthouse's mobile profile (Slow 4G, 4x CPU slowdown).
- **Verification:** each finding below was then re-checked by an independent reviewer who tried
  to disprove it. Wording they could not support was corrected or dropped.

### Findings

| # | Finding | Evidence |
|---|---|---|
| F1 | **The contact form loses leads.** If the request fails, the button stays on "Architecting Connection...", no error appears, and a reload empties the form. | The submit handler awaits the server call with no `try`/`catch`. Blocking the request in Chrome reproduced it: still stuck after 15 s, with `TypeError: Failed to fetch`. |
| F2 | **The forms ask too little and give nothing back.** `/contact` collects name, email, company, industry and a message: no service, budget or timeline. All three inquiry forms end in a fixed thank-you message. | Fields read from the shipped JavaScript of `/contact`, `/services` and `/products`. |
| F3 | **Case studies are dead ends.** None of the 13 has a contact link in its content, and all show the same "99.9% Performance, 24/7 Reliability" and share one page title. | All 13 pages fetched and compared. |
| F4 | **Content is hidden until JavaScript runs.** The server HTML sets `opacity:0` on 59 elements of the home page. On a slow phone the main area is still blank at 4 s, and LCP is 4.8 to 7.6 s over 3 runs of 7 pages (Google rates over 4 s as poor). | Server HTML, screenshots with and without JavaScript, browser timing. |
| F5 | **One icon font is two thirds of the page.** The full Material Symbols font is 1.14 MB; the 38 icons the home page uses would be about 17 KB. Until it loads, icons appear as words such as "arrow_forward". | Font files downloaded and sized; screenshots at 9.5 s. |
| F6 | **The main header button opens a newsletter popup.** "Join Us" opens the same modal that also appears 5 s into a first visit. It shows a "+25k" count beside random placeholder avatars. | Shipped layout JavaScript. |
| F7 | **Accessibility gaps.** None of the contact fields is linked to its label; none of the 68 icons on the home page is hidden from screen readers; there is no reduced-motion handling. | Server HTML and CSS. |

### Why this improvement

F1 and F2 meet at the point where a visitor becomes a client, and the page already promises
what the prototype delivers. F4 and F5 are larger and cheaper wins, but they are fixes inside
Cynbit's own code, so they are listed as [quick wins](#6-quick-wins-for-cynbit) instead, and the
prototype is built to avoid them.

An AI chatbot was considered and rejected: it adds running costs and can invent claims about
Cynbit, while fixed rules are instant, free and testable.

## 2. What was built

1. **Four short steps:** goals (Cynbit's 12 services, phrased as outcomes), context (industry,
   company, current tools), constraints (deadline, budget, notes) and contact details.
2. **An instant plan** with suggested services and why, the six phases fitted to the deadline,
   up to three matching case studies with the reason they match, risks worth checking early and
   questions for the first call.
3. **Reliable submission:** a draft kept in the browser, a 10 second timeout, a visible error and
   a retry that cannot duplicate the same answers.
4. **Deep links** from services or case studies, for example `/?from=fintech-payments-evolution`,
   which tick the matching goals and industry. This answers F3.
5. **Share and print:** the plan has a private, unguessable link and a print layout.

## 3. Technical choices

| Choice | Why |
|---|---|
| Next.js 15 App Router, React, Tailwind | cynbit.in runs Next.js 15.5 (read from the live page), so the feature can be moved into their codebase. |
| Plain rules instead of an AI model | Instant, free, deterministic and fully testable; nothing can be invented. |
| PostgreSQL (hosted on Supabase) with one table and the `postgres` driver | A lead must not be lost. One small driver, parameterized queries, no ORM. |
| A form that works without JavaScript | Every step is server-rendered and visible; scripts only add the step-by-step flow. This removes F4 at its root. |
| Inline SVG and CSS only | No icon font, no animation library: the whole page is 142 KB. |
| Bun for installs and tests | Fast, with a built-in test runner. |
| A DevTools-protocol script instead of Playwright or Lighthouse | Browser checks without extra dependencies. |

Only four runtime dependencies: `next`, `react`, `react-dom` and `postgres`.

## 4. Implementation

### Data flow

1. The form posts to `POST /api/blueprint`. With JavaScript it uses `fetch` and asks for JSON;
   without it, the browser posts and follows a redirect.
2. `parseLead` validates every field against fixed lists and length limits, and strips control
   characters.
3. `saveLead` inserts one row. Its id comes from the browser, so a retry of the same answers hits
   `on conflict do nothing` and is still reported as saved.
4. The visitor lands on `/blueprint/<id>`, where `buildBlueprint` turns the stored answers into
   the plan. That page never reads the name, email or company.

### Reliability details

- **The id changes whenever an answer changes,** so a retry is the same lead but an edit is a new one.
  If a timed-out send did reach the server and the visitor then edits and resends, both are kept.
- **The submit button is disabled while sending** and always re-enabled afterwards, so the F1
  failure mode cannot happen.
- **Database errors return 503,** and only the error code is logged; database messages can repeat
  what the visitor typed.

### Security and privacy

- Every query is parameterized.
- Server-side validation does not trust the browser.
- Bodies over 32 KB are refused.
- A hidden honeypot field catches bots.
- A global cap allows 200 new leads an hour.
- Plan pages are `noindex` and hide contact details.
- Security headers are set, and `X-Powered-By` is removed.

### Rules

The rules in `lib/blueprint.ts` are about 120 lines:
- **Services:** each picked goal maps to a Cynbit service, and some services suggest one companion
  (for example legacy migration suggests backend systems).
- **Timeline:** fixed shares of the deadline go to each of the six phases, and rounding keeps
  them contiguous.
- **Case studies:** a shared service scores 2 and a shared industry 1, and the top three are shown.
  When nothing matches, none are shown rather than padding the list.
- **Risks:** fixed rules, such as several goals in a month, health or payment data, or a migration
  with no current system described.

## 5. Results

### Tests

| Check | Result |
|---|---|
| Unit and API tests (`bun test`, with a database) | 30 pass |
| Browser checks (`bun run e2e`), locally and against the live site | 22 pass |
| The F1 bug put back on purpose (the submit's `catch` removed), then `bun run e2e` run | Caught: 4 browser checks fail, with the same `Failed to fetch` error as cynbit.in |
| Deliberate bugs planted one at a time in rules, validation and storage (for example removing the duplicate check or the length limit), then the tests run | 23 of 23 caught |
| `bun audit` | No known vulnerabilities |

Every change was also checked by an independent reviewer before it was kept. Those reviews found
one real bug, long unbroken text making the plan page scroll sideways on phones, which was fixed.

### Speed

Measured with `bun run measure` from India: five alternating runs per page, a fresh browser each
time, Lighthouse's mobile profile, December 2026. The prototype runs on Vercel with its functions
in Tokyo, next to its Supabase database.

| Page | Median LCP | Median server response | LCP minus server response | Median CLS |
|---|---|---|---|---|
| cynbit.in/contact | 4,976 ms | 1,184 ms | 3,780 ms | 0.014 |
| Prototype, live (cynbit-tech.vercel.app) | 960 ms | 329 ms | 625 ms | 0.000 |

Both pages were measured live under the same conditions. The third column removes the difference
in server response, and the gap is still 3.2 s. It comes from the icon font and from content
waiting for JavaScript, both of which the prototype avoids. A local build of the prototype gave
660 ms, so hosting adds about 0.3 s.

Page weight: 1.7 MB for cynbit.in/contact, counted from Chrome's own network events during the
audit, and 142 KB for the prototype. The measure script's transfer column reads the page's
timing data instead, which is accurate for the prototype but under-reports cynbit.in, because
browsers hide the size of cross-origin fonts from page scripts.

### Conversion

This prototype has no real traffic, so it makes no claim about conversion. To measure it, Cynbit
could send half of the visitors who click "Start discovery" to this flow for four weeks, and
compare:
- the share who start and who finish
- how often submits fail
- how many leads reach a first call

## 6. Quick wins for Cynbit

These are independent of the prototype and each is small:

1. **Add `try`/`catch`/`finally` to the contact, services and products submit handlers** (fixes F1).
2. **Request only the icons used,** with Google Fonts' `&icon_names=` parameter: 1.14 MB becomes
   about 17 KB on the home page (F5).
3. **Stop rendering content with `opacity:0` on the server.** Animate from a visible state, or use
   CSS that only applies once scripts run (F4).
4. **Point "Join Us" at the contact or careers page,** and drop the placeholder avatars (F6).
5. **Link labels to inputs, add `aria-hidden` to icons and respect `prefers-reduced-motion`** (F7).
6. **Add a "Discuss a project like this" link to each case study,** using the deep links above (F3).

## 7. Limits

- **Assumed phase shares:** they are an illustration, and the plan page says so. Cynbit's delivery
  data should replace them.
- **Case-study tags are a reading of public pages,** not Cynbit's own classification.
- **The hourly cap is global,** so a flood would also block real visitors for an hour.
- **Notes are visible to anyone with the plan link.** The page says only name and email are hidden.
- **The draft stays in the browser until sent or cleared,** including the name and email typed so
  far. Consent is never saved, so it is always a fresh choice.
- **No email is sent and nothing reaches Cynbit.** A real version would notify the sales team and
  delete old leads on a schedule.
- **Row-level security was tested on local Postgres,** not on Supabase itself. The live site
  passes all 22 browser checks against its Supabase database.
- **The live home page is rendered per request,** so the first visit after a quiet spell can be
  slower while Vercel starts a function.

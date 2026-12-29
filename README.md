# Grannio — ADU Feasibility & Cost Calculator

Free accessory dwelling unit (ADU) feasibility checker and cost calculator. Pick your
state, ADU type and size to instantly see what your city's rules allow (size, setbacks,
parking, owner-occupancy) and what a backyard ADU will cost — built from regional
construction-cost indices and published statewide ADU statutes.

**Live:** https://www.grannio.com · **Canonical host:** `www.grannio.com`

## SEO strategy

The growth engine is programmatic SEO over an un-saturated long-tail:

- `/[state]` — ADU rules + cost for **all 50 states + DC** (e.g. `/california`)
- `/[state]/[city]` — city-level ADU pages, 240+ cities (e.g. `/california/los-angeles`)
- `/cost/[type]` — cost-by-type pages (detached, garage conversion, JADU, prefab, attached)
- `/blog/[slug]` — guides targeting researched low-competition keywords
  (`how much does an adu cost`, `garage to adu conversion cost`, `california adu rules`, …)
- `/methodology` — transparency/trust page on how every estimate is derived

Retired URLs are permanent 301s, listed in `lib/redirects.ts` and wired into `next.config.ts`
(`redirects()`). Add a row there whenever a page is consolidated into another; `test/redirects.test.mts`
checks that every source is gone from the registry and every destination is live.

All pages are statically generated with canonical URLs, JSON-LD (`Article`/`FAQPage` +
`BreadcrumbList`), a dynamic Open Graph image (`next/og`), `sitemap.xml` and `robots.txt`.
Page-template meta titles/descriptions live in `lib/seo.ts` (single source of truth) and
are length-guarded by tests for every route.

The sitemap deliberately includes only pages with enough independent, verified material for
search. State pages with a published statewide standard are eligible; city pages require a
record in `lib/city-guides.ts` with an official municipal source. Other calculator routes stay
available for visitors but use `noindex` until their local rules have been researched. This avoids
asking Google to index thin, scaled location variations. Location navigation links only to indexable
state and city pages; the calculator continues to cover all locations.

### Editorial collection

The code-backed blog includes a 15-post collection targeting the plan’s cost-by-size,
plans/design, rules/permits, financing/ROI and adjacent-dwelling clusters. Each record includes a
primary keyword, six supporting terms, a current publication date, descriptive image alt text,
official sources, a decision table, FAQ data, a practical CTA and 1,200–2,500 words of rendered
copy. `SEPTEMBER_POSTS` is exported from `lib/posts.ts` and is covered by the content test so the
batch cannot silently gain duplicate or underspecified posts. The shared App Router template adds
canonical, Open Graph, Twitter, BlogPosting, FAQ and breadcrumb metadata; it also renders source
links, an on-page contents list and three related guides. As with all posts in `POSTS`, the index,
static paths and sitemap are generated automatically from the same registry.

## Calculator features

- Cost estimate by state × ADU type × size, with a **hard / soft / site cost breakdown**
- **Metro-level cost adjustment** on city pages (`cityCostMultiplier` in `lib/cost.ts`) so
  e.g. San Francisco reads higher than the California average — distinct, accurate city pages
- **Feasibility flags** (size, setbacks, parking, owner-occupancy, approval time, impact
  fees, and a **lot-coverage** check from the lot-size input) with statute citations
- **Rental income, ROI & financing** (`lib/income.ts`): monthly rent range, gross yield,
  simple payback, and an amortized **monthly loan payment** on the build cost
- **Shareable results** — the home calculator reads inputs from the URL query and reflects
  changes back (`?state=&type=&size=&lot=`), so an estimate is bookmarkable/shareable

## Monetisation

Built as a **lead marketplace**, not a consumer subscription — an ADU is a one-time,
high-ticket homeowner purchase, so recurring "Pro" access for homeowners has nothing to
renew against. Three lead types feed one backend:

1. **Builder lead-gen** (primary) — `components/BuilderLeadForm.tsx` on every city page
   (`/[state]/[city]`) and cost-type page (`/cost/[type]`), the highest-intent surfaces.
   `adu builder` / `adu contractors near me` carry $21–28 top-of-page CPC on Google Ads —
   captured here organically instead, for resale per-lead or rev-share to vetted builders.
2. **Financing lead-gen + affiliate** (secondary) — `components/FinancingSection.tsx` on
   the homepage and every state page: three verified, currently-live financing programmes
   (RenoFi, Fannie Mae HomeStyle Renovation, CalHFA ADU Grant) as informational links
   (config in `lib/financing-partners.ts` — swap in tracked affiliate URLs once a
   programme is signed, no other code changes needed), plus a financing lead form.
3. **Detailed feasibility report** — $49, positioned as a lead magnet: `ReportForm` on the
   homepage. Captures a report request lead through the same backend.
4. **Paid builder directory / white-label embed** — for builders/realtors (roadmap, not
   yet built): recurring revenue that sits on the B2B side instead of the homeowner side.

### Lead capture backend

Paid report checkout checks `report_orders` storage before opening Stripe and returns a payment link only after its pending order is saved. If the write fails, the unused session is expired when possible and checkout reports that it is unavailable.

All three forms POST JSON to `app/api/lead/route.ts` (a Node.js route handler —
not cached, every request runs live). The route never fakes success:

- **Resend** sends a real notification email if `RESEND_API_KEY` is set (`RESEND_FROM_EMAIL`
  and `LEAD_NOTIFY_EMAIL` are optional overrides — see `.env.example`).
- **Supabase** additionally persists the lead as a row if `SUPABASE_URL` +
  `SUPABASE_SERVICE_ROLE_KEY` are set (schema: `leads` table — `kind`, `name`, `email`,
  `phone`, `zip`, `state_slug`, `city`, `adu_type`, `sqft`, `lot_sqft`,
  `financing_amount`, `timeline`, `notes`, `source_path`, `created_at`). **Not yet
  provisioned** — a new Supabase project/credentials are pending; once added as env vars,
  persistence turns on with no code changes.
- If **neither** is configured, the route returns an explicit `503` with a real error
  message — never a dummy "submitted!" state. Every form shows that error plus a working
  `mailto:` fallback so a lead is never silently dropped.
- A hidden honeypot field (`company`) silently no-ops bot submissions.

Pure validation/formatting logic (`validateLeadPayload`, `buildLeadNotificationText`,
`leadEmailSubject`) lives in `lib/lead.ts`, fully unit-tested alongside the original
`buildLeadMailto` fallback helpers.

## Rendering and caching

Every route is prerendered at build and uses **ISR with a 1-week `revalidate`** (`604800`s,
set on each route segment). Pages are served from Next's **ISR cache** as prerendered HTML with immutable static assets
(`max-age=31536000, immutable`), so origin compute is near zero. The long revalidation window means
each page regenerates at most once/week (negligible invocations) while staying fresh if the
underlying data changes and the app is redeployed. There are **no runtime external/API
calls** (the calculator is pure client-side math), so there are no API failure modes to
handle.

## Stack

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · hosted on Helm7 (Falkenstein), built from `master`. The calculator
is pure client-side math (`lib/cost.ts`, `lib/feasibility.ts`, `lib/states.ts`) — no DB
required for the free tier.

## Develop

```bash
npm install
cp .env.example .env.local   # fill in RESEND_API_KEY (+ SUPABASE_* once provisioned)
npm run dev      # http://localhost:3000
npm test         # cost + feasibility + data-integrity + lead-payload unit tests
npm run build    # static export of all programmatic pages
```

### Manual follow-ups still required

- **Supabase**: a new project/credentials are pending (the previous org hit its 2-project
  free-tier limit) — once given, set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` as a Helm7
  variable and lead persistence turns on automatically.
- **Resend**: no API key configured yet — sign up, verify a sending domain (or use the
  `onboarding@resend.dev` default for testing), and set `RESEND_API_KEY` as a Helm7 variable for lead
  notification emails to actually send.
- **Stripe webhook**: register the endpoint on the `www` host (`https://www.grannio.com/api/webhooks/stripe`).
  The bare domain 308-redirects to `www` at the ingress and Stripe does not follow redirects.

## Analytics

GA4 through `lib/openhelm-analytics.tsx` (from the shared `openhelm-analytics` service). Unset
`NEXT_PUBLIC_GA_MEASUREMENT_ID` means no script and no events. The root layout's consent boundary
loads the tag and sends events only after the visitor opts in; refusal and later revocation stop
measurement. Custom events are typed in `lib/analytics-events.ts`; `purchase` is decided by
`lib/analytics-purchase.ts` from the Stripe session the success page retrieves. Grannio has no
accounts or internal user id, so consented visitors are identified only as `oh_plan=anonymous`;
`oh_user_ref` and `oh_is_test` are not sent. The canonical active-return tracker emits
`oh_first_visit` and `oh_active_return` after consent. Tests:
`test/analytics.test.mts`, `test/analytics-track.test.mts`, `test/active-return.test.mts`,
`test/analytics-failures.test.mts`.

## Error tracking and feedback

Sentry project `grannio_web` (org `maxed-labs`) collects errors, logs and user feedback. Set `NEXT_PUBLIC_SENTRY_DSN`
and `SENTRY_DSN` as Helm7 variables (see `.env.example`); without them nothing is reported and the feedback link says
so. Everything sent passes through `lib/scrub.ts`. Server code reports problems with `captureServerError` from
`lib/observability.ts`: pass ids, codes and counts only, never names, emails or free text. Browser code that fails before
any response (a lead or checkout request that never reached the server) reports with `captureClientMessage` from the same
module. Refusals for missing storage are reported as messages, and Stripe webhook persistence errors are reported per step.

The Sentry scrubber (`lib/scrub.ts`) redacts secrets of any length, backs up to a clean boundary when it truncates, and fails closed; its regression tests are in `test/scrub-hardening.test.mts`.

## Data & disclaimers

Cost figures are planning estimates from 2024–2025 ADU cost ranges scaled by a regional
cost index. Rule data reflects statewide ADU statutes (cited per state). Always confirm
with your city planning department and a licensed contractor before relying on any output.

## Browser analytics

GA4 is configured with `NEXT_PUBLIC_GA_MEASUREMENT_ID`. The reviewed value action is `calculator_used` (Uses the calculator). Portfolio returns use `active-return-v1`: a visible visit followed by a trusted interaction in a new session, at least three hours later and within seven days. Thirty idle minutes separate sessions; timers and passive tabs do not count. These are consented browser cohorts, not cross-device or native-app retention. Only complete seven-day cohorts can be compared.

The generated return modules come from OpenHelm/shared/src through Products/_services/openhelm-analytics. Keep existing consent gates, exclude explicit test identities (`oh_is_test`), and run the return contract tests alongside the full test suite before release. Register the `oh_cohort_date` and `oh_return_contract` event dimensions in the selected GA property.

Generated Node analytics tests assert the empty error count without narrowing the mutable collection to `never[]`; storage-error checks remain unchanged.

2026-11-06: The shared GA bootstrap disables implicit page views before startup, so the explicit route tracker owns the initial and subsequent SPA page views. Product value and active-return events remain enabled.

Page-view deduplication uses the actual browser URL at emission, preventing a stale React snapshot from double-counting URL hydration. The four-case Node check runs as `pageview-startup.check.mjs`, independently of Vitest discovery.

Articles show an editorial byline and publish their reading time in the article structured data.

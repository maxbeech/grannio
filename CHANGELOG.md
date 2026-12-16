## 2026-12-16: Rockville ADU guide (content refresh)

- **Why.** The weekly lifecycle pass gave `/maryland/rockville` a REFRESH verdict (11 impressions, position 8.1 over 90 days). The page said the city had no verified ordinance summary and was `noindex`.
- **What changed.** A sourced Rockville guide is added to `lib/city-guides.ts`, citing the city Accessory Buildings and Dwellings page: one ADU per lot, attached and detached conditions, owner occupancy and common ownership, parking, and permit and rental-license steps. Because a guide record is what makes a city page indexable, the page now carries an index robots tag and is in the sitemap.
- **Tests.** Rockville-specific checks are added to `test/content.test.mts`. The city page size limit is left for the reader to confirm with zoning, since the city page and later amendments may differ.

## 2026-12-11: Links and keyword sweep

- State pages now list their own ADU guides plus five national guides, and every guide links to its state page and matching cost-by-type pages (`lib/post-links.ts`). `adu-vs-jadu` rewritten with a definition, comparison table and FAQ for the JADU queries Search Console shows. Plan and consolidation proposals: `docs/seo_geo_content_plan.md`, `docs/link-keyword-sweep-2026-12-11.md`.

## 2026-12-05 · Article byline and reading time

- Keep the visible editorial byline and include each article's calculated reading time in its structured data.


## 2026-12-10

- Sentry logs quota: the console integration now forwards only `warn` and `error` to Sentry logs. `log` and `info` lines stay in the host logs. The previous setting sent every console line, which used up the shared monthly logs allowance.

## 2026-11-24: Refresh the ADU impact fees guide

- **Why.** The weekly lifecycle pass gave `adu-impact-fees` a REFRESH verdict (23 impressions, position 16.2 over 90 days).
- **What changed.** The Washington paragraph said the state had no impact fee rule for ADUs. RCW 36.70A.681(1)(a) caps ADU impact fees at 50% of the principal-unit fee, so the claim is corrected and the statute is cited. The California paragraph cites the current ADU statute (Government Code §66314 and following, formerly §65852.2) and explains the floor-area ratio used for ADUs over 750 sq ft. Sources are listed, and an internal link to the Washington ADU rules guide is added. Its date is now 2026-11-24 after this substantive update.
- **Tests.** `test/adu-impact-fees-refresh.test.mts` is added to the `npm test` chain.

## 2026-11-14: Report checkout storage guard

- Check order storage before creating a report checkout and withhold the payment link if the pending order cannot be saved. Expire the unused Stripe session when possible.
- Update Next.js and Sentry to patched releases.

# Changelog

## 2026-12-08: Guide to ADUs built without a permit

- Added `adu-without-permit`, covering the consequences of an unpermitted ADU, California's AB 2533 amnesty for units built before 1 January 2020, and a planning scope from the cost engine. The engine figures are full-conversion estimates, not legalisation quotes, and the post says so.
- Sources are the Piedmont, Oakland, Hayward, HCD and Seattle pages. The FAQ, byline and reading time follow the existing guide template.
- Tests: `test/content.test.mts` passes for the new post (2,455 checks, 0 failed); the full `npm test` chain passes.

## 2026-12-01: Consent-gated journey analytics

- Added an explicit anonymous analytics choice; the Google tag and journey events remain off until consent and stop when consent is withdrawn.
- Set `oh_plan=anonymous` before journey events. Grannio has no accounts or internal user id, so it sends no `oh_user_ref`; its auth cannot carry a test marker, so no `oh_is_test` is sent and the test-user dimension remains blank. A one-time paid report is not an active plan.
- Kept the shared `active-return-v1` tracker, including its visible interaction, idle-session, three-hour, and seven-day contract. Added Sentry capture for tag loading and tracker failures.
- Added consent, identity-marker, event-order, and failure-capture regression checks.

## 2026-11-10: Consolidate the two Washington ADU law guides

- **Why.** Search Console showed `washington-adu-law-hb-1337` at 3 impressions (position 25) and `washington-state-adu-rules` at 51 impressions, both on the same Washington ADU law query. The lifecycle verdict was CONSOLIDATE.
- **What changed.** `washington-state-adu-rules` is the survivor. It gains the "Two ADUs per lot" section and the "What it means for you" section from the HB 1337 guide. Its parking bullet now matches the rule the HB 1337 guide and the House bill report describe: no off-street parking for an ADU within half a mile of a major transit stop, with local rules elsewhere. Its date is now 2026-11-10 after this substantive update.
- **Redirect.** `/blog/washington-adu-law-hb-1337` returns a 301 to `/blog/washington-state-adu-rules`. The redirect lives in `lib/redirects.ts`, wired into `next.config.ts` `redirects()`, and is tested by `test/redirects.test.mts`. The HB 1337 post and its image are removed.
- **Not changed.** The survivor's 5-foot setback and 1,000 sq ft statements could not be confirmed from the sources checked on 2026-11-10 and are unchanged. They need a check against the enacted RCW text.

## 2026-11-06: active return measurement

- Record first measured visits and intentional returns using the shared three-hour, seven-day browser contract.
- Preserve the product analytics boundary and add regression tests for passive tabs, continuous sessions, consent and storage errors.

## 2026-11-04: Content refresh for the California ADU rules and building codes guides

- **Why.** Search Console showed both guides in striking distance (`california-adu-rules-2026`, 58 impressions over 90 days; `adu-building-codes`, 41). Neither post cited a source for its legal and code claims.
- **California ADU rules.** Added a front-setback point (a front setback cannot block an ADU of up to 800 sq ft that keeps to the 4-foot side and rear setbacks) and the JADU owner-occupancy exception (it can still apply where the JADU shares the main house's bathroom). Added sources: the HCD ADU Handbook page and Government Code §66314.
- **ADU building codes.** Replaced the sprinkler sentence that said California "exempted ADUs from the sprinkler mandate in 2020", which the sources did not confirm, with the rule as the sources describe it: an ADU generally does not need sprinklers when the main house has none, and cannot force sprinklers into the existing home. Added the same two sources.
- **Not changed.** The visible post dates stay as they were: the HCD handbook and statute pages returned 403 from the review environment, so the wording is checked against search-result summaries of the statute and HCD letters, not the official text. Re-check against the handbook before the next date bump.

## 2026-11-03: Pending report order survives a dropped Supabase connection (GRANNIO_WEB-7)

- **Cause.** After Stripe created the Checkout Session, the write of the pending `report_orders` row failed with `TypeError: fetch failed` (supabase-js returns this as an error with an empty code rather than throwing). Two events within 25 seconds, none since. The buyer was not affected: checkout carries on, and the Stripe webhook recovers a paid order that has no pending row.
- **Fix.** `insertPendingOrder` (`lib/report-orders.ts`) retries once after 750ms when the failure is a dropped connection. It checks for the row first, since the first request may have landed with only the reply lost, so a session never gets two rows. A real database refusal (any error with a code) is returned straight away and reported as before. Tests: `test/report-orders.test.mts`.

## 2026-10-25: Stop reporting scanner probes as errors

- **Why.** Crawlers and exploit scanners POST to a page with `Accept: text/x-component`, a made-up `Next-Action` id and an `x-middleware-subrequest` header. Next.js refuses the request, then throws `Invariant: Expected RSC response, got text/plain` and Sentry opened an issue for each. Nothing was wrong with the app.
- **Change.** `lib/sentry-probe-filter.ts` (`isScannerProbeEvent`) drops exactly that error when the request is a POST carrying an RSC or action marker. It runs first in `beforeSend` in `lib/sentry-options.ts`. Any other error, including other invariants, still reports. `proxy.ts` now answers 400 to any request carrying `x-middleware-subrequest`, which only Next itself sets.
- **Also.** `captureServerError` (`lib/observability.ts`) now keeps the message of a non-Error failure through `toError`. A Supabase error from the pending report order insert was reported as `Error: [object Object]` (GRANNIO_WEB-6) and hid the real cause. Test: `test/observability.test.mts`.
- **Tests.** The filter and `sharedSentryOptions().beforeSend` are covered in the probe filter test.

## 2026-10-19: On-page SEO fix for the California ADU rules guide

- The `california-adu-rules-2026` meta description was 167 characters, past the ~160 that desktop search results show. It is now 151 characters and keeps the same key facts.

## 2026-10-19: llms.txt added for AI assistants

- `/llms.txt` was a 404 (the Next.js error page with a `noindex` meta), so AI assistants had no short, machine-readable description of the product or its key pages. `public/llms.txt` now serves a summary, the canonical host and links to the methodology, state, cost and blog pages.

## 2026-10-07: Encoded-dot probes get a 404, not a 500

- A scanner requesting `/robots%2etxt` made Next match the `[state]` page and crash on a cache-kind mismatch ("Invariant: app-page handler received invalid cache entry APP_ROUTE"): a 500 and a Sentry issue. `proxy.ts` now answers 404 for any path containing an encoded dot (`%2e`), which no real URL here uses. Covered by `test/proxy.test.mts`.

## 2026-10-07: Sentry scrubber security pass

- **Long secrets.** JWTs, bearer tokens, vendor keys (`sk_`, `whsec_`, `hlm_sk_`, `sntrys_`) and `key=value` secrets of any length are now redacted whole. The old bounded patterns left the tail of anything longer than their limit.
- **Truncation.** The 10k cut backs up to the previous delimiter, so half a secret can never survive at the boundary.
- **Encodings, URLs and key names.** URL queries and fragments (OAuth and magic-link tokens), percent-encoded emails, `Bearer%20...`, `token%3D...`, escaped JSON, `Authorization: Basic ...`, connection-string credentials and keys such as `passwd`, `pwd`, `jwt` and `Set-Cookie` are covered at any depth.
- **Fail closed, no bypass.** Events, transactions, breadcrumbs and logs are dropped if scrubbing throws. A second deep pass scrubs stack-frame vars, spans, contexts and tags, feedback events included (only the reporter's own `contexts.feedback` and user are kept).
- **Tests.** `test/scrub-hardening.test.mts` covers long JWTs, varied key lengths, secrets straddling the truncation boundary, hostile 20k strings, key variants and fail-closed behaviour.

## 2026-10-06

- Refreshed the editorial collection’s rolling publication dates for the current seven-day window.

## 2026-10-06: Sentry standard

- Errors, logs and user feedback now go to the `grannio_web` Sentry project. One shared options helper
  (`lib/sentry-options.ts`) drives the browser, server and edge inits; the old `sentry.*.config.ts` files are gone.
- Console output is forwarded as Sentry logs. A single scrubber (`lib/scrub.ts`) redacts emails, phone numbers,
  tokens, API keys and secret fields in events, logs, breadcrumbs and transactions. It is linear-time, truncates
  long strings, and drops the item rather than sending it raw if scrubbing fails. Query strings are stripped from URLs.
- Failures that used to be a `console.error` (lead capture, Stripe checkout and webhook, report success page) now
  raise a Sentry issue through `captureServerError`, with ids and codes only. Added `error.tsx` and `global-error.tsx`.
- A "Feedback" link in the header and a "Send feedback" link in the footer open Sentry's feedback form. Browser
  traffic goes through a randomised tunnel route so ad blockers do not drop it.

## 2026-09-30

- Refreshed the September collection’s publication dates into the active seven-day editorial window.

- Instrumented user journeys for OpenHelm. Refreshed `lib/openhelm-analytics*` from the shared service and added
  the events OpenHelm reads: `calculator_used`, `report_form_started`, `begin_checkout`, `checkout_failed`,
  `checkout_cancelled`, `purchase`, `purchase_confirmation_failed`, `lead_form_started`, `lead_submitted` and
  `lead_failed`. All go through the typed map in `lib/analytics-events.ts`; nothing is sent unless
  `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set. Failure events carry a short code (`http_502`, `network_error`), never text.
- `purchase` is sent by the `/report/success` page only after the server confirms the Stripe Checkout Session is
  paid, one-off and for the $49 report. It fires once per session id per browser. Grannio has no accounts, so
  there is no `oh_user_ref` or `oh_plan`; visitors stay anonymous.
- Moved the report price constants to `lib/report-price.ts` (re-exported from `lib/stripe.ts`) so client code can
  read them without bundling Stripe.

## 2026-09-30: Hosting moved from Vercel to Helm7

- Runs on Helm7 (a Next.js image built from `master`, on the Falkenstein node) instead of
  Vercel. Same domains, same Supabase project; production variables were copied across
  unchanged. The bare domain 308-redirects to `www.grannio.com` at Helm7's ingress, so the
  Stripe webhook must stay registered on the `www` host.
- `npm start` honours `PORT` (`next start -p ${PORT:-3000}`), which Helm7 assigns.
- Removed the `deploy` script (Vercel CLI) and the `VERCEL_ENV` Sentry environment lookups
  (now `NODE_ENV`).
- `test/no-vercel.test.mts` keeps Vercel packages, scripts, headers and env checks out
  (part of `npm test`).

## 2026-09-25

- Added a publication-gated 15-post ADU editorial collection across cost, plans, permits,
  financing, California policy and prefab-versus-site-built decisions.
- Added official source listings, accessible on-page contents, category/date archive metadata and
  per-post Twitter card metadata to the typed blog path.
- Added content-contract coverage for keyword metadata, source quality, FAQs, word counts,
  publication dates and internal next-step links.

## 2026-09-21

- Made `https://www.grannio.com` the single source of truth for metadata, JSON-LD, robots and sitemap URLs.
- Stabilised sitemap modification dates and restricted sitemap inclusion to pages with verified, independent source material.
- Added source-backed Atlanta and Augusta ADU guidance; unsourced programmatic state and city routes now use `noindex` until researched.
- Fixed the standalone TypeScript test-check configuration and table-content narrowing.

Generated Node analytics tests assert the empty error count without narrowing the mutable collection to `never[]`; storage-error checks remain unchanged.

2026-11-06: The shared GA bootstrap disables implicit page views before startup, so the explicit route tracker owns the initial and subsequent SPA page views. Product value and active-return events remain enabled.

Page-view deduplication uses the actual browser URL at emission, preventing a stale React snapshot from double-counting URL hydration. The four-case Node check runs as `pageview-startup.check.mjs`, independently of Vitest discovery.

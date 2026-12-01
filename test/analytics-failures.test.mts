// Journey events and failure capture. The journey contract (event names the OpenHelm
// "User journeys" table reads), handled-failure reporting through the real Sentry SDK
// (beforeSend records the event and returns null, so nothing leaves the process), and the
// two routes that refuse a visitor when storage is not configured.
// Run: tsx test/analytics-failures.test.mts
import * as Sentry from "@sentry/nextjs";
import { readFileSync } from "node:fs";

let pass = 0, fail = 0;
function check(name: string, cond: boolean, extra = "") {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.error(`  FAIL ${name} ${extra}`); }
}

// --- Sentry: a real init with a fake DSN; every outgoing event is kept here, not sent ---
const DSN = "https://public@o0.ingest.sentry.io/0";
process.env.NEXT_PUBLIC_SENTRY_DSN = DSN;
process.env.SENTRY_DSN = DSN;
const sent: Sentry.ErrorEvent[] = [];
Sentry.init({
  dsn: DSN,
  beforeSend(event) { sent.push(event); return null; },
});
// The SDK hands events to beforeSend on a microtask chain (nothing is sent when it returns
// null), so a macrotask tick is enough for everything captured so far to have arrived.
const reported = async () => { await new Promise((resolve) => setTimeout(resolve, 50)); return sent.splice(0); };

// --- analytics: window stub and a GA id, as the browser would have ---
const win: { dataLayer?: unknown[]; localStorage: { getItem(key: string): string | null; setItem(key: string, value: string): void } } = {
  localStorage: { getItem: () => "granted", setItem: () => undefined },
};
(globalThis as unknown as { window: unknown }).window = win;
process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = "G-TEST12345";
const { trackEvent } = await import("../lib/analytics-events.ts");

// The events the OpenHelm "User journeys" table reads. If one is renamed in code, this list
// and the table must change together, or the journey goes blind.
const JOURNEY_EVENTS = [
  "calculator_used", "report_form_started", "begin_checkout", "checkout_failed",
  "checkout_cancelled", "purchase", "purchase_confirmation_failed",
  "lead_form_started", "lead_submitted", "lead_failed",
];
const src = readFileSync(new URL("../lib/analytics-events.ts", import.meta.url), "utf8");
for (const name of JOURNEY_EVENTS) check(`journey event ${name} is in the typed map`, src.includes(`  ${name}: `), name);

trackEvent("checkout_failed", { reason: "network_error" });
trackEvent("lead_failed", { lead_kind: "builder", reason: "network_error" });
trackEvent("purchase_confirmation_failed", { reason: "lookup_failed" });
const pushed = (win.dataLayer ?? []).map((c) => Array.from(c as ArrayLike<unknown>)[1]);
check("failure events reach the dataLayer in order", JSON.stringify(pushed) === '["checkout_failed","lead_failed","purchase_confirmation_failed"]', JSON.stringify(pushed));

// --- client handled failures: captured when no response arrived, not for 4xx/5xx ---
const realFetch = globalThis.fetch;
const stubFetch = (impl: () => Promise<unknown>) => { globalThis.fetch = impl as unknown as typeof fetch; };
const json = (status: number, body: unknown) => async () => ({ ok: status < 400, status, json: async () => body });
const { submitLead } = await import("../components/lead-submit.ts");
const { submitReportCheckout } = await import("../components/report-checkout.ts");

await reported();
stubFetch(async () => { throw new TypeError("Failed to fetch"); });
const leadNet = await submitLead({ kind: "financing", email: "a@b.co" });
let events = await reported();
check("lead network failure returns network_error", leadNet.code === "network_error");
check("lead network failure is captured once", events.length === 1, `got ${events.length}`);
const leadEv = events[0];
check("lead capture carries scope, step, kind and code",
  leadEv?.tags?.scope === "lead/submit" && leadEv?.extra?.step === "fetch" && leadEv?.extra?.kind === "financing" && leadEv?.extra?.code === "network_error",
  JSON.stringify({ tags: leadEv?.tags, extra: leadEv?.extra }));
check("lead capture message names the stalled request", leadEv?.message === "Lead request failed before a response", String(leadEv?.message));

stubFetch(json(502, { error: "We couldn't submit that just now." }));
await submitLead({ kind: "builder", email: "a@b.co" });
check("lead 502 is not captured on the client (the server captures it)", (await reported()).length === 0);

stubFetch(async () => { throw new TypeError("Failed to fetch"); });
await submitReportCheckout({ email: "a@b.co" });
events = await reported();
check("checkout network failure is captured with its own scope",
  events.length === 1 && events[0].tags?.scope === "checkout/report-client" && events[0].extra?.code === "network_error",
  JSON.stringify(events.map((e) => ({ tags: e.tags, extra: e.extra }))));

stubFetch(json(503, { error: "not connected" }));
await submitReportCheckout({ email: "a@b.co" });
check("checkout 503 is not captured on the client", (await reported()).length === 0);
globalThis.fetch = realFetch;

// --- server: a non-Error (Supabase/PostgrestError shape) keeps its message ---
const { captureServerError } = await import("../lib/observability.ts");
captureServerError({ message: "duplicate key value violates unique constraint", code: "23505" }, { scope: "api/checkout/report", step: "pending_order_insert", code: "23505" });
events = await reported();
const pgValue = events[0]?.exception?.values?.[0]?.value;
check("PostgrestError-shaped failure is reported with its message, not [object Object]",
  pgValue === "duplicate key value violates unique constraint (23505)", String(pgValue));
check("PostgrestError code is kept as context", events[0]?.extra?.code === "23505", JSON.stringify(events[0]?.extra));

// --- server routes that refuse visitors when storage is not configured ---
// The server half runs without a window, as Node does. openhelm-mail refuses to load in a
// browser-like scope, so the stub the browser checks used must be gone first.
delete (globalThis as unknown as { window?: unknown }).window;
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.RESEND_API_KEY;
delete process.env.OPENHELM_API_KEY;
delete process.env.OPENHELM_MAIL_INBOX_ID;

const { POST: checkoutPost } = await import("../app/api/checkout/report/route.ts");
const checkoutRes = await checkoutPost(new Request("https://www.grannio.com/api/checkout/report", {
  method: "POST", headers: { "Content-Type": "application/json", origin: "https://www.grannio.com" },
  body: JSON.stringify({ email: "a@b.co", sourcePath: "/" }),
}));
events = await reported();
check("checkout without Supabase answers 503", checkoutRes.status === 503, String(checkoutRes.status));
check("checkout blocked by config is captured as a message",
  events.length === 1 && events[0].message === "Report checkout blocked: Supabase is not configured" && events[0].tags?.scope === "api/checkout/report",
  JSON.stringify(events.map((e) => ({ message: e.message, tags: e.tags }))));

const { POST: leadPost } = await import("../app/api/lead/route.ts");
const leadRes = await leadPost(new Request("https://www.grannio.com/api/lead", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ kind: "builder", email: "a@b.co" }),
}));
events = await reported();
check("lead without storage or email answers 503", leadRes.status === 503, String(leadRes.status));
check("lead refused by config is captured with its kind",
  events.length === 1 && events[0].message === "Lead refused: neither storage nor email is configured" && events[0].extra?.kind === "builder",
  JSON.stringify(events.map((e) => ({ message: e.message, extra: e.extra }))));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);

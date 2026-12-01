// trackEvent puts the event on the dataLayer only when a measurement id is set. The id is
// read when the module loads, so the "unset" case runs this file again in a child process.
// Run: tsx test/analytics-track.test.mts
import { execFileSync } from "node:child_process";

let pass = 0, fail = 0;
function check(name: string, cond: boolean, extra = "") {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.error(`  FAIL ${name} ${extra}`); }
}

const consentStorage = new Map<string, string>();
const win: { dataLayer?: unknown[]; localStorage: { getItem(key: string): string | null; setItem(key: string, value: string): void }; location: { href: string } } = {
  localStorage: { getItem: key => consentStorage.get(key) ?? null, setItem: (key, value) => { consentStorage.set(key, value); } },
  location: { href: "https://grannio.com/" },
};
(globalThis as unknown as { window: unknown }).window = win;

if (process.argv[2] === "off") {
  delete process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const { trackEvent } = await import("../lib/analytics-events.ts");
  const recorded = trackEvent("checkout_cancelled", {});
  process.exit(recorded === false && win.dataLayer === undefined ? 0 : 1);
}

const child = (() => {
  try {
    execFileSync(process.execPath, ["--import", "tsx", process.argv[1], "off"], {
      env: { ...process.env, NEXT_PUBLIC_GA_MEASUREMENT_ID: "" },
      stdio: "pipe",
    });
    return true;
  } catch {
    return false;
  }
})();
check("unset id records nothing and pushes no dataLayer", child);

process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = "G-TEST12345";
const { ANALYTICS_CONSENT_KEY, writeAnalyticsConsent } = await import("../lib/analytics-consent.ts");
const { identify } = await import("../lib/openhelm-analytics.tsx");
const { trackEvent } = await import("../lib/analytics-events.ts");
check("events are blocked until analytics consent", trackEvent("lead_submitted", { lead_kind: "builder" }) === false && win.dataLayer === undefined);
writeAnalyticsConsent(win.localStorage, "granted");
check("anonymous plan property is identified after consent", identify({ plan: "anonymous" }) === true);
check("set id records the event", trackEvent("lead_submitted", { lead_kind: "builder" }) === true);
check("plan property is queued before the first journey event", JSON.stringify((win.dataLayer ?? []).map((c) => Array.from(c as ArrayLike<unknown>))) === '[["set","user_properties",{"oh_plan":"anonymous"}],["event","lead_submitted",{"lead_kind":"builder"}]]', JSON.stringify(win.dataLayer));

check("payload is an arguments object, the only shape gtag.js acts on", Object.prototype.toString.call(win.dataLayer?.[0]) === "[object Arguments]");
identify({ userRef: "0123456789abcdef", plan: "free", authMetadata: { is_test: true } });
const testProps = Array.from(win.dataLayer?.[2] as ArrayLike<unknown>);
check("trusted auth test marker is sent as oh_is_test=true", JSON.stringify(testProps[2]) === '{"oh_user_ref":"0123456789abcdef","oh_is_test":"true","oh_plan":"free"}', JSON.stringify(testProps));
identify({ userRef: "fedcba9876543210", plan: "free", authMetadata: { is_test: false } });
const userProps = Array.from(win.dataLayer?.[3] as ArrayLike<unknown>);
check("real account properties omit oh_is_test", JSON.stringify(userProps[2]) === '{"oh_user_ref":"fedcba9876543210","oh_plan":"free"}', JSON.stringify(userProps));
consentStorage.set(ANALYTICS_CONSENT_KEY, "denied");
check("events stop after analytics consent is withdrawn", trackEvent("lead_submitted", { lead_kind: "builder" }) === false && win.dataLayer?.length === 4);

const { testUserProperty } = await import("../lib/analytics-identity.ts");
check("auth test marker is included only when metadata says is_test true", testUserProperty({ is_test: true }) === "true");
check("auth test marker is absent for real and unmarked users", testUserProperty({ is_test: false }) === undefined && testUserProperty({}) === undefined && testUserProperty(undefined) === undefined);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);

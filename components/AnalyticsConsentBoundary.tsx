"use client";

import { useSyncExternalStore } from "react";
import OpenHelmAnalytics, { identify } from "@/lib/openhelm-analytics";
import { ANALYTICS_CONSENT_CHANGE_EVENT, getAnalyticsConsent, subscribeAnalyticsConsent, writeAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics-consent";

function setConsent(value: AnalyticsConsent) {
  writeAnalyticsConsent(window.localStorage, value);
  if (value === "granted") identify({ plan: "anonymous" });
  else window.gtag?.("consent", "update", { analytics_storage: "denied" });
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_CHANGE_EVENT));
}

export default function AnalyticsConsentBoundary() {
  const consent = useSyncExternalStore(subscribeAnalyticsConsent, getAnalyticsConsent, () => null);

  function choose(value: AnalyticsConsent) {
    try {
      setConsent(value);
    } catch (error) {
      console.error("[openhelm-analytics] Could not save analytics consent", error);
    }
  }

  return (
    <>
      {consent === "granted" && <OpenHelmAnalytics />}
      {consent === null && (
        <aside aria-label="Analytics preferences" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-3xl rounded-xl border border-slate-300 bg-white p-5 shadow-xl">
          <p className="font-semibold text-slate-900">Your privacy choices</p>
          <p className="mt-1 text-sm text-slate-600">Allow anonymous analytics to help us improve Grannio. The calculator works either way.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => choose("granted")} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Allow analytics</button>
            <button type="button" onClick={() => choose("denied")} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Continue without analytics</button>
          </div>
        </aside>
      )}
      {consent !== null && (
        <button type="button" onClick={() => choose(consent === "granted" ? "denied" : "granted")} className="fixed bottom-2 left-2 z-40 rounded bg-white/90 px-2 py-1 text-xs text-slate-600 shadow">
          {consent === "granted" ? "Disable analytics" : "Enable analytics"}
        </button>
      )}
    </>
  );
}

export const ANALYTICS_CONSENT_KEY = "grannio:analytics-consent";
export const ANALYTICS_CONSENT_CHANGE_EVENT = "grannio:analytics-consent-change";

export type AnalyticsConsent = "granted" | "denied";

export function readAnalyticsConsent(storage: Pick<Storage, "getItem">): AnalyticsConsent | null {
  const value = storage.getItem(ANALYTICS_CONSENT_KEY);
  return value === "granted" || value === "denied" ? value : null;
}

export function writeAnalyticsConsent(storage: Pick<Storage, "setItem">, value: AnalyticsConsent): void {
  storage.setItem(ANALYTICS_CONSENT_KEY, value);
}

export function hasAnalyticsConsent(storage: Pick<Storage, "getItem">): boolean {
  try {
    return readAnalyticsConsent(storage) === "granted";
  } catch {
    return false;
  }
}

export function getAnalyticsConsent(): AnalyticsConsent | null {
  try { return readAnalyticsConsent(window.localStorage); }
  catch { return null; }
}

export function subscribeAnalyticsConsent(notify: () => void): () => void {
  window.addEventListener("storage", notify);
  window.addEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, notify);
  };
}

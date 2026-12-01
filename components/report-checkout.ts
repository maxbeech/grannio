import type { ReportCheckoutPayload } from "@/app/api/checkout/report/route";
import { analyticsFailureReason } from "@/lib/analytics-events";
import { captureClientMessage } from "@/lib/observability";

export interface CheckoutResult {
  ok: boolean;
  url?: string | null;
  error?: string;
  /** Short failure code for analytics (`http_502`, `network_error`). */
  code?: string;
}

/** POST to /api/checkout/report to start a $49 Stripe Checkout session. Never throws. */
export async function submitReportCheckout(payload: ReportCheckoutPayload): Promise<CheckoutResult> {
  try {
    const res = await fetch("/api/checkout/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || "Something went wrong — please try again.", code: analyticsFailureReason(res.status) };
    return { ok: true, url: data.url };
  } catch {
    // No response, so /api/checkout/report never ran and cannot report it. A stalled
    // purchase must leave a trace: this is the one place it is visible.
    captureClientMessage("Report checkout request failed before a response", { scope: "checkout/report-client", step: "fetch", code: "network_error" });
    return { ok: false, error: "Network error — please check your connection and try again.", code: analyticsFailureReason(null) };
  }
}

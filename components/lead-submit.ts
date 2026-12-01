import type { LeadPayload } from "@/lib/lead";
import { analyticsFailureReason } from "@/lib/analytics-events";
import { captureClientMessage } from "@/lib/observability";

export interface SubmitResult {
  ok: boolean;
  error?: string;
  /** Short failure code for analytics (`http_502`, `network_error`). */
  code?: string;
}

/** POST a lead to /api/lead. Never throws — network failures surface as {ok:false}. */
export async function submitLead(payload: Omit<LeadPayload, "kind"> & { kind: LeadPayload["kind"] }): Promise<SubmitResult> {
  try {
    const res = await fetch("/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || "Something went wrong — please try again.", code: analyticsFailureReason(res.status) };
    return { ok: true };
  } catch {
    // No response at all, so /api/lead never ran and cannot report it. Only network
    // failures are reported here: 4xx is a visitor's input, 5xx is captured server-side.
    captureClientMessage("Lead request failed before a response", { scope: "lead/submit", step: "fetch", kind: payload.kind, code: "network_error" });
    return { ok: false, error: "Network error — please check your connection and try again.", code: analyticsFailureReason(null) };
  }
}

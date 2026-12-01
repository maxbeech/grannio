import { NextResponse } from "next/server";
import { site } from "@/lib/site";
import { captureServerError, captureServerMessage } from "@/lib/observability";
import { isValidEmail } from "@/lib/lead";
import { getStripe, REPORT_PRICE_CENTS, REPORT_PRICE_CURRENCY } from "@/lib/stripe";
import { prepareReportCheckout } from "@/lib/report-checkout-gate";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// Node.js route handler — creates a real Stripe Checkout Session for the $49
// detailed feasibility report. Never fakes success: the client only redirects once Stripe
// actually returns a session URL. The webhook (app/api/webhooks/stripe/route.ts) is the
// source of truth for payment confirmation — this route just starts the transaction.

export interface ReportCheckoutPayload {
  name?: string;
  email: string;
  zip?: string;
  aduType?: string;
  timeline?: string;
  sourcePath?: string;
  // Honeypot: a field real visitors never fill in. Non-empty => treat as a bot.
  company?: string;
}

// Only allow same-origin relative paths (e.g. "/california/los-angeles?state=..."), so a
// crafted sourcePath can't be used to redirect the Stripe cancel flow off-site.
function safeRelativePath(path: string | undefined): string {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("://")) return "/";
  return path;
}

export async function POST(request: Request) {
  let body: Partial<ReportCheckoutPayload>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }

  if (body.company) {
    return NextResponse.json({ ok: true, url: null });
  }

  if (!body.email || !isValidEmail(body.email)) {
    return NextResponse.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 });
  }
  const email = body.email;

  const supabase = await getSupabaseAdmin();
  if (!supabase) {
    // Checkout refuses to start without the order table, so every purchase attempt is
    // blocked while this is unset. Report each one: a silent 503 looks like no demand.
    captureServerMessage("Report checkout blocked: Supabase is not configured", { scope: "api/checkout/report", step: "config" });
    return NextResponse.json(
      { ok: false, error: "Report checkout isn't connected yet — please email us directly." },
      { status: 503 }
    );
  }

  const origin = request.headers.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || site.url;
  const cancelUrl = new URL(safeRelativePath(body.sourcePath), origin);
  cancelUrl.searchParams.set("report", "cancelled");

  try {
    const stripe = getStripe();
    const result = await prepareReportCheckout({
      checkStorage: () => supabase.from("report_orders").select("id", { head: true }).limit(1),
      createSession: () => stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: email,
        line_items: [
          {
            price_data: {
              currency: REPORT_PRICE_CURRENCY,
              unit_amount: REPORT_PRICE_CENTS,
              product_data: {
                name: "Grannio Detailed ADU Feasibility Report",
                description: "Personalized ADU feasibility & cost report, emailed within 2 business days.",
              },
            },
            quantity: 1,
          },
        ],
        success_url: `${origin}/report/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: cancelUrl.toString(),
        metadata: {
          name: body.name || "",
          zip: body.zip || "",
          aduType: body.aduType || "",
          timeline: body.timeline || "",
          sourcePath: body.sourcePath || "",
        },
      }),
      saveOrder: async (session) => {
        const { error } = await supabase.from("report_orders").insert({
          stripe_session_id: session.id,
          status: "pending" as const,
          amount_cents: REPORT_PRICE_CENTS,
          currency: REPORT_PRICE_CURRENCY,
          email,
          name: body.name || null,
          zip: body.zip || null,
          adu_type: body.aduType || null,
          timeline: body.timeline || null,
          source_path: body.sourcePath || null,
        });
        return error;
      },
      expireSession: (session) => stripe.checkout.sessions.expire(session.id),
      reportFailure: (error, step) => captureServerError(error, { scope: "api/checkout/report", step }),
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: "We couldn't start checkout just now — please email us directly." }, { status: 503 });
    }
    return NextResponse.json({ ok: true, url: result.url });
  } catch (err) {
    captureServerError(err, { scope: "api/checkout/report", step: "stripe_session_create" });
    return NextResponse.json(
      { ok: false, error: "We couldn't start checkout just now — please email us directly." },
      { status: 502 }
    );
  }
}

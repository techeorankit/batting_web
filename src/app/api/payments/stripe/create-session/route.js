import { createStripeSession } from "incodespay/server";

export async function POST(req) {
  try {
    const body = await req.json();

    const origin = req.headers.get("origin");

    const session = await createStripeSession({
      secretKey: body.secretKey,

      amount: body.amount,

      currency: body.currency,

      customer: body.customer,

      metadata: body.metadata || {},

      successUrl:
        `${origin}/payment-success?session_id={CHECKOUT_SESSION_ID}`,

      cancelUrl:
        `${origin}/payment-failed`,
    });

    return Response.json({
      status: true,
      data: session,
    });

  } catch (error) {
    return Response.json({
      status: false,
      message: error.message,
    });
  }
}
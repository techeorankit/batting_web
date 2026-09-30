import { createCashfreeOrder } from "incodespay/server";

export async function POST(req) {
  try {
    const body = await req.json();

    const origin = req.headers.get("origin");

    const order =
      await createCashfreeOrder({
        clientId: body.clientId,

        clientSecret:
          body.clientSecret,

        amount: body.amount,

        customer: body.customer,

        returnUrl:
          `${origin}/payment-success?order_id={order_id}`,
      });

    return Response.json({
      status: true,
      data: order,
    });

  } catch (error) {
    return Response.json({
      status: false,
      message: error.message,
    });
  }
}
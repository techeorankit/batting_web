import { createRazorpayOrder } from "incodespay/server";

export async function POST(req) {
  try {
    const body = await req.json();

    const order = await createRazorpayOrder({
      keyId: body.keyId,
      keySecret: body.keySecret,
      amount: body.amount,
      currency: body.currency,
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
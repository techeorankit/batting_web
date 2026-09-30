import { NextResponse } from 'next/server';

import Stripe from 'stripe';

export async function POST(req) {
  try {
    const body = await req.json();

    const {
      sessionId,
      credentials,
    } = body;

    if (!sessionId) {
      return NextResponse.json({
        status: false,
        message: 'Session ID missing',
      });
    }

    if (!credentials?.secretKey) {
      return NextResponse.json({
        status: false,
        message: 'Stripe credentials missing',
      });
    }

    const stripe = new Stripe(
      credentials.secretKey,
      {
        apiVersion:
          '2026-04-22.dahlia',
      },
    );

    const session =
      await stripe.checkout.sessions.retrieve(
        sessionId,
      );

    if (
      session.payment_status !== 'paid'
    ) {
      return NextResponse.json({
        status: false,
        message: 'Payment not completed',
      });
    }

    return NextResponse.json({
      status: true,

      message:
        'Payment verified successfully',

      planType:
        session.metadata?.planType,

      planId:
        session.metadata?.planId,

      coinPlanId:
        session.metadata?.planId,
    });
  } catch (err) {
    return NextResponse.json({
      status: false,
      message:
        err.message ||
        'Payment verification failed',
    });
  }
}
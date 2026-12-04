import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/auth';
import { z } from 'zod';
import {
  listMemberNotificationsService,
  sendPaymentReminderService,
} from '@/server/services/notification-service';

const paymentReminderSchema = z.object({
  memberId: z.string().uuid(),
  periodId: z.string().uuid(),
});

function errorResponse(err, defaultStatus = 500) {
  const validationError = err.name === 'ZodError';
  return NextResponse.json(
    {
      error: {
        code: err.code || (validationError ? 'VALIDATION_ERROR' : 'SERVER_ERROR'),
        message: err.message,
      },
    },
    { status: err.status || (validationError ? 400 : defaultStatus) }
  );
}

export async function GET(request, { params }) {
  try {
    const { messId } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Sign-in required' } },
        { status: 401 }
      );
    }

    const data = await listMemberNotificationsService({
      messId,
      actorUserId: session.user.id,
    });
    return NextResponse.json({ data });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request, { params }) {
  try {
    const { messId } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Sign-in required' } },
        { status: 401 }
      );
    }

    const parsed = paymentReminderSchema.parse(await request.json());
    const data = await sendPaymentReminderService({
      messId,
      actorUserId: session.user.id,
      recipientMemberId: parsed.memberId,
      periodId: parsed.periodId,
    });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    return errorResponse(err, 400);
  }
}

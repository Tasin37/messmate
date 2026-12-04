import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/auth';
import { z } from 'zod';
import { markMemberNotificationReadService } from '@/server/services/notification-service';

export async function PATCH(request, { params }) {
  try {
    const { messId, notificationId } = await params;
    const parsedNotificationId = z.string().uuid().safeParse(notificationId);
    if (!parsedNotificationId.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Invalid notification id' } },
        { status: 400 }
      );
    }

    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Sign-in required' } },
        { status: 401 }
      );
    }

    const data = await markMemberNotificationReadService({
      messId,
      actorUserId: session.user.id,
      notificationId,
    });
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      { error: { code: err.code || 'SERVER_ERROR', message: err.message } },
      { status: err.status || 500 }
    );
  }
}

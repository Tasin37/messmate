import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/auth';
import { withTransaction } from '@/lib/db';
import { getMessById, getMemberByUserId } from '@/server/repositories/mess-repository';
import { recordAuditEvent } from '@/server/repositories/audit-repository';

export async function GET(request, { params }) {
  try {
    const { messId } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Sign-in required' } }, { status: 401 });
    }

    const data = await withTransaction(async (client) => {
      const mess = await getMessById(client, messId);
      if (!mess) throw new Error('Mess not found');
      const member = await getMemberByUserId(client, messId, session.user.id);
      if (!member) throw new Error('You are not a member of this mess');

      return { mess, member };
    });

    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json({ error: { code: 'SERVER_ERROR', message: err.message } }, { status: 400 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const { messId } = await params;
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Sign-in required' } }, { status: 401 });
    }

    const body = await request.json();
    const trimmedName = typeof body?.name === 'string' ? body.name.trim() : '';
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Mess name must be between 2 and 100 characters' } },
        { status: 400 }
      );
    }

    const updatedMess = await withTransaction(async (client) => {
      const mess = await getMessById(client, messId);
      if (!mess) {
        const err = new Error('Mess not found');
        err.status = 404;
        throw err;
      }

      const member = await getMemberByUserId(client, messId, session.user.id);
      if (!member || member.status !== 'active') {
        const err = new Error('You are not an active member of this mess');
        err.status = 403;
        throw err;
      }
      if (member.role !== 'manager') {
        const err = new Error('Only managers can rename the mess');
        err.status = 403;
        throw err;
      }

      const { rows } = await client.query(
        `UPDATE messes
         SET name = $1, updated_at = now()
         WHERE id = $2
         RETURNING *`,
        [trimmedName, messId]
      );

      await recordAuditEvent(client, {
        messId,
        actorUserId: session.user.id,
        action: 'UPDATE_MESS_NAME',
        entityType: 'messes',
        entityId: messId,
        beforeData: { name: mess.name },
        afterData: { name: rows[0].name },
      });

      return rows[0];
    });

    return NextResponse.json({ data: updatedMess });
  } catch (err) {
    return NextResponse.json(
      { error: { code: err.code || 'SERVER_ERROR', message: err.message } },
      { status: err.status || 400 }
    );
  }
}

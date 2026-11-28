import { NextResponse } from 'next/server';
import { withTransaction } from '@/lib/db';
import { hashToken } from '@/server/repositories/invite-repository';

export async function GET(_request, { params }) {
  try {
    const { token } = await params;
    const tokenHash = hashToken(token);

    const invite = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT mi.id, mi.role_to_assign, mi.expires_at, mi.max_uses, mi.used_count,
                m.id as mess_id, m.name as mess_name, m.address as mess_address
         FROM mess_invites mi
         JOIN messes m ON mi.mess_id = m.id
         WHERE mi.token_hash = $1
           AND mi.revoked_at IS NULL
           AND mi.expires_at > now()
           AND mi.used_count < mi.max_uses`,
        [tokenHash]
      );
      return rows[0] || null;
    });

    if (!invite) {
      return NextResponse.json(
        { error: { code: 'INVALID_INVITE', message: 'ইনভাইট লিংকটি অবৈধ, মেয়াদোত্তীর্ণ অথবা ব্যবহারের সীমা শেষ হয়ে গেছে।' } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      data: {
        messId: invite.mess_id,
        messName: invite.mess_name,
        messAddress: invite.mess_address,
        roleToAssign: invite.role_to_assign,
        expiresAt: invite.expires_at,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'SERVER_ERROR', message: err.message } },
      { status: 500 }
    );
  }
}

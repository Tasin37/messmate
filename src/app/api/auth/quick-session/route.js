import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { withTransaction } from '@/lib/db';

const DEFAULT_PASSWORD = 'Password123!';
const KNOWN_HASH = 'e7ec2f55597a0c1ca1413c21854241f7:dabe2108e58e6742a7e61e68e5a343e12a65b27a3eafe1e9e44860f9e3378e104cf1948028acc38020d00e9989a6b6fe99108954eba4dbfafd85369ee58c7d83';

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = body.email || 'tanvir@mess.local';
    const name = body.name || 'তানভীর আহমেদ';

    // 1. Ensure user has a credential account row if they were pre-inserted
    await withTransaction(async (client) => {
      const { rows: userRows } = await client.query('SELECT id FROM "user" WHERE email = $1', [email]);
      if (userRows.length > 0) {
        const uId = userRows[0].id;
        const { rows: accRows } = await client.query('SELECT id FROM "account" WHERE "userId" = $1', [uId]);
        if (accRows.length === 0) {
          await client.query(
            `INSERT INTO "account" (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
             VALUES ($1, $2, 'credential', $2, $3, NOW(), NOW())`,
            ['acc_' + Date.now(), uId, KNOWN_HASH]
          );
        }
      }
    });

    // 2. Try sign in first; if user doesn't exist, sign up
    let authRes = await auth.api.signInEmail({
      body: { email, password: DEFAULT_PASSWORD },
      asResponse: true,
    });

    if (!authRes.ok) {
      authRes = await auth.api.signUpEmail({
        body: { name, email, password: DEFAULT_PASSWORD },
        asResponse: true,
      });
    }

    if (!authRes.ok) {
      const errJson = await authRes.json().catch(() => ({}));
      return NextResponse.json(
        { error: { code: 'AUTH_FAILED', message: errJson.message || 'Authentication failed' } },
        { status: 400 }
      );
    }

    const setCookie = authRes.headers.get('set-cookie');
    const authData = await authRes.json();
    const user = authData.user || authData.data?.user;

    // 3. Return success response with Better Auth's signed Set-Cookie header
    const response = NextResponse.json({
      data: {
        user,
      },
    });

    if (setCookie) {
      response.headers.set('set-cookie', setCookie);
    }

    return response;
  } catch (err) {
    return NextResponse.json({ error: { code: 'AUTH_ERROR', message: err.message } }, { status: 500 });
  }
}

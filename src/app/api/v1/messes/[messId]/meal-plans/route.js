import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/auth';
import {
  mealPlanCancellationSchema,
  mealPlanDateSchema,
  mealPlanSchema,
} from '@/lib/validation/schemas';
import {
  cancelMealPlanService,
  getMealPlansService,
  getUpcomingMealPlansService,
  saveMealPlanService,
} from '@/server/services/meal-service';

async function getAuthenticatedUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user || null;
}

function errorResponse(err) {
  const isValidationError = err.name === 'ZodError';
  return NextResponse.json(
    {
      error: {
        code: err.code || (isValidationError ? 'VALIDATION_ERROR' : 'SERVER_ERROR'),
        message: err.message,
      },
    },
    { status: err.status || (isValidationError ? 400 : 500) }
  );
}

export async function GET(request, { params }) {
  try {
    const { messId } = await params;
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Sign-in required' } },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const fromDateParam = searchParams.get('fromDate');
    if (fromDateParam) {
      const fromDate = mealPlanDateSchema.parse(fromDateParam);
      const data = await getUpcomingMealPlansService({
        messId,
        actorUserId: user.id,
        fromDate,
      });
      return NextResponse.json({ data });
    }

    const mealDate = mealPlanDateSchema.parse(
      searchParams.get('date') || new Date().toISOString().slice(0, 10)
    );

    const data = await getMealPlansService({
      messId,
      actorUserId: user.id,
      mealDate,
    });
    return NextResponse.json({ data });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request, { params }) {
  try {
    const { messId } = await params;
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Sign-in required' } },
        { status: 401 }
      );
    }

    const parsed = mealPlanSchema.parse(await request.json());
    const data = await saveMealPlanService({
      messId,
      actorUserId: user.id,
      ...parsed,
    });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(request, { params }) {
  try {
    const { messId } = await params;
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Sign-in required' } },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = mealPlanCancellationSchema.parse({
      mealDate: searchParams.get('date'),
      mealSlotCode: searchParams.get('slot'),
    });
    const cancelled = await cancelMealPlanService({
      messId,
      actorUserId: user.id,
      ...parsed,
    });
    return NextResponse.json({ data: { cancelled } });
  } catch (err) {
    return errorResponse(err);
  }
}

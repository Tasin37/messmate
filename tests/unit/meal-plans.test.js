import test from 'node:test';
import assert from 'node:assert/strict';
import { mealPlanSchema } from '../../src/lib/validation/schemas.js';

test('meal plan accepts a member meal for a selected slot and date', () => {
  const result = mealPlanSchema.safeParse({
    mealDate: '2026-12-05',
    mealSlotCode: 'lunch',
    quantity: 1,
  });

  assert.equal(result.success, true);
});

test('meal plan rejects invalid dates, slots, and quantities', () => {
  for (const plan of [
    { mealDate: '2026-02-30', mealSlotCode: 'lunch', quantity: 1 },
    { mealDate: '2026-12-05', mealSlotCode: 'snack', quantity: 1 },
    { mealDate: '2026-12-05', mealSlotCode: 'dinner', quantity: 0 },
    { mealDate: '2026-12-05', mealSlotCode: 'breakfast', quantity: 11 },
  ]) {
    assert.equal(mealPlanSchema.safeParse(plan).success, false);
  }
});

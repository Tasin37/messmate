import test from 'node:test';
import assert from 'node:assert/strict';
import {
  listMealOffRequests,
  reviewMealOffRequest,
} from '../../src/server/repositories/meal-repository.js';

function createMealOffClient({ existingMeal = null, requestStatus = 'pending' } = {}) {
  const calls = [];
  const request = {
    id: 'request-1',
    member_id: 'member-1',
    meal_date: '2026-12-05',
    meal_slot_id: 'slot-1',
    status: requestStatus,
  };

  return {
    calls,
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.includes('UPDATE meal_off_requests')) {
        return {
          rows: requestStatus === 'pending' ? [{ ...request, status: params[0] }] : [],
        };
      }
      if (sql.includes('SELECT * FROM meal_entries')) {
        return { rows: existingMeal ? [existingMeal] : [] };
      }
      if (sql.includes('UPDATE meal_entries')) {
        return {
          rows: [{
            ...existingMeal,
            quantity: params[0],
            note: params[1],
            updated_by: params[2],
          }],
        };
      }
      if (sql.includes('INSERT INTO meal_entries')) {
        return {
          rows: [{
            mess_id: params[0],
            member_id: params[1],
            meal_date: params[2],
            meal_slot_id: params[3],
            quantity: params[4],
            entry_type: params[5],
          }],
        };
      }
      return { rows: [] };
    },
  };
}

test('approving meal-off zeroes the existing billable self-meal', async () => {
  const client = createMealOffClient({
    existingMeal: {
      id: 'meal-1',
      mess_id: 'mess-1',
      member_id: 'member-1',
      meal_date: '2026-12-05',
      meal_slot_id: 'slot-1',
      quantity: '1.00',
      entry_type: 'self',
    },
  });

  await reviewMealOffRequest(client, {
    messId: 'mess-1',
    requestId: 'request-1',
    status: 'approved',
    reviewerUserId: 'manager-user',
  });

  const updateMeal = client.calls.find(({ sql }) => sql.includes('UPDATE meal_entries'));
  assert.ok(updateMeal);
  assert.equal(updateMeal.params[0], 0);
  assert.equal(updateMeal.params[1], 'Approved meal-off request');
  assert.ok(
    client.calls.some(({ sql }) =>
      sql.includes("WHERE id = $3 AND mess_id = $4 AND status = 'pending'")
    )
  );
  assert.equal(
    client.calls.some(({ sql }) =>
      sql.includes("VALUES ($1, $2, $3, $4, 0.0, 'manager_adjustment'")
    ),
    false
  );
});

test('approving meal-off creates a zero self-meal when none exists', async () => {
  const client = createMealOffClient();

  await reviewMealOffRequest(client, {
    messId: 'mess-1',
    requestId: 'request-1',
    status: 'approved',
    reviewerUserId: 'manager-user',
  });

  const insertMeal = client.calls.find(({ sql }) => sql.includes('INSERT INTO meal_entries'));
  assert.ok(insertMeal);
  assert.equal(insertMeal.params[4], 0);
  assert.equal(insertMeal.params[5], 'self');
});

test('meal-off listing scopes members and validates pending status parameter ordering', async () => {
  const client = {
    calls: [],
    async query(sql, params) {
      this.calls.push({ sql, params });
      return { rows: [] };
    },
  };

  await listMealOffRequests(client, 'mess-1', {
    status: 'pending',
    memberId: 'member-1',
  });

  assert.deepEqual(client.calls[0].params, ['mess-1', 'pending', 'member-1']);
  assert.match(client.calls[0].sql, /mor\.status = \$2/);
  assert.match(client.calls[0].sql, /mor\.member_id = \$3/);
  assert.match(client.calls[0].sql, /to_char\(mor\.meal_date, 'YYYY-MM-DD'\)/);
});

import { recordAuditEvent } from './audit-repository.js';

/**
 * Meal Repository
 * Handles meal slots, daily meal records, guest meals, and meal-off requests.
 */

export async function getMealSlots(client, messId) {
  const query = `
    SELECT * FROM meal_slots
    WHERE mess_id = $1 AND is_active = true
    ORDER BY sort_order ASC;
  `;
  const { rows } = await client.query(query, [messId]);
  if (rows.length > 0) {
    return rows;
  }

  // Ensure default slots exist if mess was created without them
  const defaultSlots = [
    { code: 'breakfast', label: 'সকালের খাবার / Breakfast', sortOrder: 1 },
    { code: 'lunch', label: 'দুপুরের খাবার / Lunch', sortOrder: 2 },
    { code: 'dinner', label: 'রাতের খাবার / Dinner', sortOrder: 3 },
  ];
  for (const slot of defaultSlots) {
    await client.query(
      `INSERT INTO meal_slots (mess_id, code, label, sort_order)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (mess_id, code) DO NOTHING`,
      [messId, slot.code, slot.label, slot.sortOrder]
    );
  }

  const seeded = await client.query(query, [messId]);
  return seeded.rows;
}

export async function recordMealEntry(
  client,
  {
    messId,
    memberId,
    mealDate,
    mealSlotId,
    quantity = 1.0,
    entryType = 'self',
    hostMemberId = null,
    note = null,
    actorUserId,
  }
) {
  // If guest entry, hostMemberId is required and attributed to host
  const effectiveHostId = entryType === 'guest' ? hostMemberId : null;

  // For 'self' entries, update the existing record for (mess, member, date, slot, 'self') if one exists
  if (entryType === 'self') {
    const existingRes = await client.query(
      `SELECT * FROM meal_entries
       WHERE mess_id = $1 AND member_id = $2 AND meal_date = $3 AND meal_slot_id = $4 AND entry_type = 'self'
       ORDER BY created_at ASC
       LIMIT 1`,
      [messId, memberId, mealDate, mealSlotId]
    );

    if (existingRes.rows.length > 0) {
      const existing = existingRes.rows[0];
      const updateRes = await client.query(
        `UPDATE meal_entries
         SET quantity = $1,
             note = COALESCE($2, note),
             updated_by = $3,
             updated_at = now()
         WHERE id = $4
         RETURNING *`,
        [quantity, note, actorUserId, existing.id]
      );
      const updated = updateRes.rows[0];

      // Remove any duplicate 'self' rows for the same member/date/slot
      await client.query(
        `DELETE FROM meal_entries
         WHERE mess_id = $1 AND member_id = $2 AND meal_date = $3 AND meal_slot_id = $4 AND entry_type = 'self' AND id <> $5`,
        [messId, memberId, mealDate, mealSlotId, existing.id]
      );

      await recordAuditEvent(client, {
        messId,
        actorUserId,
        action: 'UPDATE_MEAL',
        entityType: 'meal_entries',
        entityId: updated.id,
        beforeData: existing,
        afterData: updated,
      });

      return updated;
    }
  }

  const insertQuery = `
    INSERT INTO meal_entries (
      mess_id,
      member_id,
      meal_date,
      meal_slot_id,
      quantity,
      entry_type,
      host_member_id,
      note,
      created_by,
      updated_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
    RETURNING *;
  `;

  const { rows } = await client.query(insertQuery, [
    messId,
    memberId,
    mealDate,
    mealSlotId,
    quantity,
    entryType,
    effectiveHostId,
    note,
    actorUserId,
  ]);

  const entry = rows[0];

  await recordAuditEvent(client, {
    messId,
    actorUserId,
    action: 'RECORD_MEAL',
    entityType: 'meal_entries',
    entityId: entry.id,
    afterData: entry,
  });

  return entry;
}

export async function getMealsForDate(client, messId, mealDate) {
  const query = `
    SELECT 
      me.*,
      mm.display_name as member_name,
      mm.room_label,
      ms.code as slot_code,
      ms.label as slot_label,
      host.display_name as host_name
    FROM meal_entries me
    JOIN mess_members mm ON me.member_id = mm.id
    JOIN meal_slots ms ON me.meal_slot_id = ms.id
    LEFT JOIN mess_members host ON me.host_member_id = host.id
    WHERE me.mess_id = $1 AND me.meal_date = $2
    ORDER BY ms.sort_order ASC, mm.display_name ASC;
  `;
  const { rows } = await client.query(query, [messId, mealDate]);
  return rows;
}

export async function getMealPlansForDate(client, messId, memberId, mealDate) {
  const query = `
    SELECT
      mp.id,
      mp.member_id,
      to_char(mp.meal_date, 'YYYY-MM-DD') as meal_date,
      mp.meal_slot_id,
      mp.quantity,
      mm.display_name as member_name,
      ms.code as slot_code,
      ms.label as slot_label,
      (mp.member_id = $3) as is_mine
    FROM meal_plans mp
    JOIN mess_members mm ON mp.member_id = mm.id
    JOIN meal_slots ms ON mp.meal_slot_id = ms.id
    WHERE mp.mess_id = $1 AND mp.meal_date = $2 AND mm.status = 'active'
    ORDER BY ms.sort_order ASC, mm.display_name ASC;
  `;
  const { rows } = await client.query(query, [messId, mealDate, memberId]);
  return rows;
}

export async function getUpcomingMealPlans(client, messId, fromDate) {
  const query = `
    SELECT
      mp.id,
      mp.member_id,
      to_char(mp.meal_date, 'YYYY-MM-DD') as meal_date,
      mp.meal_slot_id,
      mp.quantity,
      mm.display_name as member_name,
      ms.code as slot_code,
      ms.label as slot_label,
      actual.id as actual_entry_id,
      actual.quantity as actual_quantity
    FROM meal_plans mp
    JOIN mess_members mm ON mp.member_id = mm.id
    JOIN meal_slots ms ON mp.meal_slot_id = ms.id
    LEFT JOIN LATERAL (
      SELECT me.id, me.quantity
      FROM meal_entries me
      WHERE me.mess_id = mp.mess_id
        AND me.member_id = mp.member_id
        AND me.meal_date = mp.meal_date
        AND me.meal_slot_id = mp.meal_slot_id
        AND me.entry_type = 'self'
      ORDER BY me.updated_at DESC, me.created_at DESC
      LIMIT 1
    ) actual ON true
    WHERE mp.mess_id = $1 AND mp.meal_date >= $2 AND mm.status = 'active'
    ORDER BY mp.meal_date ASC, ms.sort_order ASC, mm.display_name ASC;
  `;
  const { rows } = await client.query(query, [messId, fromDate]);
  return rows;
}

export async function saveMealPlan(
  client,
  { messId, memberId, mealDate, mealSlotCode, quantity, actorUserId }
) {
  const existingResult = await client.query(
    `SELECT mp.* FROM meal_plans mp
     JOIN meal_slots ms ON mp.meal_slot_id = ms.id
     WHERE mp.mess_id = $1 AND mp.member_id = $2 AND mp.meal_date = $3
       AND ms.mess_id = $1 AND ms.code = $4`,
    [messId, memberId, mealDate, mealSlotCode]
  );
  const before = existingResult.rows[0] || null;

  const { rows } = await client.query(
    `INSERT INTO meal_plans (
       mess_id, member_id, meal_date, meal_slot_id, quantity, created_by, updated_by
     )
     SELECT $1, $2, $3, ms.id, $5, $6, $6
     FROM meal_slots ms
     WHERE ms.mess_id = $1 AND ms.code = $4 AND ms.is_active = true
     ON CONFLICT (mess_id, member_id, meal_date, meal_slot_id)
     DO UPDATE SET
       quantity = EXCLUDED.quantity,
       updated_by = EXCLUDED.updated_by,
       updated_at = now()
     RETURNING *`,
    [messId, memberId, mealDate, mealSlotCode, quantity, actorUserId]
  );
  const plan = rows[0];
  if (!plan) {
    const error = new Error('Meal slot not found');
    error.code = 'INVALID_MEAL_SLOT';
    error.status = 400;
    throw error;
  }

  await recordAuditEvent(client, {
    messId,
    actorUserId,
    action: before ? 'UPDATE_MEAL_PLAN' : 'DECLARE_MEAL_PLAN',
    entityType: 'meal_plans',
    entityId: plan.id,
    beforeData: before,
    afterData: plan,
  });

  return plan;
}

export async function cancelMealPlan(
  client,
  { messId, memberId, mealDate, mealSlotCode, actorUserId }
) {
  const { rows } = await client.query(
    `DELETE FROM meal_plans mp
     USING meal_slots ms
     WHERE mp.meal_slot_id = ms.id
       AND mp.mess_id = $1
       AND mp.member_id = $2
       AND mp.meal_date = $3
       AND ms.mess_id = $1
       AND ms.code = $4
     RETURNING mp.*`,
    [messId, memberId, mealDate, mealSlotCode]
  );
  const plan = rows[0];
  if (!plan) return false;

  await recordAuditEvent(client, {
    messId,
    actorUserId,
    action: 'CANCEL_MEAL_PLAN',
    entityType: 'meal_plans',
    entityId: plan.id,
    beforeData: plan,
  });

  return true;
}

export async function getMemberMealTotals(
  client,
  messId,
  { startDate, endDate }
) {
  const query = `
    SELECT 
      mm.id as member_id,
      mm.display_name,
      COALESCE(SUM(CASE WHEN me.entry_type = 'self' THEN me.quantity ELSE 0 END), 0) as self_meals,
      COALESCE(SUM(CASE WHEN me.entry_type = 'guest' AND me.host_member_id = mm.id THEN me.quantity ELSE 0 END), 0) as guest_meals,
      COALESCE(SUM(CASE WHEN me.entry_type = 'manager_adjustment' THEN me.quantity ELSE 0 END), 0) as adjustment_meals,
      COALESCE(
        SUM(
          CASE 
            WHEN me.entry_type = 'self' THEN me.quantity
            WHEN me.entry_type = 'guest' AND me.host_member_id = mm.id THEN me.quantity
            WHEN me.entry_type = 'manager_adjustment' THEN me.quantity
            ELSE 0 
          END
        ), 0
      ) as total_billable_meals
    FROM mess_members mm
    LEFT JOIN meal_entries me ON mm.id = me.member_id 
      AND me.mess_id = $1 
      AND me.meal_date >= $2 
      AND me.meal_date <= $3
    WHERE mm.mess_id = $1
    GROUP BY mm.id, mm.display_name
    ORDER BY mm.display_name ASC;
  `;
  const { rows } = await client.query(query, [messId, startDate, endDate]);
  return rows;
}

export async function createMealOffRequest(
  client,
  { messId, memberId, mealDate, mealSlotId, reason = null }
) {
  const query = `
    INSERT INTO meal_off_requests (
      mess_id,
      member_id,
      meal_date,
      meal_slot_id,
      status,
      reason
    ) VALUES ($1, $2, $3, $4, 'pending', $5)
    RETURNING *;
  `;
  const { rows } = await client.query(query, [
    messId,
    memberId,
    mealDate,
    mealSlotId,
    reason,
  ]);
  return rows[0];
}

export async function getMealOffRequestForReview(client, { messId, requestId }) {
  const { rows } = await client.query(
    `SELECT id, meal_date, status
     FROM meal_off_requests
     WHERE id = $1 AND mess_id = $2
     FOR UPDATE`,
    [requestId, messId]
  );
  return rows[0] || null;
}

export async function reviewMealOffRequest(
  client,
  { messId, requestId, status, reviewerUserId }
) {
  const query = `
    UPDATE meal_off_requests
    SET status = $1, reviewed_by = $2, reviewed_at = now()
    WHERE id = $3 AND mess_id = $4 AND status = 'pending'
    RETURNING *;
  `;
  const { rows } = await client.query(query, [
    status,
    reviewerUserId,
    requestId,
    messId,
  ]);
  const reviewed = rows[0];

  if (!reviewed) {
    const error = new Error('Meal-off request is missing or has already been reviewed');
    error.code = 'REQUEST_NOT_PENDING';
    error.status = 409;
    throw error;
  }

  // An approved request must zero the billable self entry, not add a separate adjustment.
  if (status === 'approved') {
    await recordMealEntry(client, {
      messId,
      memberId: reviewed.member_id,
      mealDate: reviewed.meal_date,
      mealSlotId: reviewed.meal_slot_id,
      quantity: 0,
      entryType: 'self',
      note: 'Approved meal-off request',
      actorUserId: reviewerUserId,
    });
  }

  await recordAuditEvent(client, {
    messId,
    actorUserId: reviewerUserId,
    action: `REVIEW_MEAL_OFF_${status.toUpperCase()}`,
    entityType: 'meal_off_requests',
    entityId: requestId,
    afterData: reviewed,
  });

  return reviewed;
}

export async function listMealOffRequests(
  client,
  messId,
  { status = null, memberId = null } = {}
) {
  let query = `
    SELECT 
      mor.id,
      mor.mess_id,
      mor.member_id,
      to_char(mor.meal_date, 'YYYY-MM-DD') as meal_date,
      mor.meal_slot_id,
      mor.status,
      mor.reason,
      mor.requested_at,
      mor.reviewed_by,
      mor.reviewed_at,
      mm.display_name as member_name,
      ms.label as slot_label
    FROM meal_off_requests mor
    JOIN mess_members mm ON mor.member_id = mm.id
    JOIN meal_slots ms ON mor.meal_slot_id = ms.id
    WHERE mor.mess_id = $1
  `;
  const params = [messId];

  if (status) {
    query += ` AND mor.status = $${params.length + 1}`;
    params.push(status);
  }

  if (memberId) {
    query += ` AND mor.member_id = $${params.length + 1}`;
    params.push(memberId);
  }

  query += ` ORDER BY mor.meal_date DESC, mor.requested_at DESC;`;

  const { rows } = await client.query(query, params);
  return rows;
}

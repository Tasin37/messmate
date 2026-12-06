import test from 'node:test';
import assert from 'node:assert/strict';
import { updateMember } from '../../src/server/repositories/mess-repository.js';

test('promoting a member transfers the active manager role in the same transaction', async () => {
  const existingManager = {
    id: 'manager-1',
    mess_id: 'mess-1',
    role: 'manager',
    status: 'active',
  };
  const targetMember = {
    id: 'member-1',
    mess_id: 'mess-1',
    role: 'member',
    status: 'active',
  };
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.includes('SELECT * FROM mess_members WHERE mess_id = $1 AND id = $2')) {
        return { rows: [targetMember] };
      }
      if (sql.includes("AND role = 'manager'")) {
        return { rows: [existingManager] };
      }
      if (sql.includes("SET role = 'member'")) {
        return { rows: [{ ...existingManager, role: 'member' }] };
      }
      if (sql.includes('UPDATE mess_members') && sql.includes('RETURNING *')) {
        return { rows: [{ ...targetMember, role: 'manager' }] };
      }
      return { rows: [] };
    },
  };

  const updated = await updateMember(client, {
    messId: 'mess-1',
    memberId: 'member-1',
    updates: { role: 'manager' },
    actorUserId: 'actor-1',
  });

  assert.equal(updated.role, 'manager');
  assert.ok(calls.some(({ sql }) => sql.includes('FOR UPDATE')));
  assert.ok(calls.some(({ sql }) => sql.includes("SET role = 'member'")));
  const managerChangeIndex = calls.findIndex(({ sql }) => sql.includes("SET role = 'member'"));
  const targetPromotionIndex = calls.findIndex(
    ({ sql }) => sql.includes('UPDATE mess_members') && !sql.includes("SET role = 'member'")
  );
  assert.ok(managerChangeIndex >= 0);
  assert.ok(targetPromotionIndex > managerChangeIndex);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignBazaarDuty,
  listBazaarRoster,
} from '../../src/server/repositories/extra-features-repository.js';

test('reassigning bazaar duty resets roster status to assigned', async () => {
  const calls = [];
  const client = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('INSERT INTO bazaar_roster')) {
        return { rows: [{ id: 'roster-1', status: 'assigned' }] };
      }
      return { rows: [] };
    },
  };

  await assignBazaarDuty(client, {
    messId: 'mess-1',
    memberId: 'member-1',
    dutyDate: '2026-12-05',
    note: 'বাজার',
    actorUserId: 'manager-user',
  });

  assert.match(calls[0].sql, /ON CONFLICT \(mess_id, duty_date\)/);
  assert.match(calls[0].sql, /status = 'assigned'/);
});

test('bazaar roster query returns date-only values and applies both date bounds', async () => {
  const client = {
    calls: [],
    async query(sql, params) {
      this.calls.push({ sql, params });
      return {
        rows: [{
          id: 'roster-1',
          duty_date: '2026-12-05',
          member_name: 'Member',
        }],
      };
    },
  };

  const rows = await listBazaarRoster(client, 'mess-1', {
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  });

  assert.equal(rows[0].duty_date, '2026-12-05');
  assert.deepEqual(client.calls[0].params, [
    'mess-1',
    '2026-12-01',
    '2026-12-31',
  ]);
  assert.match(client.calls[0].sql, /to_char\(br\.duty_date, 'YYYY-MM-DD'\)/);
  assert.match(client.calls[0].sql, /br\.duty_date >= \$2/);
  assert.match(client.calls[0].sql, /br\.duty_date <= \$3/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPaymentReminderNotification,
  listMemberNotifications,
  markMemberNotificationRead,
} from '../../src/server/repositories/notification-repository.js';

test('payment reminder notification stores recipient, period, amount, and audit event', async () => {
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.includes('INSERT INTO member_notifications')) {
        return {
          rows: [{
            id: 'notification-1',
            mess_id: 'mess-1',
            recipient_member_id: 'member-1',
            type: 'payment_reminder',
            title: params[3],
            message: params[4],
            metadata: JSON.parse(params[5]),
          }],
        };
      }
      return { rows: [] };
    },
  };

  const notification = await createPaymentReminderNotification(client, {
    messId: 'mess-1',
    recipientMemberId: 'member-1',
    senderUserId: 'manager-user',
    recipientName: 'Member',
    amount: '725.50',
    periodId: 'period-1',
    periodYear: 2026,
    periodMonth: 12,
  });

  assert.equal(notification.metadata.amount, '725.50');
  assert.match(notification.message, /৳725\.50/);
  assert.ok(calls.some(({ sql }) => sql.includes('INSERT INTO audit_logs')));
});

test('notification listing is restricted to the active mess member and bounded', async () => {
  const client = {
    calls: [],
    async query(sql, params) {
      this.calls.push({ sql, params });
      return { rows: [] };
    },
  };

  await listMemberNotifications(client, {
    messId: 'mess-1',
    recipientMemberId: 'member-1',
  });

  assert.deepEqual(client.calls[0].params, ['mess-1', 'member-1', 25]);
  assert.match(
    client.calls[0].sql,
    /WHERE mess_id = \$1 AND recipient_member_id = \$2/
  );
  assert.match(client.calls[0].sql, /LIMIT \$3/);
});

test('mark-read query only updates the notification owner', async () => {
  const client = {
    calls: [],
    async query(sql, params) {
      this.calls.push({ sql, params });
      return { rows: [{ id: 'notification-1', read_at: '2026-12-05T00:00:00.000Z' }] };
    },
  };

  await markMemberNotificationRead(client, {
    messId: 'mess-1',
    recipientMemberId: 'member-1',
    notificationId: 'notification-1',
  });

  assert.deepEqual(client.calls[0].params, [
    'notification-1',
    'mess-1',
    'member-1',
  ]);
  assert.match(client.calls[0].sql, /WHERE id = \$1 AND mess_id = \$2 AND recipient_member_id = \$3/);
});

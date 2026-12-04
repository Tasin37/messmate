import { recordAuditEvent } from './audit-repository.js';

export async function createPaymentReminderNotification(
  client,
  {
    messId,
    recipientMemberId,
    senderUserId,
    amount,
    periodId,
    periodYear,
    periodMonth,
    recipientName,
  }
) {
  const title = 'বাকি পরিশোধের রিমাইন্ডার';
  const message = `${periodYear} সালের ${periodMonth} নং মাসের হিসাবে আপনার ৳${amount} বাকি আছে। অনুগ্রহ করে মেস ম্যানেজারের কাছে পরিশোধ করুন।`;
  const metadata = { amount, periodId, periodYear, periodMonth };
  const { rows } = await client.query(
    `INSERT INTO member_notifications (
       mess_id,
       recipient_member_id,
       sender_user_id,
       type,
       title,
       message,
       metadata
     ) VALUES ($1, $2, $3, 'payment_reminder', $4, $5, $6)
     RETURNING *`,
    [
      messId,
      recipientMemberId,
      senderUserId,
      title,
      message,
      JSON.stringify(metadata),
    ]
  );
  const notification = rows[0];

  await recordAuditEvent(client, {
    messId,
    actorUserId: senderUserId,
    action: 'SEND_PAYMENT_REMINDER',
    entityType: 'member_notifications',
    entityId: notification.id,
    afterData: { ...notification, recipientName },
  });

  return notification;
}

export async function listMemberNotifications(
  client,
  { messId, recipientMemberId, limit = 25 }
) {
  const { rows } = await client.query(
    `SELECT id, type, title, message, metadata, read_at, created_at
     FROM member_notifications
     WHERE mess_id = $1 AND recipient_member_id = $2
     ORDER BY created_at DESC
     LIMIT $3`,
    [messId, recipientMemberId, limit]
  );
  return rows;
}

export async function markMemberNotificationRead(
  client,
  { messId, recipientMemberId, notificationId }
) {
  const { rows } = await client.query(
    `UPDATE member_notifications
     SET read_at = COALESCE(read_at, now())
     WHERE id = $1 AND mess_id = $2 AND recipient_member_id = $3
     RETURNING id, type, title, message, metadata, read_at, created_at`,
    [notificationId, messId, recipientMemberId]
  );
  return rows[0] || null;
}

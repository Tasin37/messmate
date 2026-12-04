import { withTransaction } from '../../lib/db/index.js';
import { assertPermission, ACTIONS } from '../../lib/permissions/index.js';
import { toPaisa, fromPaisa } from '../../lib/money/paisa.js';
import { getMemberByUserId } from '../repositories/mess-repository.js';
import { calculatePeriodSettlement } from '../repositories/settlement-repository.js';
import {
  createPaymentReminderNotification,
  listMemberNotifications,
  markMemberNotificationRead,
} from '../repositories/notification-repository.js';

function requireActiveMember(member) {
  if (!member || member.status !== 'active') {
    const error = new Error('Not an active member of this mess');
    error.code = 'UNAUTHORIZED';
    error.status = 403;
    throw error;
  }
}

export async function sendPaymentReminderService({
  messId,
  actorUserId,
  recipientMemberId,
  periodId,
}) {
  return withTransaction(async (client) => {
    const actor = await getMemberByUserId(client, messId, actorUserId);
    requireActiveMember(actor);
    assertPermission(actor.role, ACTIONS.VIEW_ALL_BALANCES);

    const recipientResult = await client.query(
      `SELECT id, display_name
       FROM mess_members
       WHERE id = $1 AND mess_id = $2 AND status = 'active'`,
      [recipientMemberId, messId]
    );
    const recipient = recipientResult.rows[0];
    if (!recipient) {
      const error = new Error('Selected member is not active in this mess');
      error.code = 'MEMBER_NOT_FOUND';
      error.status = 404;
      throw error;
    }

    const periodResult = await client.query(
      `SELECT year, month FROM accounting_periods WHERE id = $1 AND mess_id = $2`,
      [periodId, messId]
    );
    const period = periodResult.rows[0];
    if (!period) {
      const error = new Error('Accounting period not found');
      error.code = 'NOT_FOUND';
      error.status = 404;
      throw error;
    }

    const settlement = await calculatePeriodSettlement(client, {
      messId,
      periodId,
      calculatedByUserId: actorUserId,
    });
    const line = settlement?.lines?.find(
      (settlementLine) => settlementLine.member_id === recipientMemberId
    );
    const duePaisa = toPaisa(line?.final_balance || '0.00');
    if (!line || duePaisa <= 0n) {
      const error = new Error('এই সদস্যের বাকি নেই, তাই রিমাইন্ডার পাঠানো যাবে না');
      error.code = 'NO_OUTSTANDING_BALANCE';
      error.status = 409;
      throw error;
    }

    const amount = fromPaisa(duePaisa);
    const notification = await createPaymentReminderNotification(client, {
      messId,
      recipientMemberId,
      senderUserId: actorUserId,
      recipientName: recipient.display_name,
      amount,
      periodId,
      periodYear: period.year,
      periodMonth: period.month,
    });

    return { notification, amount, recipientName: recipient.display_name };
  });
}

export async function listMemberNotificationsService({ messId, actorUserId }) {
  return withTransaction(async (client) => {
    const actor = await getMemberByUserId(client, messId, actorUserId);
    requireActiveMember(actor);
    return listMemberNotifications(client, {
      messId,
      recipientMemberId: actor.id,
    });
  });
}

export async function markMemberNotificationReadService({
  messId,
  actorUserId,
  notificationId,
}) {
  return withTransaction(async (client) => {
    const actor = await getMemberByUserId(client, messId, actorUserId);
    requireActiveMember(actor);

    const notification = await markMemberNotificationRead(client, {
      messId,
      recipientMemberId: actor.id,
      notificationId,
    });
    if (!notification) {
      const error = new Error('Notification not found');
      error.code = 'NOT_FOUND';
      error.status = 404;
      throw error;
    }
    return notification;
  });
}

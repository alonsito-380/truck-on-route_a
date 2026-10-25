import { Expo } from 'expo-server-sdk';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import * as pushTokenModel from '../../models/pushTokenModel.js';
import { emitToUser } from '../../sockets/emitters.js';

// How the arrival notices reach the phone (research.md, PUSH_DRIVER):
// - socket: notification:show to user:{id}; the app shows it as a local notification (Expo Go).
// - expo: Expo Push Service (own build only).
// - log: only logged, for automated tests.

// Expo recommends reading receipts some minutes after sending.
const RECEIPTS_DELAY_MS = 15 * 60 * 1000;

let expoClient = null;
const expo = () => (expoClient ??= new Expo({ accessToken: env.EXPO_ACCESS_TOKEN }));

async function forgetIfUnregistered(token, details) {
  if (details?.error === 'DeviceNotRegistered') await pushTokenModel.deleteByToken(token);
}

/** Reads the receipts of the sent tickets and drops the tokens of uninstalled apps. */
export async function processReceipts(ticketTokens) {
  const ids = [...ticketTokens.keys()];
  for (const chunk of expo().chunkPushNotificationReceiptIds(ids)) {
    try {
      const receipts = await expo().getPushNotificationReceiptsAsync(chunk);
      for (const [id, receipt] of Object.entries(receipts)) {
        if (receipt.status === 'error')
          await forgetIfUnregistered(ticketTokens.get(id), receipt.details);
      }
    } catch (error) {
      logger.warn({ err: { message: error.message } }, 'could not read push receipts');
    }
  }
}

async function sendWithExpo(userIds, message) {
  const tokens = (await pushTokenModel.listForUsers(userIds))
    .map((row) => row.token)
    .filter((token) => Expo.isExpoPushToken(token));
  const messages = tokens.map((to) => ({
    to,
    sound: 'default',
    title: message.title,
    body: message.body,
    channelId: 'avisos',
    data: { type: message.type, coloniaId: message.coloniaId },
  }));

  const ticketTokens = new Map();
  for (const chunk of expo().chunkPushNotifications(messages)) {
    try {
      const tickets = await expo().sendPushNotificationsAsync(chunk);
      for (const [index, ticket] of tickets.entries()) {
        const token = chunk[index].to;
        if (ticket.status === 'ok') ticketTokens.set(ticket.id, token);
        else await forgetIfUnregistered(token, ticket.details);
      }
    } catch (error) {
      logger.warn({ err: { message: error.message } }, 'could not send push notifications');
    }
  }
  if (ticketTokens.size > 0) {
    setTimeout(() => processReceipts(ticketTokens), RECEIPTS_DELAY_MS).unref();
  }
}

/** message: { type, title, body, coloniaId }. */
export async function send(userIds, message, driver = env.PUSH_DRIVER) {
  if (userIds.length === 0) return;
  if (driver === 'socket') {
    for (const userId of userIds) emitToUser(userId, 'notification:show', message);
  } else if (driver === 'expo') {
    await sendWithExpo(userIds, message);
  } else {
    // No user ids: only how many got the notice.
    logger.info(
      { type: message.type, coloniaId: message.coloniaId, recipients: userIds.length },
      'arrival notice',
    );
  }
}

import { ETA_NOTIFY_SECONDS } from '../../config/constants.js';
import * as notificationLogModel from '../../models/notificationLogModel.js';
import * as userModel from '../../models/userModel.js';
import { serviceDate } from '../../utils/time.js';
import { send } from './pushSender.js';

/** Notice for a colonia given its ETA, or null when none is due (FR-027/028). */
export function noticeFor(colonia, eta) {
  if (eta.status === 'approaching' && eta.etaSeconds <= ETA_NOTIFY_SECONDS) {
    const minutes = Math.max(1, Math.ceil(eta.etaSeconds / 60));
    return {
      type: 'eta_10min',
      title: 'El camión está cerca',
      body: `Llega a ${colonia.name} en aproximadamente ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`,
      coloniaId: colonia.id,
    };
  }
  // Only while the truck is inside: after a "Sin señal" gap the truck may show up already in the
  // colonia, and then only this notice goes out (the 10-minute one no longer makes sense).
  if (eta.status === 'inside') {
    return {
      type: 'entered_colonia',
      title: 'El camión ya está en tu colonia',
      body: `El camión está pasando por ${colonia.name}`,
      coloniaId: colonia.id,
    };
  }
  return null;
}

/**
 * Position pipeline stage (US6), after the ETA stage: notifies the citizens whose home is in a
 * colonia the truck is about to reach or has just entered. notification_logs makes each type go
 * out once a day per citizen, even with several positions or server instances.
 */
export async function arrivalNotifierStage(context) {
  const { route, etas, position } = context;
  if (!route || !etas) return;
  const date = serviceDate(new Date(position.recordedAt));

  for (const eta of etas) {
    const colonia = route.colonias.find((c) => c.id === eta.coloniaId);
    const notice = colonia ? noticeFor(colonia, eta) : null;
    if (!notice) continue;

    const candidates = await userModel.listNotifiableCitizensInColonia(colonia.id, {
      type: notice.type,
      serviceDate: date,
    });
    const recipients = [];
    for (const userId of candidates) {
      if (await notificationLogModel.tryInsert(userId, colonia.id, notice.type, date)) {
        recipients.push(userId);
      }
    }
    await send(recipients, notice);
  }
}

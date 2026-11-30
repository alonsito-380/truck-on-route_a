import { logger } from '../../config/logger.js';
import { emitToAdmins, emitToUser } from '../../sockets/emitters.js';
import { displayStatus } from '../trucks/displayStatus.js';

// Stages run in registration order for every accepted position: the ETA stage (US1) and the
// arrival notifier (US6). Each stage receives a shared context and may fill it in.
const stages = [];

export function use(stage) {
  stages.push(stage);
}

/** For tests. */
export function resetStages() {
  stages.length = 0;
}

function basicPayload({ truck, position, assignment }) {
  return {
    truckId: truck.id,
    routeId: null,
    position: {
      lat: position.lat,
      lng: position.lng,
      heading: position.heading ?? null,
      speedKmh: position.speedKmh ?? null,
      recordedAt: new Date(position.recordedAt).toISOString(),
    },
    displayStatus: displayStatus(
      { ...truck, lastReceivedAt: position.receivedAt },
      { hasAssignment: Boolean(assignment) },
    ),
  };
}

/**
 * Runs the stages for each position (oldest first) after the HTTP response was sent. A failing
 * stage is logged and does not stop the others. The panel gets exactly one truck:position per
 * position: the ETA stage's payload when it produced one, the basic payload otherwise.
 */
export async function processPositions(truck, positions) {
  for (const position of positions) {
    const context = { truck, position, assignment: null, payload: null };
    for (const stage of stages) {
      try {
        await stage(context);
      } catch (error) {
        logger.error(
          {
            err: { message: error.message, stack: error.stack },
            stage: stage.name,
            truckId: truck.id,
          },
          'position pipeline stage failed',
        );
      }
    }
    const payload = context.payload ?? basicPayload(context);
    emitToAdmins('truck:position', payload);
    // The driver of the current assignment sees their own truck move too.
    if (context.assignment?.driverId)
      emitToUser(context.assignment.driverId, 'truck:position', payload);
  }
}

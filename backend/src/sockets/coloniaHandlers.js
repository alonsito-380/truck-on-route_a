import { logger } from '../config/logger.js';
import * as assignmentModel from '../models/assignmentModel.js';
import * as routeModel from '../models/routeModel.js';
import { weekday } from '../utils/time.js';
import { getIo } from './emitters.js';
import { coloniaRoom, routeRoom } from './rooms.js';

/** Routes of the colonia that operate today and have a truck assigned right now. */
async function activeRoutesToday(coloniaId) {
  const routes = await routeModel.findRoutesForColoniaOnWeekday(coloniaId, weekday());
  const active = [];
  for (const route of routes) {
    if (await assignmentModel.findActiveByRoute(route.routeId)) active.push(route.routeId);
  }
  return active;
}

function leaveCurrent(socket) {
  const { coloniaId, routeIds = [] } = socket.data;
  if (coloniaId) socket.leave(coloniaRoom(coloniaId));
  for (const routeId of routeIds) socket.leave(routeRoom(routeId));
  socket.data.coloniaId = null;
  socket.data.routeIds = [];
}

async function joinColonia(socket, coloniaId) {
  const routeIds = await activeRoutesToday(coloniaId);
  socket.join([coloniaRoom(coloniaId), ...routeIds.map(routeRoom)]);
  socket.data.coloniaId = coloniaId;
  socket.data.routeIds = routeIds;
  return routeIds;
}

/** Socket handlers for citizens watching a colonia (contracts/socket-events.md). */
export function registerColoniaHandlers(_io, socket) {
  socket.on('colonia:subscribe', async (payload, ack = () => {}) => {
    try {
      if (socket.data.role !== 'citizen') return ack({ ok: false, code: 'FORBIDDEN' });
      const coloniaId = Number(payload?.coloniaId);
      if (!Number.isInteger(coloniaId) || coloniaId <= 0) {
        return ack({ ok: false, code: 'VALIDATION_ERROR' });
      }
      leaveCurrent(socket);
      return ack({ ok: true, routeIds: await joinColonia(socket, coloniaId) });
    } catch (error) {
      logger.error({ err: { message: error.message } }, 'colonia:subscribe failed');
      return ack({ ok: false, code: 'INTERNAL' });
    }
  });

  socket.on('colonia:unsubscribe', (_payload, ack = () => {}) => {
    leaveCurrent(socket);
    ack({ ok: true });
  });
}

/** Re-joins the sockets of a colonia to its current routes (after an assignment changes). */
export async function refreshColoniaMembership(coloniaId) {
  const io = getIo();
  if (!io) return;
  const sockets = await io.in(coloniaRoom(coloniaId)).fetchSockets();
  for (const socket of sockets) {
    for (const routeId of socket.data.routeIds ?? []) socket.leave(routeRoom(routeId));
    const routeIds = await activeRoutesToday(coloniaId);
    socket.join(routeIds.map(routeRoom));
    socket.data.routeIds = routeIds;
  }
}

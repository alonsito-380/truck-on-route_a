import { ADMIN_MONITOR, coloniaRoom, routeRoom, sessionRoom, userRoom } from './rooms.js';

// Services emit through these helpers so they never depend on the HTTP server. Before the
// server registers `io` (scripts, unit tests) every emit is a no-op.
let io = null;

export function setIo(instance) {
  io = instance;
}

export function getIo() {
  return io;
}

export function emitToRoute(routeId, event, payload) {
  io?.to(routeRoom(routeId)).emit(event, payload);
}

export function emitToColonia(coloniaId, event, payload) {
  io?.to(coloniaRoom(coloniaId)).emit(event, payload);
}

export function emitToUser(userId, event, payload) {
  io?.to(userRoom(userId)).emit(event, payload);
}

export function emitToAdmins(event, payload) {
  io?.to(ADMIN_MONITOR).emit(event, payload);
}

/** Tells the user's devices that a session was closed and drops that session's sockets. */
export function disconnectSession(userId, sessionId) {
  if (!io) return;
  io.to(userRoom(userId)).emit('session:revoked', { sessionId });
  io.in(sessionRoom(sessionId)).disconnectSockets(true);
}

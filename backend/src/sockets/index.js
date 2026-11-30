import { Server } from 'socket.io';
import { corsOptions } from '../config/cors.js';
import { logger } from '../config/logger.js';
import * as sessionModel from '../models/sessionModel.js';
import { verifyAccess } from '../services/auth/tokenService.js';
import { setIo } from './emitters.js';
import { ADMIN_MONITOR, sessionRoom, userRoom } from './rooms.js';

// Feature modules register their event handlers here: (io, socket) => void.
const handlerModules = [];

export function registerSocketHandlers(register) {
  handlerModules.push(register);
}

function readCookie(header, name) {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

/** Same rules as the authenticate middleware: valid JWT and an open session. */
async function authenticateSocket(socket, next) {
  try {
    const token =
      socket.handshake.auth?.token ?? readCookie(socket.handshake.headers.cookie, 'access_token');
    const payload = token ? verifyAccess(token) : null;
    const session = payload ? await sessionModel.findActiveById(payload.sid) : null;
    if (!session || session.userId !== payload.sub) return next(new Error('UNAUTHENTICATED'));
    socket.data = { userId: session.userId, role: session.userRole, sessionId: session.id };
    return next();
  } catch (error) {
    logger.error({ err: { message: error.message } }, 'socket auth failed');
    return next(new Error('UNAUTHENTICATED'));
  }
}

export function initSockets(httpServer) {
  // Clients only send small events (colonia:subscribe), so a large message is refused.
  const io = new Server(httpServer, {
    path: '/socket.io',
    cors: corsOptions,
    maxHttpBufferSize: 16 * 1024,
  });
  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    const { userId, role, sessionId } = socket.data;
    socket.join([userRoom(userId), sessionRoom(sessionId)]);
    if (role === 'admin') socket.join(ADMIN_MONITOR);
    for (const register of handlerModules) register(io, socket);
  });

  setIo(io);
  return io;
}

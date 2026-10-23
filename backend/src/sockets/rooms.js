// Socket.IO room names (contracts/socket-events.md).
export const ADMIN_MONITOR = 'admin:monitor';

export const userRoom = (userId) => `user:${userId}`;
export const sessionRoom = (sessionId) => `session:${sessionId}`;
export const coloniaRoom = (coloniaId) => `colonia:${coloniaId}`;
export const routeRoom = (routeId) => `route:${routeId}`;

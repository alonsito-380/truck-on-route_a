import { io } from 'socket.io-client';
import { refreshSession } from './api';

/** Same origin as the panel; the access_token cookie authenticates the handshake. */
export function createSocket() {
  const socket = io('/', { path: '/socket.io', withCredentials: true, autoConnect: false });
  socket.on('connect_error', async (error) => {
    if (error?.message !== 'UNAUTHENTICATED') return;
    try {
      if (await refreshSession()) socket.connect();
    } catch {
      // socket.io retries by itself when the network comes back.
    }
  });
  return socket;
}

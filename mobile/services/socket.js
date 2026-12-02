import { io } from 'socket.io-client';
import { API_URL, refreshTokens } from './api';
import { getAccessToken } from './authStorage';

/**
 * Socket.IO client authenticated with the access token. When the server rejects an expired
 * token it refreshes the tokens and reconnects (contracts/socket-events.md).
 */
export function createSocket() {
  const socket = io(API_URL, {
    path: '/socket.io',
    transports: ['websocket'],
    autoConnect: false,
    auth: (callback) => {
      getAccessToken()
        .catch(() => null)
        .then((token) => callback({ token }));
    },
  });

  socket.on('connect_error', async (error) => {
    if (error?.message !== 'UNAUTHENTICATED') return;
    try {
      if (await refreshTokens()) socket.connect();
    } catch {
      // Offline: socket.io keeps retrying on its own when the network comes back.
    }
  });

  return socket;
}

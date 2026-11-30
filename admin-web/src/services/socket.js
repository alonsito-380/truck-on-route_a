import { io } from 'socket.io-client';
import { refreshSession } from './api';
import { SOCKET_URL } from './apiConfig';

/** The panel's origin or VITE_API_URL's; the access_token cookie authenticates the handshake. */
export function createSocket() {
  const socket = io(SOCKET_URL, { path: '/socket.io', withCredentials: true, autoConnect: false });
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

let shared = null;

/** One connected socket for the whole panel, created on first use. */
export function getSocket() {
  shared ??= createSocket();
  if (!shared.connected && !shared.active) shared.connect();
  return shared;
}

/** On sign out: the next getSocket() opens a new connection with the new session. */
export function closeSocket() {
  shared?.disconnect();
  shared = null;
}

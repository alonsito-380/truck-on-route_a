import { useEffect } from 'react';
import { getSessionId } from '../services/authStorage';
import { useSessionStore } from './useSessionStore';
import { useSocket } from './useSocket';

export const REVOKED_MESSAGE = 'Tu sesión se cerró desde otro dispositivo';

/**
 * FR-037: when this device's session is closed elsewhere (session:revoked), forget the tokens
 * and go back to the login with a message. Other sessions of the same user are ignored.
 */
export function useSessionRevoked() {
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) return undefined;
    const onRevoked = async ({ sessionId } = {}) => {
      if (sessionId && sessionId === (await getSessionId())) {
        await useSessionStore.getState().expire(REVOKED_MESSAGE);
      }
    };
    socket.on('session:revoked', onRevoked);
    return () => socket.off('session:revoked', onRevoked);
  }, [socket]);
}

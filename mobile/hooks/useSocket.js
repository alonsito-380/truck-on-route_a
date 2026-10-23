import { createContext, createElement, useContext, useEffect, useMemo, useState } from 'react';
import { createSocket } from '../services/socket';
import { useSessionStore } from './useSessionStore';

const SocketContext = createContext({ socket: null, connected: false });

/** Opens one Socket.IO connection while the user is signed in and shares it with the screens. */
export function SocketProvider({ children }) {
  const signedIn = useSessionStore((state) => state.status === 'signedIn');
  const userId = useSessionStore((state) => state.user?.id);
  const socket = useMemo(() => (signedIn && userId ? createSocket() : null), [signedIn, userId]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!socket) return undefined;
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.connect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.disconnect();
    };
  }, [socket]);

  const value = useMemo(
    () => ({ socket, connected: Boolean(socket) && connected }),
    [socket, connected],
  );
  return createElement(SocketContext.Provider, { value }, children);
}

export function useSocket() {
  return useContext(SocketContext);
}

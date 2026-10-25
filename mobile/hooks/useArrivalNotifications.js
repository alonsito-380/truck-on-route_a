import { useEffect } from 'react';
import {
  configureNotifications,
  ensureNotificationPermission,
  showLocal,
  tryRegisterPushToken,
} from '../services/notifications';
import { useSocket } from './useSocket';

/**
 * Shows the server's arrival notices (notification:show) as local notifications (FR-027/028).
 * Mounted once, in the citizen layout. The server already skips citizens who turned them off.
 */
export function useArrivalNotifications() {
  const { socket } = useSocket();

  useEffect(() => {
    (async () => {
      await configureNotifications();
      if (await ensureNotificationPermission()) await tryRegisterPushToken();
    })().catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const onShow = (notice) => {
      showLocal({ title: notice.title, body: notice.body }).catch(() => {});
    };
    socket.on('notification:show', onShow);
    return () => socket.off('notification:show', onShow);
  }, [socket]);
}

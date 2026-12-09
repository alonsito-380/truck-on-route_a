import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../services/api';
import { getSocket } from '../services/socket';

export const REPORTS_KEY = ['admin', 'reports', 'open'];

/**
 * Open problems reported by the drivers from the app. New ones arrive by Socket.IO
 * (report:new); the trucks list and the dashboard are refreshed with them.
 */
export function useOpenReports() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: REPORTS_KEY, queryFn: () => api.get('/admin/reports') });

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: REPORTS_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'trucks'] });
    };
    socket.on('report:new', refresh);
    socket.on('report:resolved', refresh);
    return () => {
      socket.off('report:new', refresh);
      socket.off('report:resolved', refresh);
    };
  }, [queryClient]);

  return query;
}

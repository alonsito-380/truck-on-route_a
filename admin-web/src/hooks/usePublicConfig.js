import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';

/** Map styles and other public settings (GET /config/public). */
export function usePublicConfig() {
  return useQuery({
    queryKey: ['config', 'public'],
    queryFn: () => api.get('/config/public', { auth: false }),
    staleTime: Infinity,
  });
}

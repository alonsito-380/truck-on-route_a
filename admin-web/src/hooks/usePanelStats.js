import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';

/** Indicator cards of GET /admin/dashboard (same cache as Inicio). */
export function useDashboard() {
  return useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => api.get('/admin/dashboard'),
    refetchInterval: 60000,
  }).data;
}

/** Total of a paged admin list (e.g. '/admin/drivers?status=active'), asking for one row. */
export function useListTotal(path) {
  const separator = path.includes('?') ? '&' : '?';
  return useQuery({
    queryKey: ['admin', 'total', path],
    queryFn: () => api.get(`${path}${separator}pageSize=1`),
  }).data?.total;
}

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../services/api';
import { applyPosition, applyStatus } from '../services/liveUpdates';
import { useSocket } from './useSocket';

const liveKey = (coloniaId) => ['colonias', coloniaId, 'live'];

/**
 * Live view of a colonia: the snapshot (GET /colonias/:id/live) plus Socket.IO updates, so the
 * truck moves and the ETA changes without reloading (FR-016, FR-018, FR-023). After a
 * reconnection or an assignment/route change, the snapshot is fetched again.
 */
export function useColoniaLive(coloniaId) {
  const queryClient = useQueryClient();
  const { socket, connected } = useSocket();

  const live = useQuery({
    queryKey: liveKey(coloniaId),
    queryFn: () => api.get(`/colonias/${coloniaId}/live`),
    enabled: Boolean(coloniaId),
  });

  const colonia = useQuery({
    queryKey: ['colonias', coloniaId],
    queryFn: () => api.get(`/colonias/${coloniaId}`),
    enabled: Boolean(coloniaId),
    staleTime: 60 * 60 * 1000,
  });

  useEffect(() => {
    if (!socket || !connected || !coloniaId) return undefined;
    const refetch = () => queryClient.invalidateQueries({ queryKey: liveKey(coloniaId) });

    const onPosition = (payload) => {
      const current = queryClient.getQueryData(liveKey(coloniaId));
      const next = applyPosition(current, coloniaId, payload);
      if (next) queryClient.setQueryData(liveKey(coloniaId), next);
      else refetch();
    };
    const onStatus = (payload) =>
      queryClient.setQueryData(liveKey(coloniaId), (current) => applyStatus(current, payload));

    socket.emit('colonia:subscribe', { coloniaId }, refetch);
    socket.on('truck:position', onPosition);
    socket.on('truck:status', onStatus);
    socket.on('assignment:changed', refetch);
    socket.on('route:changed', refetch);
    return () => {
      socket.emit('colonia:unsubscribe', { coloniaId });
      socket.off('truck:position', onPosition);
      socket.off('truck:status', onStatus);
      socket.off('assignment:changed', refetch);
      socket.off('route:changed', refetch);
    };
  }, [socket, connected, coloniaId, queryClient]);

  return {
    live: live.data,
    zone: colonia.data?.zone ?? null,
    isLoading: live.isLoading,
    error: live.error,
    refetch: live.refetch,
  };
}

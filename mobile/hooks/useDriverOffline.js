import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { create } from 'zustand';
import { api } from '../services/api';
import * as offlineStore from '../services/offlineStore';
import { syncReminders } from '../services/reminders';
import { useSessionStore } from './useSessionStore';
import { useSocket } from './useSocket';

const remindersEnabled = () =>
  useSessionStore.getState().user?.preferences?.remindersEnabled !== false;

/**
 * The driver's data (status, today, schedule, routes). `stale` is true while showing what was
 * saved on the phone because the server cannot be reached (FR-046).
 */
export const useDriverStore = create((set) => ({
  bundle: null,
  stale: false,
  loading: true,
  error: null,

  /** Downloads the bundle, saves it and reschedules the reminders; offline, uses the saved one. */
  async refresh() {
    let bundle;
    try {
      bundle = await api.get('/driver/me/offline');
    } catch (error) {
      const saved = await offlineStore.load().catch(() => null);
      return set({
        bundle: saved?.bundle ?? null,
        stale: Boolean(saved),
        loading: false,
        error: saved ? null : error,
      });
    }
    set({ bundle, stale: false, loading: false, error: null });
    try {
      await offlineStore.save(bundle);
      await syncReminders(bundle, remindersEnabled());
    } catch {
      // The screen already has fresh data; the cache and reminders are retried next time.
    }
    return undefined;
  },

  /** Shows the saved bundle at once while the download is on its way. */
  async loadSaved() {
    const saved = await offlineStore.load().catch(() => null);
    set((state) =>
      state.bundle || !saved ? state : { bundle: saved.bundle, stale: true, loading: false },
    );
  },

  reset() {
    set({ bundle: null, stale: false, loading: true, error: null });
  },
}));

/**
 * Keeps the bundle up to date: on sign-in, when the connection comes back (NetInfo) and when
 * the server says the assignment or the schedule changed. Mounted once, in the driver layout.
 */
export function useDriverOfflineSync() {
  const { socket } = useSocket();

  useEffect(() => {
    const { loadSaved, refresh } = useDriverStore.getState();
    loadSaved();
    refresh();
    let wasConnected = true;
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = state.isConnected !== false;
      if (connected && !wasConnected) useDriverStore.getState().refresh();
      wasConnected = connected;
    });
    return () => {
      unsubscribe();
      useDriverStore.getState().reset();
    };
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => useDriverStore.getState().refresh();
    socket.on('assignment:changed', refresh);
    socket.on('schedule:changed', refresh);
    return () => {
      socket.off('assignment:changed', refresh);
      socket.off('schedule:changed', refresh);
    };
  }, [socket]);
}

/** Read-only view of the driver's data for the screens. */
export function useDriverOffline() {
  return useDriverStore();
}

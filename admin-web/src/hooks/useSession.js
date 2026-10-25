import { create } from 'zustand';
import { api, setSessionExpiredHandler } from '../services/api';
import { closeSocket } from '../services/socket';

/** status: 'loading' | 'signedIn' | 'signedOut'. Only admins can sign in to the panel. */
export const useSession = create((set) => ({
  user: null,
  status: 'loading',

  async hydrate() {
    try {
      const user = await api.get('/me');
      set(
        user.role === 'admin' ? { user, status: 'signedIn' } : { user: null, status: 'signedOut' },
      );
    } catch {
      set({ user: null, status: 'signedOut' });
    }
  },

  async signIn(email, password) {
    const { user } = await api.post(
      '/auth/login',
      { email, password, client: 'web', deviceLabel: navigator.userAgent.slice(0, 120) },
      { auth: false },
    );
    set({ user, status: 'signedIn' });
  },

  async signOut() {
    try {
      await api.post('/auth/logout', undefined, { retry: false });
    } finally {
      closeSocket();
      set({ user: null, status: 'signedOut' });
    }
  },

  expire() {
    closeSocket();
    set({ user: null, status: 'signedOut' });
  },
}));

setSessionExpiredHandler(() => useSession.getState().expire());

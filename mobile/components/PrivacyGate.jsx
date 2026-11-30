import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useSessionStore } from '../hooks/useSessionStore';
import { api } from '../services/api';
import { PRIVACY_NOTICE_KEY, PrivacyNoticeModal, fetchPrivacyNotice } from './PrivacyNoticeModal';

/**
 * Asks the signed-in user to accept the privacy notice when the accepted version is not the
 * current one (a new notice, or a driver account created by an administrator). It cannot be
 * dismissed: the only other option is to sign out.
 */
export function PrivacyGate() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const signOut = useSessionStore((state) => state.signOut);
  const [accepting, setAccepting] = useState(false);
  const notice = useQuery({
    queryKey: PRIVACY_NOTICE_KEY,
    queryFn: fetchPrivacyNotice,
    enabled: Boolean(user),
    staleTime: 60 * 60 * 1000,
  });

  const pending =
    Boolean(user && notice.data) &&
    user.role !== 'admin' &&
    user.privacy !== undefined &&
    user.privacy?.version !== notice.data.version;

  async function accept(version) {
    setAccepting(true);
    try {
      setUser(await api.put('/me/privacy', { version }));
    } catch (error) {
      await notice.refetch();
      Alert.alert('No se guardó tu aceptación', error.message);
    } finally {
      setAccepting(false);
    }
  }

  return (
    <PrivacyNoticeModal
      visible={pending}
      title="Actualizamos el aviso de privacidad"
      intro="Para seguir usando Truck On Route, lee y acepta el aviso vigente."
      onAccept={accept}
      accepting={accepting}
      closeLabel="Cerrar sesión"
      onClose={signOut}
    />
  );
}

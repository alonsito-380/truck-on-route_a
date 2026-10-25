import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, Modal, ScrollView, Text, View } from 'react-native';
import { api } from '../services/api';
import { AppButton } from './ui/AppButton';
import { SafeAreaView } from './ui/interop';

export const PRIVACY_NOTICE_KEY = ['privacyNotice'];

export function fetchPrivacyNotice() {
  return api.get('/privacyNotice', { auth: false });
}

/**
 * Full text of GET /privacyNotice (FR-002). Used in the sign-up and in Mi cuenta. With
 * `onAccept` it also shows "Acepto el aviso".
 */
export function PrivacyNoticeModal({ visible, onClose, onAccept }) {
  const notice = useQuery({
    queryKey: PRIVACY_NOTICE_KEY,
    queryFn: fetchPrivacyNotice,
    enabled: visible,
    staleTime: Infinity,
  });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
        <View className="flex-1 gap-4 px-5 pt-4">
          <Text accessibilityRole="header" className="font-sans-bold text-heading text-on-surface">
            Aviso de privacidad
          </Text>
          {notice.isLoading ? <ActivityIndicator className="text-primary" /> : null}
          {notice.error ? (
            <Text accessibilityRole="alert" className="font-sans text-body text-danger">
              {notice.error.message}
            </Text>
          ) : null}
          {notice.data ? (
            <ScrollView className="flex-1" contentContainerClassName="gap-3 pb-4">
              <Text className="font-sans text-caption text-on-surface-variant">
                Versión {notice.data.version}
              </Text>
              <Text className="font-sans text-body text-on-surface">{notice.data.text}</Text>
            </ScrollView>
          ) : null}
          <View className="gap-3 pb-4">
            {onAccept ? (
              <AppButton
                label="Acepto el aviso"
                onPress={() => onAccept(notice.data.version)}
                disabled={!notice.data}
              />
            ) : null}
            <AppButton label="Cerrar" variant="secondary" onPress={onClose} />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

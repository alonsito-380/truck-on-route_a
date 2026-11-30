import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, Text, View } from 'react-native';
import { api } from '../services/api';
import { AppButton } from './ui/AppButton';
import { SegmentedControl } from './ui/SegmentedControl';
import { SafeAreaView } from './ui/interop';

export const PRIVACY_NOTICE_KEY = ['privacyNotice'];

export function fetchPrivacyNotice() {
  return api.get('/privacyNotice', { auth: false });
}

const VERSIONS = [
  { value: 'simplified', label: 'Simplificado' },
  { value: 'integral', label: 'Integral' },
];

/**
 * GET /privacyNotice (FR-002, LFPDPPP): simplified notice first and the integral one in its
 * tab. Used in the sign-up, in Mi cuenta and when a new version must be accepted. With
 * `onAccept` it also shows "Acepto el aviso"; `closeLabel` renames the secondary button.
 */
export function PrivacyNoticeModal({
  visible,
  onClose,
  onAccept,
  title = 'Aviso de privacidad',
  intro = null,
  closeLabel = 'Cerrar',
  accepting = false,
}) {
  const [which, setWhich] = useState('simplified');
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
            {title}
          </Text>
          {intro ? <Text className="font-sans text-body text-on-surface">{intro}</Text> : null}
          <SegmentedControl options={VERSIONS} value={which} onChange={setWhich} />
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
              <Text selectable className="font-sans text-body text-on-surface">
                {which === 'integral' && notice.data.integral
                  ? notice.data.integral
                  : notice.data.text}
              </Text>
            </ScrollView>
          ) : null}
          <View className="gap-3 pb-4">
            {onAccept ? (
              <AppButton
                label="Acepto el aviso"
                onPress={() => onAccept(notice.data.version)}
                disabled={!notice.data || accepting}
                loading={accepting}
              />
            ) : null}
            <AppButton label={closeLabel} variant="secondary" onPress={onClose} />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

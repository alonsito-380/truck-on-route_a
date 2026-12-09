import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api } from '../../services/api';
import { AppButton } from '../ui/AppButton';
import { Icon } from '../ui/Icon';

export const REPORT_KINDS = [
  { value: 'breakdown', label: 'Camión descompuesto', icon: 'car-repair' },
  { value: 'road_closed', label: 'Calle cerrada', icon: 'block' },
  { value: 'other', label: 'Otro', icon: 'more-horiz' },
];

/**
 * "Reportar un problema": the kind and a comment (required for "Otro"). It reaches the panel at
 * once (aviso en Inicio y en Camiones). `onSent` gets the saved report.
 */
export function ReportProblemModal({ visible, onClose, onSent, offline = false }) {
  const [kind, setKind] = useState(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  function close() {
    setKind(null);
    setComment('');
    setError(null);
    onClose();
  }

  async function send() {
    if (!kind) return setError('Elige qué pasó');
    if (kind === 'other' && !comment.trim()) return setError('Cuéntanos qué pasó');
    setError(null);
    setSending(true);
    try {
      const report = await api.post('/driver/me/reports', {
        kind,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      });
      setSending(false);
      close();
      onSent?.(report);
    } catch (failure) {
      setSending(false);
      setError(failure.message);
    }
    return undefined;
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <View className="flex-1 justify-end bg-black/40">
        <View className="max-h-[90%] rounded-t-sheet bg-surface">
          <ScrollView
            contentContainerClassName="gap-4 p-5 pb-8"
            keyboardShouldPersistTaps="handled"
          >
            <View className="flex-row items-center justify-between">
              <Text
                accessibilityRole="header"
                className="font-sans-bold text-title text-on-surface"
              >
                Reportar un problema
              </Text>
              <Pressable
                onPress={close}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                className="min-h-touch min-w-touch items-center justify-center"
              >
                <Icon name="close" className="text-on-surface" />
              </Pressable>
            </View>
            <Text className="font-sans text-body text-on-surface-variant">
              El administrador lo verá al momento en el panel.
            </Text>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Tipo de problema"
              className="gap-2"
            >
              {REPORT_KINDS.map((option) => {
                const selected = kind === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setKind(option.value)}
                    accessibilityRole="radio"
                    accessibilityLabel={option.label}
                    accessibilityState={{ checked: selected, selected }}
                    className={`min-h-control flex-row items-center gap-3 rounded-control px-4 ${
                      selected
                        ? 'border-2 border-primary bg-primary-container'
                        : 'border border-divider'
                    }`}
                  >
                    <Icon name={option.icon} className="text-primary" />
                    <Text className="flex-1 font-sans-bold text-body text-on-surface">
                      {option.label}
                    </Text>
                    <Icon
                      name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
                      className={selected ? 'text-primary' : 'text-on-surface-variant'}
                    />
                  </Pressable>
                );
              })}
            </View>
            <View className="gap-1.5">
              <Text className="font-sans-bold text-label text-on-surface">
                {kind === 'other' ? 'Comentario' : 'Comentario (opcional)'}
              </Text>
              <TextInput
                value={comment}
                onChangeText={setComment}
                multiline
                maxLength={500}
                accessibilityLabel="Comentario"
                placeholder="Por ejemplo: la calle Hidalgo está cerrada por obras"
                placeholderClassName="text-on-surface-variant"
                className="min-h-[96px] rounded-control border border-divider bg-surface-variant/50 p-3 font-sans text-body text-on-surface"
                textAlignVertical="top"
              />
            </View>
            {offline ? (
              <Text className="rounded-control bg-warning-container p-3 font-sans text-body text-warning">
                Sin conexión: envíalo cuando vuelvas a tener internet.
              </Text>
            ) : null}
            {error ? (
              <Text
                accessibilityRole="alert"
                className="rounded-control bg-danger-container p-3 font-sans text-body text-danger"
              >
                {error}
              </Text>
            ) : null}
            <AppButton
              label="Enviar reporte"
              icon="send"
              onPress={send}
              loading={sending}
              disabled={offline}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

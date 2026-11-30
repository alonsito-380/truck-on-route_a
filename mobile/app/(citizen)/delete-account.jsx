import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { TextField } from '../../components/ui/TextField';
import { useSessionStore } from '../../hooks/useSessionStore';
import { api } from '../../services/api';

const ERASED = [
  'Tu nombre, teléfono y correo',
  'Tu foto de perfil',
  'Tu domicilio y tus preferencias',
  'Todas tus sesiones abiertas',
];

/** Eliminar cuenta (FR-056): says what is erased and asks for the password. */
export default function DeleteAccountScreen() {
  const expire = useSessionStore((state) => state.expire);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setDeleting(true);
    try {
      await api.delete('/me', { body: { password } });
      await expire('Tu cuenta se eliminó');
    } catch (deleteError) {
      setError(deleteError.fields?.password ?? deleteError.message);
      setDeleting(false);
    }
  }

  function confirm() {
    if (!password) return setError('Escribe tu contraseña');
    setError(null);
    Alert.alert('¿Eliminar tu cuenta?', 'Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar cuenta', style: 'destructive', onPress: remove },
    ]);
    return undefined;
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <Screen scroll>
        <ScreenHeader title="Eliminar cuenta" back />
        <Card className="gap-3 border-2 border-danger">
          <View className="flex-row items-center gap-2">
            <Icon name="warning" className="text-danger" />
            <Text className="flex-1 font-sans-bold text-heading text-danger">
              Se borrará de forma permanente:
            </Text>
          </View>
          {ERASED.map((item) => (
            <View key={item} className="flex-row items-center gap-2">
              <Icon name="remove-circle-outline" size={20} className="text-danger" />
              <Text className="flex-1 font-sans text-body text-on-surface">{item}</Text>
            </View>
          ))}
          <Text className="font-sans text-caption text-on-surface-variant">
            Podrás crear una cuenta nueva con el mismo correo cuando quieras.
          </Text>
        </Card>
        <Card className="gap-4">
          <TextField
            label="Confirma con tu contraseña"
            icon="lock-outline"
            value={password}
            onChangeText={setPassword}
            error={error}
            secure
            autoComplete="current-password"
          />
          <AppButton
            label="Eliminar cuenta"
            icon="delete-forever"
            variant="danger"
            loading={deleting}
            onPress={confirm}
          />
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

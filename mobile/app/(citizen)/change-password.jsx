import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Text } from 'react-native';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { TextField } from '../../components/ui/TextField';
import { api } from '../../services/api';
import { passwordError } from '../../services/validation';

/** Cambiar contraseña (FR-035): asks for the current one. */
export default function ChangePasswordScreen() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  async function save() {
    const found = {};
    if (!form.currentPassword) found.currentPassword = 'Escribe tu contraseña actual';
    const weak = passwordError(form.newPassword);
    if (weak) found.newPassword = weak;
    else if (form.newPassword !== form.confirm) found.confirm = 'Las contraseñas no coinciden';
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await api.put('/me/password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      Alert.alert('Contraseña actualizada', 'Usa la nueva contraseña la próxima vez que entres.');
      router.back();
    } catch (error) {
      setErrors(error.fields ?? {});
      if (!error.fields) setMessage(error.message);
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <Screen scroll>
        <ScreenHeader title="Cambiar contraseña" back />
        <Card className="gap-4">
          <TextField
            label="Contraseña actual"
            icon="lock-outline"
            value={form.currentPassword}
            onChangeText={update('currentPassword')}
            error={errors.currentPassword}
            secure
            autoComplete="current-password"
          />
          <TextField
            label="Nueva contraseña"
            icon="lock-reset"
            value={form.newPassword}
            onChangeText={update('newPassword')}
            error={errors.newPassword}
            hint="Al menos 8 caracteres, con una letra y un número"
            secure
            autoComplete="new-password"
          />
          <TextField
            label="Confirmar nueva contraseña"
            icon="lock-reset"
            value={form.confirm}
            onChangeText={update('confirm')}
            error={errors.confirm}
            secure
            autoComplete="new-password"
          />
          {message ? (
            <Text
              accessibilityRole="alert"
              className="rounded-control bg-danger-container p-3 font-sans text-body text-danger"
            >
              {message}
            </Text>
          ) : null}
          <AppButton label="Cambiar contraseña" loading={saving} onPress={save} />
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

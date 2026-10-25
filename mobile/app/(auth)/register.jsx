import { useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { BrandHeader } from '../../components/BrandHeader';
import {
  PRIVACY_NOTICE_KEY,
  PrivacyNoticeModal,
  fetchPrivacyNotice,
} from '../../components/PrivacyNoticeModal';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { useSessionStore } from '../../hooks/useSessionStore';
import { validateRegister } from '../../services/validation';

function PrivacyCheckbox({ checked, onToggle }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel="Acepto el aviso de privacidad"
      className="min-h-touch flex-row items-center gap-3"
    >
      <Icon
        name={checked ? 'check-box' : 'check-box-outline-blank'}
        size={28}
        className="text-primary"
      />
      <Text className="flex-1 font-sans text-body text-on-surface">
        Acepto el aviso de privacidad
      </Text>
    </Pressable>
  );
}

export default function RegisterScreen() {
  const register = useSessionStore((state) => state.register);
  const notice = useQuery({
    queryKey: PRIVACY_NOTICE_KEY,
    queryFn: fetchPrivacyNotice,
    staleTime: Infinity,
  });
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', password: '' });
  const [accepted, setAccepted] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  async function submit() {
    const found = validateRegister(form);
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length > 0 || !accepted) return;
    if (!notice.data) {
      setMessage('No pudimos cargar el aviso de privacidad. Revisa tu conexión.');
      return;
    }
    setLoading(true);
    try {
      // On success the root layout opens the citizen section.
      await register({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        password: form.password,
        privacyVersion: notice.data.version,
      });
    } catch (error) {
      setErrors(error.fields ?? {});
      setMessage(error.fields ? null : error.message);
      if (error.fields?.privacyAccepted) {
        setAccepted(false);
        notice.refetch();
      }
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <Screen scroll edges={['top', 'bottom']}>
        <BrandHeader />
        <Card className="gap-4">
          <View className="items-center gap-1">
            <Text className="font-sans-bold text-heading text-on-surface">Crear cuenta</Text>
            <Text className="font-sans text-body text-on-surface-variant">
              Únete a Truck On Route
            </Text>
          </View>
          <TextField
            label="Nombre completo"
            icon="person-outline"
            value={form.fullName}
            onChangeText={update('fullName')}
            error={errors.fullName}
            autoComplete="name"
            textContentType="name"
          />
          <TextField
            label="Teléfono"
            icon="phone"
            value={form.phone}
            onChangeText={update('phone')}
            error={errors.phone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            placeholder="55 1234 5678"
          />
          <TextField
            label="Correo electrónico"
            icon="mail-outline"
            value={form.email}
            onChangeText={update('email')}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            placeholder="nombre@correo.com"
          />
          <TextField
            label="Contraseña"
            icon="lock-outline"
            value={form.password}
            onChangeText={update('password')}
            error={errors.password}
            hint="Al menos 8 caracteres, con una letra y un número"
            secure
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <View className="gap-1">
            <PrivacyCheckbox checked={accepted} onToggle={() => setAccepted((value) => !value)} />
            <Pressable
              onPress={() => setShowNotice(true)}
              accessibilityRole="link"
              className="min-h-touch justify-center"
            >
              <Text className="font-sans-bold text-body text-primary underline">
                Leer el aviso de privacidad
              </Text>
            </Pressable>
            {!accepted ? (
              <Text className="font-sans text-caption text-on-surface-variant">
                Para crear tu cuenta debes aceptar el aviso de privacidad.
              </Text>
            ) : null}
          </View>
          {message ? (
            <Text
              accessibilityRole="alert"
              className="rounded-control bg-danger-container p-3 font-sans text-body text-danger"
            >
              {message}
            </Text>
          ) : null}
          <AppButton label="Crear cuenta" onPress={submit} loading={loading} disabled={!accepted} />
          <Link href="/login" replace asChild>
            <Pressable accessibilityRole="link" className="min-h-touch items-center justify-center">
              <Text className="font-sans text-body text-on-surface-variant">
                ¿Ya tienes cuenta?{' '}
                <Text className="font-sans-bold text-primary">Inicia sesión</Text>
              </Text>
            </Pressable>
          </Link>
        </Card>
      </Screen>
      <PrivacyNoticeModal
        visible={showNotice}
        onClose={() => setShowNotice(false)}
        onAccept={() => {
          setAccepted(true);
          setShowNotice(false);
        }}
      />
    </KeyboardAvoidingView>
  );
}

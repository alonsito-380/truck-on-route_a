import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { BrandHeader } from '../../components/BrandHeader';
import { PrivacyNoticeModal } from '../../components/PrivacyNoticeModal';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { useSessionStore } from '../../hooks/useSessionStore';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ email, password }) {
  const errors = {};
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Escribe un correo válido';
  if (!password) errors.password = 'Escribe tu contraseña';
  return errors;
}

export default function LoginScreen() {
  const signIn = useSessionStore((state) => state.signIn);
  const signedOutReason = useSessionStore((state) => state.signedOutReason);
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  async function submit() {
    const found = validate(form);
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length > 0) return;
    setLoading(true);
    try {
      // On success the root layout switches to the section of the user's role.
      await signIn(form.email.trim(), form.password);
    } catch (error) {
      setMessage(error.message);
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
            <Text className="font-sans-bold text-heading text-on-surface">
              Bienvenido de vuelta
            </Text>
            <Text className="font-sans text-body text-on-surface-variant">
              Inicia sesión para continuar
            </Text>
          </View>
          {signedOutReason && !message ? (
            <Text
              accessibilityRole="alert"
              className="rounded-control bg-warning-container p-3 font-sans text-body text-warning"
            >
              {signedOutReason}
            </Text>
          ) : null}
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
            secure
            autoComplete="current-password"
            textContentType="password"
            onSubmitEditing={submit}
          />
          {message ? (
            <Text
              accessibilityRole="alert"
              className="rounded-control bg-danger-container p-3 font-sans text-body text-danger"
            >
              {message}
            </Text>
          ) : null}
          <AppButton label="Iniciar sesión" onPress={submit} loading={loading} />
          <Link href="/forgot-password" asChild>
            <Pressable accessibilityRole="link" className="min-h-touch items-center justify-center">
              <Text className="font-sans-bold text-body text-primary">
                ¿Olvidaste tu contraseña?
              </Text>
            </Pressable>
          </Link>
        </Card>
        <Link href="/register" replace asChild>
          <Pressable accessibilityRole="link" className="min-h-touch items-center justify-center">
            <Text className="font-sans text-body text-on-surface-variant">
              ¿No tienes cuenta? <Text className="font-sans-bold text-primary">Crear cuenta</Text>
            </Text>
          </Pressable>
        </Link>
        <Pressable
          onPress={() => setPrivacyOpen(true)}
          accessibilityRole="link"
          className="min-h-touch items-center justify-center"
        >
          <Text className="font-sans text-caption text-on-surface-variant underline">
            Aviso de privacidad
          </Text>
        </Pressable>
        <PrivacyNoticeModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

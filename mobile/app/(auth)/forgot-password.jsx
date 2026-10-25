import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { BrandHeader } from '../../components/BrandHeader';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { api } from '../../services/api';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Step 1: email. Step 2: the 6-digit code from the email and the new password (FR-004). */
export default function ForgotPasswordScreen() {
  const [step, setStep] = useState('email'); // 'email' | 'code' | 'done'
  const [form, setForm] = useState({ email: '', code: '', newPassword: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  async function run(action) {
    setMessage(null);
    setLoading(true);
    try {
      await action();
    } catch (error) {
      setErrors(error.fields ?? {});
      setMessage(error.fields ? null : error.message);
    } finally {
      setLoading(false);
    }
  }

  function sendCode() {
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      setErrors({ email: 'Escribe un correo válido' });
      return;
    }
    setErrors({});
    run(async () => {
      await api.post('/auth/password/forgot', { email: form.email.trim() }, { auth: false });
      setStep('code');
    });
  }

  function resetPassword() {
    const found = {};
    if (!/^\d{6}$/.test(form.code.trim())) found.code = 'El código tiene 6 dígitos';
    if (form.newPassword.length < 8) {
      found.newPassword = 'La contraseña debe tener al menos 8 caracteres';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    run(async () => {
      await api.post(
        '/auth/password/reset',
        { email: form.email.trim(), code: form.code.trim(), newPassword: form.newPassword },
        { auth: false },
      );
      setStep('done');
    });
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <Screen scroll edges={['top', 'bottom']}>
        <BrandHeader subtitle={null} />
        <Card className="gap-4">
          <Text accessibilityRole="header" className="font-sans-bold text-heading text-on-surface">
            Recuperar contraseña
          </Text>
          {step === 'email' ? (
            <>
              <Text className="font-sans text-body text-on-surface-variant">
                Escribe el correo de tu cuenta y te enviaremos un código de 6 dígitos.
              </Text>
              <TextField
                label="Correo electrónico"
                icon="mail-outline"
                value={form.email}
                onChangeText={update('email')}
                error={errors.email}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                onSubmitEditing={sendCode}
              />
            </>
          ) : null}
          {step === 'code' ? (
            <>
              <Text className="font-sans text-body text-on-surface-variant">
                Si {form.email.trim()} tiene una cuenta, te llegará un código. Vence en 60 minutos.
              </Text>
              <TextField
                label="Código"
                icon="pin"
                value={form.code}
                onChangeText={update('code')}
                error={errors.code}
                keyboardType="number-pad"
                maxLength={6}
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
              />
              <TextField
                label="Nueva contraseña"
                icon="lock-outline"
                value={form.newPassword}
                onChangeText={update('newPassword')}
                error={errors.newPassword}
                hint="Al menos 8 caracteres, con una letra y un número"
                secure
                autoComplete="new-password"
                textContentType="newPassword"
              />
            </>
          ) : null}
          {step === 'done' ? (
            <Text accessibilityLiveRegion="polite" className="font-sans text-body text-on-surface">
              Listo, tu contraseña cambió. Cerramos tus sesiones abiertas; inicia sesión con la
              nueva contraseña.
            </Text>
          ) : null}
          {message ? (
            <Text
              accessibilityRole="alert"
              className="rounded-control bg-danger-container p-3 font-sans text-body text-danger"
            >
              {message}
            </Text>
          ) : null}
          <View className="gap-3">
            {step === 'email' ? (
              <AppButton label="Enviar código" onPress={sendCode} loading={loading} />
            ) : null}
            {step === 'code' ? (
              <>
                <AppButton label="Cambiar contraseña" onPress={resetPassword} loading={loading} />
                <AppButton
                  label="Enviar otro código"
                  variant="ghost"
                  onPress={sendCode}
                  disabled={loading}
                />
              </>
            ) : null}
            <AppButton
              label={step === 'done' ? 'Iniciar sesión' : 'Volver a iniciar sesión'}
              variant={step === 'done' ? 'primary' : 'secondary'}
              onPress={() => router.replace('/login')}
            />
          </View>
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

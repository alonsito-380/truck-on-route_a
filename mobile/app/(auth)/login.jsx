import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AuthShell, Divider } from '../../components/brand/AuthShell';
import { PrivacyNoticeModal } from '../../components/PrivacyNoticeModal';
import { AppButton } from '../../components/ui/AppButton';
import { Icon } from '../../components/ui/Icon';
import { TextField } from '../../components/ui/TextField';
import { useSessionStore } from '../../hooks/useSessionStore';
import { getRememberedEmail, setRememberedEmail } from '../../services/authStorage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ email, password }) {
  const errors = {};
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Escribe un correo válido';
  if (!password) errors.password = 'Escribe tu contraseña';
  return errors;
}

/** "Recordar mi cuenta": keeps the e-mail on the phone for the next login. */
function RememberCheckbox({ checked, onToggle }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel="Recordar mi cuenta"
      className="min-h-[44px] flex-row items-center gap-2"
    >
      <View
        className={`h-6 w-6 items-center justify-center rounded-lg ${
          checked ? 'bg-primary' : 'border-2 border-outline bg-surface'
        }`}
      >
        {checked ? <Icon name="check" size={18} className="text-on-primary" /> : null}
      </View>
      <Text className="font-sans text-caption text-on-surface">Recordar mi cuenta</Text>
    </Pressable>
  );
}

export default function LoginScreen() {
  const signIn = useSessionStore((state) => state.signIn);
  const signedOutReason = useSessionStore((state) => state.signedOutReason);
  const [form, setForm] = useState({ email: '', password: '' });
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getRememberedEmail().then((email) => {
      if (!active || !email) return;
      setRemember(true);
      setForm((current) => (current.email ? current : { ...current, email }));
    });
    return () => {
      active = false;
    };
  }, []);

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  async function submit() {
    const found = validate(form);
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length > 0) return;
    // Only the button shows that it is loading; the splash is never shown again here.
    setLoading(true);
    const email = form.email.trim();
    try {
      await setRememberedEmail(remember ? email : null);
      // On success the root layout switches to the section of the user's role.
      await signIn(email, form.password);
    } catch (error) {
      setMessage(error.message);
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Iniciar sesión"
      subtitle="Accede a tu cuenta para seguir la ruta del camión recolector"
    >
      {signedOutReason && !message ? (
        <Text
          accessibilityRole="alert"
          className="rounded-control bg-warning-container p-3 font-sans text-body text-warning"
        >
          {signedOutReason}
        </Text>
      ) : null}
      <TextField
        pill
        label="Correo electrónico"
        icon="mail-outline"
        value={form.email}
        onChangeText={update('email')}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <TextField
        pill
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
      <View className="flex-row flex-wrap items-center justify-between gap-x-2">
        <RememberCheckbox checked={remember} onToggle={() => setRemember((value) => !value)} />
        <Link href="/forgot-password" asChild>
          <Pressable accessibilityRole="link" className="min-h-[44px] justify-center">
            <Text className="font-sans-bold text-caption text-primary underline">
              ¿Olvidaste tu contraseña?
            </Text>
          </Pressable>
        </Link>
      </View>
      {message ? (
        <Text
          accessibilityRole="alert"
          className="rounded-control bg-danger-container p-3 font-sans text-body text-danger"
        >
          {message}
        </Text>
      ) : null}
      <AppButton
        label="Iniciar sesión"
        iconRight="arrow-forward"
        compact
        onPress={submit}
        loading={loading}
      />
      <Divider label="¿No tienes cuenta?" />
      <Link href="/register" replace asChild>
        <AppButton label="Registrarte" icon="person-add-alt-1" variant="outline" compact />
      </Link>
      <Pressable
        onPress={() => setPrivacyOpen(true)}
        accessibilityRole="link"
        className="min-h-[44px] items-center justify-center"
      >
        <Text className="font-sans text-caption text-on-surface-variant underline dark:text-on-surface">
          Aviso de privacidad
        </Text>
      </Pressable>
      <PrivacyNoticeModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </AuthShell>
  );
}

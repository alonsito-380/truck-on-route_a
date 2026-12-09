import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AuthShell, Divider, GLASS, GlassMessage, styles } from '../../components/brand/AuthShell';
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
        className={`h-6 w-6 items-center justify-center rounded-lg border-2 ${
          checked ? 'border-[#1B6B3A] bg-[#1B6B3A]' : 'border-white bg-white/10'
        }`}
      >
        {checked ? <Icon name="check" size={18} className="text-white" /> : null}
      </View>
      <Text style={styles.shadow} className="font-sans text-caption text-white">
        Recordar mi cuenta
      </Text>
    </Pressable>
  );
}

export default function LoginScreen() {
  const signIn = useSessionStore((state) => state.signIn);
  const signedOutReason = useSessionStore((state) => state.signedOutReason);
  const clearSignedOutReason = useSessionStore((state) => state.clearSignedOutReason);
  // The "session closed" notice shows once: it is copied here and forgotten in the store.
  const [notice, setNotice] = useState(signedOutReason);
  const [form, setForm] = useState({ email: '', password: '' });
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    if (signedOutReason) clearSignedOutReason?.();
  }, [signedOutReason, clearSignedOutReason]);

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

  // Errors only appear after trying to send.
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
      {notice && !message ? (
        <GlassMessage tone="warning" onClose={() => setNotice(null)}>
          {notice}
        </GlassMessage>
      ) : null}
      <TextField
        glass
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
        glass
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
            <Text
              style={styles.shadow}
              className={`font-sans-bold text-caption underline ${GLASS.link}`}
            >
              ¿Olvidaste tu contraseña?
            </Text>
          </Pressable>
        </Link>
      </View>
      {message ? <GlassMessage>{message}</GlassMessage> : null}
      <AppButton
        label="Iniciar sesión"
        iconRight="arrow-forward"
        variant="forest"
        compact
        onPress={submit}
        loading={loading}
      />
      <Divider label="¿No tienes cuenta?" />
      <Link href="/register" replace asChild>
        <AppButton label="Registrarte" icon="person-add-alt-1" variant="glass" compact />
      </Link>
      <Pressable
        onPress={() => setPrivacyOpen(true)}
        accessibilityRole="link"
        className="min-h-[44px] items-center justify-center"
      >
        <Text style={styles.shadow} className={`font-sans text-caption underline ${GLASS.link}`}>
          Aviso de privacidad
        </Text>
      </Pressable>
      <PrivacyNoticeModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </AuthShell>
  );
}

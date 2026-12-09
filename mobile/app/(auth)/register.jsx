import { useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AuthShell, Divider, GLASS, GlassMessage, styles } from '../../components/brand/AuthShell';
import {
  PRIVACY_NOTICE_KEY,
  PrivacyNoticeModal,
  fetchPrivacyNotice,
} from '../../components/PrivacyNoticeModal';
import { AppButton } from '../../components/ui/AppButton';
import { Icon } from '../../components/ui/Icon';
import { TextField } from '../../components/ui/TextField';
import { useSessionStore } from '../../hooks/useSessionStore';
import { validateRegister } from '../../services/validation';

/** "Acepto el [aviso de privacidad]": the box toggles, the green words open the notice. */
function PrivacyCheckbox({ checked, onToggle, onOpenNotice }) {
  return (
    <View className="flex-row flex-wrap items-center">
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel="Acepto el aviso de privacidad"
        className="min-h-[44px] flex-row items-center gap-2"
      >
        <Icon
          name={checked ? 'check-box' : 'check-box-outline-blank'}
          size={26}
          className="text-white"
        />
        <Text style={styles.shadow} className="font-sans text-caption text-white">
          Acepto el
        </Text>
      </Pressable>
      <Pressable
        onPress={onOpenNotice}
        accessibilityRole="link"
        accessibilityLabel="Leer el aviso de privacidad"
        className="min-h-[44px] justify-center pl-1"
      >
        <Text
          style={styles.shadow}
          className={`font-sans-bold text-caption underline ${GLASS.link}`}
        >
          aviso de privacidad
        </Text>
      </Pressable>
    </View>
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
  // "Acepta el aviso…" only appears after trying to send without accepting.
  const [attempted, setAttempted] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  async function submit() {
    setAttempted(true);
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
    <AuthShell compact title="Crear cuenta" subtitle="Únete a Truck On Route">
      <TextField
        glass
        dense
        label="Nombre completo"
        icon="person-outline"
        value={form.fullName}
        onChangeText={update('fullName')}
        error={errors.fullName}
        autoComplete="name"
        textContentType="name"
      />
      <TextField
        glass
        dense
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
        glass
        dense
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
        glass
        dense
        label="Contraseña"
        icon="lock-outline"
        value={form.password}
        onChangeText={update('password')}
        error={errors.password}
        hint="Mín. 8, con letra y número"
        secure
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <PrivacyCheckbox
        checked={accepted}
        onToggle={() => setAccepted((value) => !value)}
        onOpenNotice={() => setShowNotice(true)}
      />
      {attempted && !accepted ? (
        <GlassMessage>Acepta el aviso de privacidad para crear tu cuenta.</GlassMessage>
      ) : null}
      {message ? <GlassMessage>{message}</GlassMessage> : null}
      <AppButton
        label="Crear cuenta"
        iconRight="arrow-forward"
        variant="forest"
        compact
        onPress={submit}
        loading={loading}
        dimmed={!accepted}
        accessibilityHint={accepted ? undefined : 'Primero acepta el aviso de privacidad'}
      />
      <Divider label="¿Ya tienes cuenta?" />
      <Link href="/login" replace asChild>
        <AppButton label="Iniciar sesión" icon="login" variant="glass" compact />
      </Link>
      <PrivacyNoticeModal
        visible={showNotice}
        onClose={() => setShowNotice(false)}
        onAccept={() => {
          setAccepted(true);
          setShowNotice(false);
        }}
      />
    </AuthShell>
  );
}

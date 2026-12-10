import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { AddressEditor } from '../../components/AddressEditor';
import { ProfilePhoto } from '../../components/ProfilePhoto';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { TextField } from '../../components/ui/TextField';
import { useSessionStore } from '../../hooks/useSessionStore';
import { api } from '../../services/api';
import { validateProfile } from '../../services/validation';

/**
 * The picked image as a multipart file. Android may leave mimeType or fileName empty (or say
 * "image/jpg"); the server reads the real content anyway, so any image type is fine.
 */
function photoFile(asset) {
  const extension = asset.uri.split('?')[0].split('.').pop()?.toLowerCase();
  const fromExtension = { png: 'image/png', webp: 'image/webp', heic: 'image/heic' }[extension];
  const type = asset.mimeType && asset.mimeType !== 'image/jpg' ? asset.mimeType : null;
  return {
    uri: asset.uri,
    name: asset.fileName || `foto.${extension && extension.length <= 4 ? extension : 'jpg'}`,
    type: type ?? fromExtension ?? 'image/jpeg',
  };
}

/** Clear message for each way the upload can fail. */
function photoErrorMessage(error) {
  if (error.code === 'NETWORK') return 'No se pudo subir la foto: revisa tu conexión a internet.';
  if (error.status === 413) return 'La foto pesa más de 5 MB. Elige una más ligera.';
  return error.fields?.photo ?? error.message ?? 'No se pudo subir la foto. Intenta de nuevo.';
}

/** "Mi perfil" (FR-033/034/035): photo, name, phone, email and home address. No "Rol" field. */
export default function ProfileScreen() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const [form, setForm] = useState({
    fullName: user?.fullName ?? '',
    phone: user?.phone ?? '',
    email: user?.email ?? '',
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(0);

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  async function pickPhoto() {
    let picked;
    try {
      picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
    } catch {
      setMessage('No pudimos abrir tus fotos. Intenta de nuevo.');
      return;
    }
    const asset = picked?.canceled ? null : picked?.assets?.[0];
    if (!asset?.uri) return;
    const body = new FormData();
    body.append('photo', photoFile(asset));
    setUploading(true);
    setMessage(null);
    try {
      await api.put('/me/photo', body);
      setUser(await api.get('/me'));
      setPhotoVersion((version) => version + 1);
    } catch (error) {
      setMessage(photoErrorMessage(error));
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    const found = validateProfile(form);
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      setUser(
        await api.patch('/me', {
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
        }),
      );
      setMessage('Cambios guardados');
    } catch (error) {
      setErrors(error.fields ?? {});
      if (!error.fields) setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <Screen scroll>
        <ScreenHeader title="Mi perfil" back />
        <View className="items-center py-2">
          <View>
            <ProfilePhoto user={user} size={120} version={photoVersion} />
            <Pressable
              onPress={pickPhoto}
              disabled={uploading}
              accessibilityRole="button"
              accessibilityLabel="Cambiar foto de perfil"
              className="absolute bottom-0 right-0 h-12 w-12 items-center justify-center rounded-full bg-primary active:opacity-80"
            >
              {uploading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Icon name="photo-camera" className="text-on-primary" />
              )}
            </Pressable>
          </View>
        </View>

        <Card className="gap-4">
          <TextField
            label="Nombre completo"
            icon="person-outline"
            value={form.fullName}
            onChangeText={update('fullName')}
            error={errors.fullName}
            autoComplete="name"
          />
          <TextField
            label="Teléfono"
            icon="phone"
            value={form.phone}
            onChangeText={update('phone')}
            error={errors.phone}
            keyboardType="phone-pad"
            autoComplete="tel"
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
          />
          {message ? (
            <Text accessibilityLiveRegion="polite" className="font-sans text-body text-primary">
              {message}
            </Text>
          ) : null}
          <AppButton label="Guardar cambios" icon="save" loading={saving} onPress={save} />
        </Card>

        <Card className="gap-3">
          <Text accessibilityRole="header" className="font-sans-bold text-heading text-on-surface">
            Domicilio
          </Text>
          <AddressEditor
            address={user?.address}
            onSaved={(address) => setUser({ ...user, address })}
          />
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

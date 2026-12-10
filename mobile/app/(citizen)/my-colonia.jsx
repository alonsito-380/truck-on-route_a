import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { ColoniaPicker } from '../../components/ColoniaPicker';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { useMyLocation } from '../../hooks/useMyLocation';
import { useSessionStore } from '../../hooks/useSessionStore';
import { api } from '../../services/api';

/**
 * Mi colonia: suggests the colonia where the citizen is (location) to save it with one tap,
 * or lets them pick one from the list. Only the colonia is saved (PUT /me/colonia), never the
 * phone's position and without writing an address.
 */
export default function MyColoniaScreen() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const located = useMyLocation((state) => state.colonia);
  const match = useMyLocation((state) => state.match);
  const locating = useMyLocation((state) => state.locating);
  const permission = useMyLocation((state) => state.permission);
  const init = useMyLocation((state) => state.init);
  const request = useMyLocation((state) => state.request);
  const [saving, setSaving] = useState(null);
  const [message, setMessage] = useState(null);
  const current = user?.address?.colonia ?? null;

  useEffect(() => {
    init();
  }, [init]);

  async function save(colonia) {
    setSaving(colonia.id);
    setMessage(null);
    try {
      const { address } = await api.put('/me/colonia', { coloniaId: colonia.id });
      setUser({ ...user, address });
      setMessage({ ok: true, text: `Guardamos ${colonia.name} como tu colonia.` });
    } catch (error) {
      setMessage({ ok: false, text: error.message });
    } finally {
      setSaving(null);
    }
  }

  const suggest = located && located.id !== current?.id;
  return (
    <Screen scroll>
      <ScreenHeader back icon="place" title="Mi colonia" subtitle="Dónde pasa tu camión" />
      <Card className="flex-row items-center gap-3">
        <Icon name="home" size={28} className="text-primary" />
        <View className="flex-1">
          <Text className="font-sans text-caption text-on-surface-variant">
            Tu colonia guardada
          </Text>
          <Text className="font-sans-bold text-heading text-on-surface">
            {current?.name ?? 'Aún no eliges una'}
          </Text>
        </View>
      </Card>

      {locating ? (
        <ActivityIndicator accessibilityLabel="Buscando dónde estás" className="text-primary" />
      ) : suggest ? (
        <Card className="gap-3 bg-primary-container">
          <View className="flex-row items-center gap-3">
            <Icon name="my-location" size={28} className="text-primary" />
            <Text className="flex-1 font-sans-bold text-body text-on-primary-container">
              {match === 'nearest' ? `Estás cerca de ${located.name}` : `Estás en ${located.name}`}
            </Text>
          </View>
          <AppButton
            label="Guardar como mi colonia"
            icon="check"
            loading={saving === located.id}
            onPress={() => save(located)}
          />
        </Card>
      ) : permission === 'undetermined' ? (
        <AppButton
          label="Usar mi ubicación"
          icon="my-location"
          variant="secondary"
          onPress={request}
          accessibilityHint="Detecta tu colonia; tu ubicación no se guarda"
        />
      ) : null}

      {message ? (
        <Text
          accessibilityRole="alert"
          className={`rounded-control p-3 font-sans text-body ${
            message.ok
              ? 'bg-primary-container text-on-primary-container'
              : 'bg-danger-container text-danger'
          }`}
        >
          {message.text}
        </Text>
      ) : null}

      <ColoniaPicker title="O elígela de la lista" onSelect={save} />
      <Text className="px-1 font-sans text-caption text-on-surface-variant">
        Tu ubicación solo se usa en tu teléfono para sugerirte la colonia; no la guardamos.
      </Text>
    </Screen>
  );
}

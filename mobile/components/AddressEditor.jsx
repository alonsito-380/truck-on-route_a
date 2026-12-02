import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../services/api';
import { getPublicConfig } from '../services/config';
import { MapWebView } from './MapWebView';
import { AppButton } from './ui/AppButton';
import { Icon } from './ui/Icon';
import { TextField } from './ui/TextField';

// Around 300 m on each side of the pin.
const AROUND = 0.003;

function formatPlace(place) {
  if (!place) return '';
  const street = [place.street, place.streetNumber].filter(Boolean).join(' ');
  return [street, place.district, place.city].filter(Boolean).join(', ');
}

/**
 * Home address (FR-034): detect it from the location, fix the text and drag the pin on the map.
 * Saving sends PUT /me/address; the server finds the colonia from the point.
 */
export function AddressEditor({ address, onSaved }) {
  const config = useQuery({ queryKey: ['config', 'public'], queryFn: getPublicConfig });
  const initial = address?.location?.coordinates;
  const [text, setText] = useState(address?.addressText ?? '');
  const [point, setPoint] = useState(initial ? { lng: initial[0], lat: initial[1] } : null);
  // Bounds are only set when the point comes from outside the map, so dragging does not re-fit.
  const [focus, setFocus] = useState(point);
  const [colonia, setColonia] = useState(address?.colonia ?? null);
  const [detecting, setDetecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const bounds = useMemo(
    () =>
      focus
        ? [
            [focus.lng - AROUND, focus.lat - AROUND],
            [focus.lng + AROUND, focus.lat + AROUND],
          ]
        : null,
    [focus],
  );

  async function detect() {
    setDetecting(true);
    setError(null);
    setMessage(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Sin permiso de ubicación. Escribe tu dirección y mueve el punto en el mapa.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = { lng: coords.longitude, lat: coords.latitude };
      setPoint(next);
      setFocus(next);
      const [place] = await Location.reverseGeocodeAsync({
        latitude: coords.latitude,
        longitude: coords.longitude,
      }).catch(() => []);
      const found = formatPlace(place);
      if (found) setText(found);
    } catch {
      setError('No pudimos obtener tu ubicación. Intenta de nuevo.');
    } finally {
      setDetecting(false);
    }
  }

  async function save() {
    setMessage(null);
    if (!text.trim()) return setError('Escribe tu dirección');
    if (!point) return setError('Detecta tu dirección o marca el punto en el mapa');
    setError(null);
    setSaving(true);
    try {
      const result = await api.put('/me/address', {
        addressText: text.trim(),
        location: { type: 'Point', coordinates: [point.lng, point.lat] },
      });
      const saved = result?.address ?? {
        addressText: text.trim(),
        location: { type: 'Point', coordinates: [point.lng, point.lat] },
        colonia: null,
      };
      setColonia(saved.colonia ?? null);
      setMessage(
        saved.colonia
          ? `Domicilio guardado en la colonia ${saved.colonia.name}`
          : 'Domicilio guardado. No está dentro de ninguna colonia registrada.',
      );
      onSaved?.(saved);
    } catch (saveError) {
      setError(saveError.fields?.addressText ?? saveError.message);
    } finally {
      setSaving(false);
    }
    return undefined;
  }

  return (
    <View className="gap-3">
      <AppButton
        label="Detectar mi dirección"
        icon="my-location"
        variant="secondary"
        loading={detecting}
        onPress={detect}
      />
      <TextField
        label="Dirección"
        icon="home"
        value={text}
        onChangeText={setText}
        placeholder="Calle, número y colonia"
        autoComplete="street-address"
      />
      <View className="h-56 overflow-hidden rounded-card">
        <MapWebView
          config={config.data}
          home={point}
          pinDrag
          bounds={bounds}
          onPinMoved={setPoint}
          onTap={point ? undefined : (tapped) => setPoint(tapped)}
          accessibilityLabel="Mapa con el punto de tu domicilio. Arrastra el punto para corregirlo."
        />
      </View>
      <Text className="font-sans text-caption text-on-surface-variant">
        {point ? 'Arrastra el punto si no está en tu casa.' : 'Toca el mapa para marcar tu casa.'}
      </Text>
      <View className="flex-row items-center gap-2">
        <Icon name="place" size={20} className="text-primary" />
        <Text className="flex-1 font-sans text-body text-on-surface">
          {colonia ? `Colonia: ${colonia.name}` : 'Colonia: sin detectar'}
        </Text>
      </View>
      {error ? (
        <Text accessibilityRole="alert" className="font-sans text-body text-danger">
          {error}
        </Text>
      ) : null}
      {message ? (
        <Text accessibilityLiveRegion="polite" className="font-sans text-body text-primary">
          {message}
        </Text>
      ) : null}
      <AppButton label="Guardar domicilio" icon="save" loading={saving} onPress={save} />
    </View>
  );
}

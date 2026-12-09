import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { api } from '../../services/api';
import { formatTime } from '../../services/etaFormat';
import { AppButton } from '../ui/AppButton';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { ReportProblemModal } from './ReportProblemModal';

/**
 * "Iniciar ruta" / "Terminar ruta" and "Reportar un problema" of the Hoy screen. `run` is
 * today's { startedAt, finishedAt } or null; `onChanged` reloads the driver's data.
 */
export function RouteRunCard({ run, serviceToday, offline, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const started = Boolean(run?.startedAt);
  const finished = Boolean(run?.finishedAt);

  async function act(path) {
    setBusy(true);
    try {
      await api.post(`/driver/me/route/${path}`);
      await onChanged?.();
    } catch (error) {
      Alert.alert('No se pudo guardar', error.message);
    } finally {
      setBusy(false);
    }
  }

  function confirmFinish() {
    Alert.alert('Terminar ruta', '¿Ya terminaste el recorrido de hoy?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Terminar ruta', onPress: () => act('finish') },
    ]);
  }

  let state;
  if (finished) {
    state = `Ruta terminada a las ${formatTime(run.finishedAt)}`;
  } else if (started) {
    state = `En ruta desde las ${formatTime(run.startedAt)}`;
  } else {
    state = serviceToday ? 'Aún no inicias la ruta de hoy' : 'Hoy no hay recolección en tu ruta';
  }

  return (
    <Card className="gap-3">
      <View accessible accessibilityLiveRegion="polite" className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-container">
          <Icon
            name={finished ? 'flag' : started ? 'route' : 'schedule'}
            size={28}
            className="text-primary"
          />
        </View>
        <Text className="flex-1 font-sans-bold text-body text-on-surface">{state}</Text>
      </View>
      {serviceToday && !started ? (
        <AppButton
          label="Iniciar ruta"
          icon="play-arrow"
          onPress={() => act('start')}
          loading={busy}
          disabled={offline}
        />
      ) : null}
      {started && !finished ? (
        <AppButton
          label="Terminar ruta"
          icon="flag"
          variant="outline"
          onPress={confirmFinish}
          loading={busy}
          disabled={offline}
        />
      ) : null}
      <AppButton
        label="Reportar un problema"
        icon="report-problem"
        variant="secondary"
        onPress={() => {
          setSent(false);
          setReportOpen(true);
        }}
      />
      {sent ? (
        <View accessibilityRole="alert" className="flex-row items-center gap-2">
          <Icon name="check-circle" className="text-primary" />
          <Text className="flex-1 font-sans text-body text-on-surface">
            Reporte enviado al administrador.
          </Text>
        </View>
      ) : null}
      {offline ? (
        <Text className="font-sans text-caption text-on-surface-variant">
          Sin conexión: para iniciar o terminar la ruta necesitas internet.
        </Text>
      ) : null}
      <ReportProblemModal
        visible={reportOpen}
        offline={offline}
        onClose={() => setReportOpen(false)}
        onSent={() => setSent(true)}
      />
    </Card>
  );
}

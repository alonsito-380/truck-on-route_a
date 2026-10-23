import { EmptyState } from '../../../components/ui/EmptyState';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';

// Temporary tab so the bar is complete during phases 1-4. US7 (T131) replaces it.
export default function CalendarScreen() {
  return (
    <Screen scroll>
      <ScreenHeader title="Calendario" subtitle="Días y horario de recolección" />
      <EmptyState
        icon="calendar-month"
        title="Muy pronto"
        message="Aquí verás qué días y a qué hora pasa el camión por tu colonia."
      />
    </Screen>
  );
}

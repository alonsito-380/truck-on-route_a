import { EmptyState } from '../../../components/ui/EmptyState';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';

// Temporary tab so the bar is complete during phases 1-4. US8 (T142) replaces it.
export default function HelpScreen() {
  return (
    <Screen scroll>
      <ScreenHeader title="Ayuda" subtitle="Preguntas frecuentes y contacto" />
      <EmptyState
        icon="help-outline"
        title="Muy pronto"
        message="Aquí encontrarás respuestas y cómo comunicarte con el servicio de limpia."
      />
    </Screen>
  );
}

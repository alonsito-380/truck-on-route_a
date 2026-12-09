import Constants from 'expo-constants';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BrandLogo } from '../../components/brand/Brand';
import { PrivacyNoticeModal } from '../../components/PrivacyNoticeModal';
import { Card } from '../../components/ui/Card';
import { ListRow } from '../../components/ui/ListRow';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { useBranding } from '../../hooks/useBranding';

/** Acerca de Truck On Route: city and slogan from the configuration, never fixed in the app. */
export default function AboutScreen() {
  const { cityName, appTagline } = useBranding();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const version = Constants.expoConfig?.version ?? '';
  return (
    <Screen scroll>
      <ScreenHeader back title="Acerca de" />
      <Card className="items-center gap-2">
        <BrandLogo width={170} />
        {appTagline?.trim() ? (
          <Text className="text-center font-sans-bold text-body italic text-primary">
            {appTagline.trim()}
          </Text>
        ) : null}
        <Text className="text-center font-sans text-body text-on-surface-variant">
          {`Consulta en tiempo real el camión de recolección de basura de ${cityName}.`}
        </Text>
        {version ? (
          <Text className="font-sans text-caption text-on-surface-variant">{`Versión ${version}`}</Text>
        ) : null}
      </Card>
      <View>
        <Card className="gap-0 px-4 py-1">
          <ListRow
            icon="privacy-tip"
            title="Aviso de privacidad"
            onPress={() => setPrivacyOpen(true)}
          />
        </Card>
      </View>
      <PrivacyNoticeModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </Screen>
  );
}

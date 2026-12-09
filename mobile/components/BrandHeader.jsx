import { Text, View } from 'react-native';
import { useBranding } from '../hooks/useBranding';
import { BrandLogo } from './brand/Brand';

/** Logo + slogan (from /config/public), used on "Olvidé mi contraseña" and the admin notice. */
export function BrandHeader({ subtitle }) {
  const { appTagline } = useBranding();
  const text = subtitle === undefined ? appTagline?.trim() : subtitle;
  return (
    <View className="items-center gap-1 pb-2 pt-4">
      <BrandLogo width={150} />
      {text ? (
        <Text className="text-center font-sans-bold text-body italic text-primary">{text}</Text>
      ) : null}
    </View>
  );
}

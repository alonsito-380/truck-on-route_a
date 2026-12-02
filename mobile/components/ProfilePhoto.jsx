import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { API_URL } from '../services/api';
import { getAccessToken } from '../services/authStorage';

function initials(fullName) {
  return String(fullName ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

/**
 * Round profile photo. GET /me/photo needs the session, so the token goes in the request
 * headers; `version` changes after an upload to skip the cached image. Without a photo, the
 * initials.
 */
export function ProfilePhoto({ user, size = 96, version = 0 }) {
  const [token, setToken] = useState(null);
  const [failedUri, setFailedUri] = useState(null);

  useEffect(() => {
    let active = true;
    getAccessToken()
      .then((value) => active && setToken(value))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.photoUrl, version]);

  const style = { width: size, height: size, borderRadius: size / 2 };
  const uri = user?.photoUrl ? `${API_URL}${user.photoUrl}?v=${version}` : null;
  if (uri && token && failedUri !== uri) {
    return (
      <Image
        source={{
          uri,
          headers: { Authorization: `Bearer ${token}` },
        }}
        style={style}
        onError={() => setFailedUri(uri)}
        accessibilityIgnoresInvertColors
        accessibilityLabel={`Foto de ${user.fullName}`}
      />
    );
  }
  return (
    <View
      style={style}
      className="items-center justify-center bg-primary-container"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text className="font-sans-bold text-title text-on-primary-container">
        {initials(user?.fullName)}
      </Text>
    </View>
  );
}

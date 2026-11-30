import { Share } from 'react-native';
import { api } from './api';

/**
 * "Descargar mis datos" (derecho de acceso): asks GET /me/export and opens the system share
 * sheet with the JSON, so the user can save it to Files/Drive or send it. Works in Expo Go
 * without file permissions.
 */
export async function shareMyData() {
  const data = await api.get('/me/export');
  return Share.share({
    title: 'Mis datos de Truck On Route',
    message: JSON.stringify(data, null, 2),
  });
}

import { FileSystemUploadType, uploadAsync } from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { API_URL, ApiError, refreshTokens } from './api';
import { getAccessToken } from './authStorage';

// Profile photo upload. fetch + FormData with a { uri, name, type } file failed on Android with
// a network error before reaching the server, so the photo is first made small (≤ 1080 px,
// JPEG 0.7) and then sent by expo-file-system's native multipart upload, which reads the file
// itself. No Content-Type header is set by hand (the native upload adds the boundary).

const MAX_SIDE_PX = 1080;
const PHOTO_URL = `${API_URL}/api/v1/me/photo`;

/** Resized JPEG copy of the picked image: { uri, width, height }. */
export async function compressPhoto(asset) {
  const context = ImageManipulator.manipulate(asset.uri);
  const landscape = (asset.width ?? 0) >= (asset.height ?? 0);
  if (Math.max(asset.width ?? 0, asset.height ?? 0) > MAX_SIDE_PX) {
    context.resize(landscape ? { width: MAX_SIDE_PX } : { height: MAX_SIDE_PX });
  }
  const image = await context.renderAsync();
  return image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
}

function errorFrom(status, body) {
  try {
    const { error } = JSON.parse(body);
    return new ApiError(status, error.code, error.message, error.fields);
  } catch {
    return new ApiError(status, 'INTERNAL', `El servidor respondió ${status}. Intenta de nuevo.`);
  }
}

async function send(uri) {
  const token = await getAccessToken();
  return uploadAsync(PHOTO_URL, uri, {
    httpMethod: 'PUT',
    uploadType: FileSystemUploadType.MULTIPART,
    fieldName: 'photo',
    mimeType: 'image/jpeg',
    headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}

/**
 * Compresses and uploads the photo. Throws ApiError: code 'PHOTO_PREPARE' when the image could
 * not be read on the phone, 'NETWORK' (with the real reason) when the upload did not reach the
 * server, or the server's own error.
 */
export async function uploadProfilePhoto(asset) {
  let photo;
  try {
    photo = await compressPhoto(asset);
  } catch (error) {
    throw new ApiError(
      0,
      'PHOTO_PREPARE',
      `No pudimos preparar la foto en tu teléfono (${error?.message ?? 'error desconocido'}). Elige otra.`,
    );
  }
  let result;
  try {
    result = await send(photo.uri);
    if (result.status === 401 && (await refreshTokens())) result = await send(photo.uri);
  } catch (error) {
    throw new ApiError(
      0,
      'NETWORK',
      `La foto no llegó al servidor: ${error?.message ?? 'sin respuesta'}.`,
    );
  }
  if (result.status < 200 || result.status >= 300) throw errorFrom(result.status, result.body);
  return JSON.parse(result.body || '{}');
}

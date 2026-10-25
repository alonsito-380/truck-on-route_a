import { PRIVACY_NOTICE_VERSION } from '../../config/constants.js';
import * as settingsModel from '../../models/settingsModel.js';

// Default text until the admin saves the reviewed one (app_settings privacy_notice_*, Phase 12).
// It still needs the legal review described in deployment.md §8.
const DEFAULT_TEXT = `Aviso de privacidad simplificado

¿Quién es responsable de tus datos?
El municipio, a través del servicio de recolección de basura, es responsable del uso de los datos personales que proporcionas en Truck On Route.

¿Qué datos usamos?
Nombre, teléfono, correo electrónico, contraseña (guardada cifrada), domicilio, colonia, foto de perfil opcional y tus preferencias de avisos.

¿Para qué los usamos?
Para crear y proteger tu cuenta, mostrarte cuándo llega el camión a tu colonia, enviarte avisos de llegada si los activas y ayudarte a recuperar tu contraseña.

Tu ubicación
Solo usamos tu ubicación en el momento en que pides detectar tu colonia o tu domicilio. No la guardamos ni seguimos tus movimientos.

¿Con quién los compartimos?
Con los proveedores que nos ayudan a operar el servicio (alojamiento del servidor, almacenamiento de fotos, envío de correos y de notificaciones), solo para ese fin. No vendemos tus datos.

¿Cuánto tiempo los conservamos?
Mientras tengas tu cuenta. Si la eliminas, borramos tus datos personales y tu foto; las copias de respaldo se eliminan al vencer su plazo de conservación.

Tus derechos (ARCO)
Puedes acceder, corregir o eliminar tus datos desde Mi cuenta, o pedirlo con los datos de contacto de la sección Ayuda.`;

/** Current notice: { version, text }. */
export async function getPrivacyNotice() {
  const [version, text] = await Promise.all([
    settingsModel.get('privacy_notice_version'),
    settingsModel.get('privacy_notice_text'),
  ]);
  return { version: version ?? PRIVACY_NOTICE_VERSION, text: text ?? DEFAULT_TEXT };
}

// Writes docs/aviso-de-privacidad.md from the same texts the app and the panel show
// (src/services/settings/privacyNoticeText.js). Run after changing the notice:
//   node scripts/build-privacy-doc.js
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { POSITION_RETENTION_DAYS, PRIVACY_NOTICE_VERSION } from '../src/config/constants.js';
import {
  integralNotice,
  responsibleFrom,
  simplifiedNotice,
} from '../src/services/settings/privacyNoticeText.js';

const UPDATED_AT = '9 de diciembre de 2026';
const options = {
  responsible: responsibleFrom({}),
  version: PRIVACY_NOTICE_VERSION,
  retentionDays: POSITION_RETENTION_DAYS,
  updatedAt: UPDATED_AT,
};
const fence = '```';

const markdown = `# Aviso de privacidad de Truck On Route

Texto vigente (versión ${PRIVACY_NOTICE_VERSION}) tal como lo muestran la app (registro, Mi cuenta →
Privacidad y Ajustes del chofer) y la página pública \`/privacidad\` del panel. Lo genera
\`backend/scripts/build-privacy-doc.js\` a partir de
\`backend/src/services/settings/privacyNoticeText.js\`. Si cambias el texto: cambia ese archivo,
sube \`PRIVACY_NOTICE_VERSION\` en \`backend/src/config/constants.js\` (la app pedirá aceptarlo de
nuevo a todos) y vuelve a generar este documento.

## Datos del responsable

Los campos «pendiente de configurar» salen de variables de entorno del backend. Llénalas antes de
publicar (en Railway: pestaña Variables del servicio backend):

| Variable | Qué poner |
| --- | --- |
| \`PRIVACY_RESPONSIBLE_NAME\` | Nombre o razón social del responsable (p. ej. el Ayuntamiento o la empresa que opera el servicio) |
| \`PRIVACY_RESPONSIBLE_ADDRESS\` | Domicilio completo del responsable |
| \`PRIVACY_CONTACT_EMAIL\` | Correo para solicitudes ARCO y dudas de privacidad |

## Marco legal

- **Ley Federal de Protección de Datos Personales en Posesión de los Particulares** (DOF
  20-03-2025), si el sistema lo opera un particular (empresa o persona).
- Si lo opera directamente el **Ayuntamiento de Huauchinango**, aplica la **Ley General de
  Protección de Datos Personales en Posesión de Sujetos Obligados** y la ley de Puebla en la
  materia; el aviso debe ajustarse (fundamento legal de cada finalidad y la unidad de
  transparencia ante la que se ejercen los derechos ARCO).
- Recomendación: que un abogado o la unidad de transparencia revise este texto antes de publicar.

## Conservación de datos

| Dato | Cuánto tiempo |
| --- | --- |
| Posiciones del GPS de los camiones (la app del chofer no recaba la ubicación de su celular) | ${POSITION_RETENTION_DAYS} días; se borran automáticamente (\`POSITION_RETENTION_DAYS\`) |
| Datos de la cuenta | Mientras exista; al eliminarla se borran los datos personales y la foto |
| Ubicación del celular del ciudadano | No se guarda; solo se usa en el momento de detectar la colonia |

## Derechos desde la app

- **Acceso** — Mi cuenta → Privacidad → Descargar mis datos.
- **Rectificación** — Mi cuenta → Mi perfil.
- **Cancelación y revocación** — Mi cuenta → Privacidad → Eliminar mi cuenta.
- **Choferes** — Ajustes → Aviso de privacidad / Descargar mis datos; la baja la hace el administrador.
- **Aceptación** — al registrarse (casilla obligatoria que guarda fecha y versión) y cada vez que
  cambia la versión del aviso.

---

## Aviso de privacidad simplificado

${fence}text
${simplifiedNotice(options)}
${fence}

## Aviso de privacidad integral

${fence}text
${integralNotice(options)}
${fence}
`;

const output = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../docs/aviso-de-privacidad.md',
);
writeFileSync(output, markdown);
console.log(`Escrito ${output}`);

# Aviso de privacidad de Truck On Route

Texto vigente (versión 2026-12) tal como lo muestran la app (registro, Mi cuenta →
Privacidad y Ajustes del chofer) y la página pública `/privacidad` del panel. Lo genera
`backend/scripts/build-privacy-doc.js` a partir de
`backend/src/services/settings/privacyNoticeText.js`. Si cambias el texto: cambia ese archivo,
sube `PRIVACY_NOTICE_VERSION` en `backend/src/config/constants.js` (la app pedirá aceptarlo de
nuevo a todos) y vuelve a generar este documento.

## Datos del responsable

Los campos «pendiente de configurar» salen de variables de entorno del backend. Llénalas antes de
publicar (en Railway: pestaña Variables del servicio backend):

| Variable | Qué poner |
| --- | --- |
| `PRIVACY_RESPONSIBLE_NAME` | Nombre o razón social del responsable (p. ej. el Ayuntamiento o la empresa que opera el servicio) |
| `PRIVACY_RESPONSIBLE_ADDRESS` | Domicilio completo del responsable |
| `PRIVACY_CONTACT_EMAIL` | Correo para solicitudes ARCO y dudas de privacidad |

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
| Posiciones del GPS de los camiones (la app del chofer no recaba la ubicación de su celular) | 30 días; se borran automáticamente (`POSITION_RETENTION_DAYS`) |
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

```text
AVISO DE PRIVACIDAD SIMPLIFICADO — Truck On Route (versión 2026-12)

[Nombre del responsable: pendiente de configurar], con domicilio en [Domicilio del responsable: pendiente de configurar], es responsable del tratamiento de los datos personales que proporcionas en Truck On Route, el servicio para consultar el camión de recolección de basura en Huauchinango.

Datos que tratamos
• Ciudadanos: nombre, correo electrónico, teléfono, domicilio y colonia, foto de perfil opcional y preferencias de avisos.
• Choferes: nombre, correo, teléfono, los reportes de problemas que envían y la ubicación del GPS instalado en el camión durante su turno. No recabamos la ubicación del celular del chofer.
No tratamos datos personales sensibles.

Finalidades necesarias
Crear y proteger tu cuenta; mostrarte en el mapa el camión que pasa por tu colonia y su hora estimada de llegada; enviarte avisos de llegada si los activas; operar y supervisar las rutas; atender tus solicitudes y recuperar tu contraseña.

Finalidades que requieren tu consentimiento
Ninguna. Si en el futuro hubiera alguna (por ejemplo, encuestas de satisfacción), te pediremos tu consentimiento por separado y podrás negarlo sin perder el servicio.

Mapas
Los mapas los muestra Google Maps (Google LLC) o, si no está disponible, OpenFreeMap. Al ver el mapa, tu dispositivo se conecta con ese proveedor, que recibe datos técnicos (dirección IP y la zona del mapa que consultas). No le compartimos tu nombre, correo, teléfono ni domicilio.

Conservación
Las posiciones GPS de los camiones se borran a los 30 días. Tus datos de cuenta se conservan mientras tengas la cuenta.

Tus derechos
Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición (ARCO) y revocar tu consentimiento desde la app (Mi cuenta: editar perfil, Descargar mis datos, Eliminar mi cuenta) o escribiendo a [Correo de contacto: pendiente de configurar].

Consulta el aviso de privacidad integral en la app (Mi cuenta → Aviso de privacidad) o en la página /privacidad del panel.
```

## Aviso de privacidad integral

```text
AVISO DE PRIVACIDAD INTEGRAL — Truck On Route
Versión 2026-12 · Última actualización: 9 de diciembre de 2026

1. Identidad y domicilio del responsable
[Nombre del responsable: pendiente de configurar], con domicilio en [Domicilio del responsable: pendiente de configurar] (en adelante, "el Responsable"), es responsable del tratamiento de tus datos personales en la aplicación móvil y el panel web de Truck On Route, el servicio de consulta de la recolección de basura en Huauchinango. Contacto para temas de privacidad: [Correo de contacto: pendiente de configurar].

2. Datos personales que tratamos
a) Personas usuarias (ciudadanía): nombre completo, correo electrónico, teléfono, contraseña (guardada solo como huella cifrada con bcrypt; nadie puede leerla), domicilio y su ubicación en el mapa, colonia, foto de perfil (opcional), preferencias de avisos y de tema, dispositivos con sesión abierta y la fecha y versión del aviso de privacidad que aceptaste.
b) Choferes: nombre completo, correo electrónico, teléfono, contraseña (cifrada), turnos y rutas asignadas, la hora en que inician y terminan su ruta, los reportes de problemas que envían (tipo y comentario) y la ubicación del GPS instalado en el camión que conducen durante su turno. La ubicación del celular del chofer no se recaba: la app del chofer no pide permiso de ubicación.
c) Personas administradoras: nombre, correo, teléfono y el registro de las acciones que realizan en el panel (bitácora de auditoría).
d) Ubicación del celular de la ciudadanía: solo se usa en el momento en que pides detectar tu colonia o tu domicilio; no se guarda ni se sigue tu movimiento.
No tratamos datos personales sensibles.

3. Finalidades del tratamiento
Finalidades necesarias para el servicio (no requieren tu consentimiento adicional porque son indispensables para la relación que tienes con el Responsable):
• Crear, autenticar y proteger tu cuenta y tus sesiones.
• Mostrar en el mapa el camión asignado a tu colonia, su ruta y su hora estimada de llegada.
• Enviarte avisos de llegada y recordatorios, si los activas.
• Planear, operar y supervisar las rutas, los camiones y los turnos de los choferes.
• Atender solicitudes, dudas y el ejercicio de tus derechos; recuperar tu contraseña.
• Cumplir obligaciones legales y mantener la seguridad del sistema (bitácoras y prevención de abusos).
Finalidades que requieren tu consentimiento: actualmente ninguna. Si se agregara alguna (por ejemplo, encuestas o estadísticas que te identifiquen), se te pedirá por separado y podrás negarte sin que eso afecte el servicio.

4. Remisiones y transferencias
Para operar el servicio usamos proveedores que tratan datos por cuenta del Responsable (encargados), sin poder usarlos para fines propios: alojamiento del servidor y de la base de datos (Railway), envío de correos y de notificaciones (Expo) y almacenamiento de fotos.
Mapas: los mapas los proporciona Google Maps (Google LLC, Estados Unidos) o, si no está disponible, OpenFreeMap/OpenStreetMap. Para dibujar el mapa, tu dispositivo se conecta directamente con ese proveedor, que recibe datos técnicos como tu dirección IP, el tipo de dispositivo y la zona del mapa que consultas, y los trata conforme a su propio aviso de privacidad (https://policies.google.com/privacy). Las ubicaciones de los camiones y de tu domicilio se dibujan sobre el mapa dentro de tu dispositivo; no compartimos con Google tu nombre, correo, teléfono ni domicilio.
No vendemos tus datos ni los transferimos a terceros para fines distintos a los de este aviso. Solo se comunicarían a autoridades cuando una ley o una orden de autoridad competente lo exija, supuesto en el que no se requiere tu consentimiento.

5. Medios para ejercer tus derechos ARCO
Tienes derecho a Acceder a tus datos, Rectificarlos, Cancelarlos y Oponerte a su tratamiento.
• En la app: Mi cuenta → Perfil (rectificar), Mi cuenta → Descargar mis datos (acceso), Mi cuenta → Eliminar mi cuenta (cancelación).
• Por correo a [Correo de contacto: pendiente de configurar], indicando tu nombre, el correo de tu cuenta, el derecho que quieres ejercer, una descripción clara de los datos y, en su caso, documentos que acrediten tu identidad o la de tu representante.
Responderemos en un plazo máximo de 20 días hábiles y, si procede, haremos efectiva la solicitud dentro de los 15 días hábiles siguientes, en los términos de la ley.

6. Revocación del consentimiento
Puedes revocar en cualquier momento el consentimiento que nos diste eliminando tu cuenta en la app o escribiendo a [Correo de contacto: pendiente de configurar]. Ten en cuenta que, sin los datos necesarios, no podremos seguir prestándote el servicio.

7. Limitación del uso o divulgación
Puedes desactivar los avisos de llegada y los recordatorios en Mi cuenta en cualquier momento, cerrar sesiones de otros dispositivos y quitar tu foto de perfil. También puedes pedir por correo que limitemos el uso de tus datos.

8. Conservación
• Posiciones GPS de los camiones (solo del GPS del camión): se borran automáticamente a los 30 días.
• Datos de tu cuenta: mientras la tengas. Al eliminarla borramos tus datos personales y tu foto; en los registros técnicos queda solo un número interno sin datos que te identifiquen. Las copias de seguridad se eliminan al vencer su plazo.

9. Tecnologías de rastreo
El panel web usa solo cookies técnicas indispensables (httpOnly) para mantener tu sesión; no usamos cookies de publicidad ni de analítica. La app guarda tu sesión de forma cifrada en el dispositivo. El proveedor de mapas puede usar sus propias tecnologías al mostrar el mapa.

10. Cambios al aviso de privacidad
Cualquier cambio se publicará en la app y en la página /privacidad del panel con su nueva versión y fecha. Cuando el cambio sea relevante, la app te pedirá que leas y aceptes la nueva versión.

11. Autoridad
Si consideras que tu derecho a la protección de datos fue lesionado, puedes acudir a la autoridad garante que señala la Ley Federal de Protección de Datos Personales en Posesión de los Particulares.

Nota: si el sistema lo opera directamente el Ayuntamiento, el tratamiento se rige por la Ley General de Protección de Datos Personales en Posesión de Sujetos Obligados y por la ley estatal aplicable, y este aviso debe ajustarse a ella.
```

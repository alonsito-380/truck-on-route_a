# Revisión de seguridad (OWASP Top 10 2021)

Revisión del backend (Node/Express/MySQL), el panel (React/Vite) y la app (Expo) hecha en el
cierre, el 2026-11-30. Cada punto indica qué se revisó, el resultado y lo que se corrigió.

## Resumen

| # | Categoría OWASP | Estado |
|---|---|---|
| A01 | Control de acceso roto | ✅ Revisado |
| A02 | Fallas criptográficas | ✅ Revisado |
| A03 | Inyección | ✅ Revisado |
| A04 | Diseño inseguro | ✅ Corregido (GPS, login) |
| A05 | Configuración insegura | ✅ Corregido (CORS, cookies, Socket.IO) |
| A06 | Componentes vulnerables | ✅ Sin altas ni críticas |
| A07 | Fallas de identificación y autenticación | ✅ Corregido (límite por cuenta) |
| A08 | Integridad de software y datos | ✅ Revisado |
| A09 | Registro y monitoreo | ✅ Revisado |
| A10 | SSRF | ✅ No aplica |

## A01 — Control de acceso

- Cada grupo de rutas exige sesión y rol: `/admin/*` → `admin`; `/driver/*` → `driver`;
  `/colonias/*` y `/help/*` → `citizen`; `/me/*` → cualquier rol, con foto, domicilio, push y
  eliminación solo para `citizen` (`backend/src/routes`).
- El registro siempre crea ciudadanos: el esquema Zod descarta un `role` enviado por el cliente.
- Socket.IO: el handshake exige JWT válido y sesión abierta (`sockets/index.js`); solo los
  administradores entran a `admin:monitor`; `colonia:subscribe` solo acepta ciudadanos; el chofer
  recibe las posiciones de su propio camión en su sala privada `user:{id}`.
- GPS: cada dispositivo solo puede escribir posiciones de **su** camión. La app del chofer no
  manda ubicación (no existe respaldo con el celular); sus reportes solo se guardan con su
  asignación activa y tienen límite de 10 por minuto.
- **Nuevo**: `GET /me/export` devuelve solo los datos del usuario de la sesión.

## A02 — Criptografía

- Contraseñas con **bcrypt** (12 rondas, `BCRYPT_ROUNDS`).
- JWT de acceso con expiración corta (`JWT_ACCESS_TTL=15m`) y rotación de secreto
  (`JWT_ACCESS_SECRET_PREVIOUS`). Refresh token aleatorio que **rota en cada uso**; solo se guarda
  su SHA-256, y un token ya usado deja de servir.
- Llaves de GPS de 32 bytes aleatorios; se guarda `HMAC-SHA256(llave, GPS_KEY_PEPPER)` y se
  compara en tiempo constante. **Corregido**: ahora también se calcula el HMAC cuando el
  dispositivo no existe, para no revelar por tiempo de respuesta qué identificadores existen.
- Códigos de recuperación de contraseña guardados como SHA-256, de un solo uso, con vencimiento
  (60 min) e intentos limitados (5).
- Cookies del panel `httpOnly` + `secure`; HTTPS en Railway.
- Secretos solo en variables de entorno; `.env` está en `.gitignore`. El backend no arranca si
  `JWT_ACCESS_SECRET` o `GPS_KEY_PEPPER` miden menos de 32 caracteres.

## A03 — Inyección

- Todas las consultas usan **parámetros preparados** (`execute(sql, params)` de mysql2). Se
  revisaron con `grep` las plantillas `${…}` dentro de SQL: solo quedan listas de `?` generadas
  por código (p. ej. `IN (?, ?, …)` del filtro de duplicados), nunca datos del usuario.
- **Validación con Zod** en cada cuerpo, query y parámetro de ruta (`middlewares/validate.js`),
  incluidos los nuevos endpoints (`/gps/osmand`, `/driver/me/positions`, `/me/privacy`,
  `/admin/trucks?q=`). El protocolo OsmAnd se traduce y luego pasa por el mismo esquema de
  posición que el endpoint JSON.
- La app inyecta datos en el WebView del mapa con `JSON.stringify` y escapa `</` para que no se
  pueda cerrar el `<script>` (prueba en `mobile/__tests__/googleMapHtml.test.js`).
- React escapa todo el texto del panel; no se usa `dangerouslySetInnerHTML`.

## A04 — Diseño inseguro (corregido)

- **GPS por OsmAnd**: ese protocolo solo manda `id`; aceptar posiciones solo con el `id`
  permitiría mover un camión ajeno. Se exige también la llave (ruta, `key` o `X-Device-Key`).
- **Límite de frecuencia del GPS**: antes contaba por `X-Device-Id`, que cualquiera puede
  enviar para agotar la cuota de un GPS real. Ahora es por dispositivo + IP (30/min) y por IP
  (300/min).
- **Reloj adelantado**: una hora futura podía impedir que se actualizara la última posición;
  ahora se guarda con la hora del servidor.
- **Duplicados**: el reenvío de posiciones acumuladas no crea filas repetidas.
- **Respaldo del celular**: el chofer no puede sobrescribir al GPS del camión mientras este
  funciona (solo se acepta tras 2 min de silencio del GPS).

## A05 — Configuración

- `helmet()` en todas las respuestas; `x-powered-by` desactivado; `trust proxy` = 1 (Railway o
  Caddy).
- **CORS** solo para `ADMIN_WEB_ORIGIN` y `CORS_ORIGINS` (las IP de la red local solo en
  desarrollo); el mismo filtro en Socket.IO.
- **Cookies entre sitios**: con `COOKIE_SAMESITE=none` (panel y API en dos dominios
  `*.up.railway.app`) el backend rechaza con `403` toda escritura cuyo `Origin` no esté permitido
  (`rejectForeignOrigin`), además de la verificación de CORS.
- **Tamaños máximos**: JSON 100 KB, formularios OsmAnd 10 KB y 30 campos, fotos 5 MB y un
  archivo, lotes de GPS de 50 posiciones, mensajes de Socket.IO 16 KB (**nuevo**).
- Errores: respuestas con código y mensaje en español; nunca la pila ni el SQL (el detalle solo
  va al log del servidor).
- `/config/public` solo expone datos públicos (estilos de mapa, vista, la llave de navegador de
  Google Maps —pública por diseño y restringida por dominio y API, ver
  [google-maps.md](./google-maps.md)— y la versión del aviso).

## A06 — Componentes vulnerables

`npm audit fix` (sin `--force`) en las tres carpetas:

| Carpeta | Antes | Después |
|---|---|---|
| backend | 1 moderada | 0 |
| admin-web | 1 moderada | 0 |
| mobile | 2 altas (zod) + 31 moderadas | 0 altas/críticas, 22 moderadas |

Las 22 moderadas de mobile están en herramientas de desarrollo de Expo (`glob`/`minimatch` de
la CLI) y solo se quitan con `npm audit fix --force`, que cambia la versión de Expo y rompería la
compatibilidad con Expo Go. No forman parte de la app que corre en el celular.

## A07 — Autenticación

- Límites: 10/min por IP en todo `/auth`; **nuevo** 5/min por cuenta en el login (fuerza bruta
  repartida en muchas IP); 5/min en recuperar y restablecer contraseña; 5/min en
  "Descargar mis datos".
- Mensaje único "Correo o contraseña incorrectos" (no revela si el correo existe).
- Cerrar sesión, cambiar contraseña, desactivar o eliminar una cuenta revocan las sesiones y
  desconectan sus sockets al instante.
- Política de contraseñas: 8–72 caracteres con letra y número.

## A08 — Integridad

- Las migraciones guardan un checksum; si un archivo ya aplicado cambia, el arranque falla en
  lugar de aplicar algo distinto.
- Dependencias fijadas con `package-lock.json`; `npm ci` en CI y en la imagen Docker.
- Los scripts de demostración se niegan a correr contra una base con cuentas reales.

## A09 — Registro y monitoreo

- `pino` con `redact` de contraseñas, tokens, llaves de GPS, `Authorization` y cookies.
- No se registran coordenadas de ciudadanos ni datos personales (se revisaron los `logger.*`).
- La bitácora de auditoría del panel registra las acciones de los administradores.
- `/healthz` (base de datos) y `/readyz` (además, tareas internas) para el monitoreo.

## A10 — SSRF

El backend no hace peticiones a URL que proporcione el usuario. Las únicas salidas son a
Expo Push, al SMTP configurado y al almacenamiento S3/R2, todas fijadas por variables de entorno.

## Pruebas que cubren esta revisión

- `backend/tests/integration/gpsOsmandAndPhone.test.js`: OsmAnd con y sin llave, coordenadas
  inválidas, duplicados, respaldo del celular y roles.
- `backend/tests/integration/dataExport.test.js`: exportación sin secretos y aceptación del aviso.
- `backend/tests/integration/adminDashboard.test.js`: indicadores solo para administradores.
- `backend/tests/unit/config/railway.test.js`: orígenes permitidos y rechazo de escrituras de
  otros orígenes.
- `backend/tests/unit/services/osmand.test.js`: traducción del protocolo OsmAnd.

## Pendiente (requiere decisión o servicio externo)

- Pruebas de penetración por un tercero antes de un despliegue masivo.
- Con dominios propios (p. ej. `panel.` y `api.` del mismo dominio), volver a
  `COOKIE_SAMESITE=strict`.
- Restringir la llave de Google Maps por dominio en cuanto existan los dominios de Railway.

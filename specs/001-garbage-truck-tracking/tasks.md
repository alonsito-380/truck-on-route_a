---

description: "Lista de tareas para implementar el monitoreo en tiempo real de camiones de recolección"
---

# Tasks: Monitoreo en tiempo real de camiones de recolección

**Input**: Design documents from `/specs/001-garbage-truck-tracking/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Contexto**: proyecto escolar que se presentará al municipio. **Prioridad: que todo funcione en
local**: MySQL 8.4 LTS instalado en la PC (misma versión que producción), app en **Expo Go**, panel en `localhost` y un **simulador de
GPS** que mueve un camión por la ruta. El despliegue a producción es la **última fase y es
opcional**.

**Tests**: se incluyen porque la constitución (§6) los exige: tests unitarios de controladores
con la BD mockeada, tests de integración de los endpoints principales (incluido el de GPS) y
≥ 70% de cobertura en la lógica de negocio.

**Organization**: tareas agrupadas por historia de usuario. Las tres historias P1 se implementan
en orden de dependencia técnica: US3 (GPS + simulador) → US1 (mapa del ciudadano, MVP) → US2
(panel). Los *seeds* de demo permiten probar US3 y US1 antes de tener el panel.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: historia de usuario de spec.md (US1…US9)
- Rutas relativas a la raíz del repositorio: `backend/`, `mobile/`, `admin-web/`

## Convenciones para todas las tareas

- SQL solo en `backend/src/models/`, siempre con `pool.execute(sql, params)` y marcadores `?`.
  Nunca interpolar variables. Geometrías con `ST_GeomFromGeoJSON(?)` (entrada) y
  `ST_AsGeoJSON(col)` (salida), con SRID 4326.
- Código y comentarios en inglés; textos visibles en español; archivos ≤ 300 líneas.
- Estilos solo con Tailwind (`admin-web`) y NativeWind (`mobile`), sin `style={{}}` en línea.
- Toda escritura del administrador registra `audit_logs` en la misma transacción
  (`auditService.record`). También se auditan el registro (`user.register`), el reset de
  contraseña (`password.reset`), el cambio de contraseña (`password.change`) y la eliminación de
  cuenta (`account.delete`), con el ID del propio usuario y sin datos personales.
- Toda ruta protegida de Express usa `authenticate` + `requireRole(...)` con los roles
  permitidos explícitos (constitución §2).
- Rutas de Express en `camelCase` (`/admin/auditLogs`, `/me/pushTokens`), constitución §4.
- Toda pantalla sigue la [Guía de diseño de plan.md](./plan.md#guía-de-diseño-ui): tokens de color
  (nunca hex sueltos en componentes), Atkinson Hyperlegible, táctiles ≥ 48 dp, etiquetas visibles
  en los campos, estados con ícono + texto + color, y tema claro y oscuro. Se usan los componentes de
  `mobile/components/ui/` y `admin-web/src/components/ui/`.
- Contratos: [rest-api.md](./contracts/rest-api.md),
  [socket-events.md](./contracts/socket-events.md), [gps-ingest.md](./contracts/gps-ingest.md).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: inicializar los tres proyectos y el entorno local.

- [X] T001 Crear la estructura raíz: `backend/`, `mobile/`, `admin-web/`, `README.md`, `.gitignore` (node_modules, `.env`, `backend/uploads/`, `.expo/`, `dist/`, `coverage/`), `.editorconfig` y `.prettierrc` (singleQuote, semi, printWidth 100)
- [X] T002 Inicializar `backend/package.json` (`"type": "module"`, `engines.node >= 24`) con dependencias: express@5, mysql2, socket.io, jsonwebtoken, bcrypt, zod, helmet, cors, cookie-parser, express-rate-limit, dotenv, nodemailer, expo-server-sdk, @turf/helpers, @turf/length, @turf/along, @turf/line-slice-along, @turf/nearest-point-on-line, @turf/boolean-point-in-polygon, multer, sharp, pino, date-fns, @date-fns/tz, ulid; dev: vitest, @vitest/coverage-v8, supertest, eslint, prettier. Scripts: `dev` (`node --watch src/server.js`), `start`, `test` (`vitest run`), `lint`, `db:migrate`, `db:seed`, `simulate`, `demo:reset`
- [X] T003 [P] Crear `mobile/` con `npx create-expo-app@latest` usando **el SDK que soporta el Expo Go publicado en las tiendas**, con Expo Router. Instalar con `npx expo install`: nativewind, tailwindcss (la versión que pida NativeWind estable), react-native-webview, expo-location, expo-notifications, expo-secure-store, expo-sqlite, expo-image-picker, @react-native-community/netinfo, react-native-reanimated, react-native-safe-area-context, expo-font, expo-splash-screen, @expo-google-fonts/atkinson-hyperlegible. Con npm: socket.io-client, @tanstack/react-query, zustand, maplibre-gl. Configurar `mobile/tailwind.config.js`, `mobile/global.css`, `mobile/babel.config.js` y `mobile/metro.config.js` según la guía de NativeWind. Verificar que `npx expo start` abre en Expo Go
- [X] T004 [P] Crear `admin-web/` con `npm create vite@latest` (plantilla react). Instalar react-router, tailwindcss@4 y @tailwindcss/vite, @fontsource/atkinson-hyperlegible, react-icons (MIT; solo se importa de `react-icons/md`, los íconos Material de Google con licencia Apache-2.0, los mismos de la app), maplibre-gl, terra-draw, terra-draw-maplibre-gl-adapter, socket.io-client, @tanstack/react-query, zustand; dev: vitest, @vitest/coverage-v8, @testing-library/react, jsdom. En `admin-web/vite.config.js`, proxy de `/api` y `/socket.io` (con `ws: true`) a `http://localhost:3000`, para trabajar con el mismo origen que en producción
- [X] T005 [P] Configurar ESLint (flat config) con la regla `max-lines: ["error", 300]` y Prettier en `backend/eslint.config.js`, `mobile/eslint.config.js` y `admin-web/eslint.config.js`. Ignorar `mobile/assets/map/mapHtml.generated.js`
- [X] T006 [P] Crear `backend/.env.example` con: `NODE_ENV=development`, `PORT=3000`, `APP_TIMEZONE=America/Mexico_City`, `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_NAME=recoleccion`, `DB_USER=app_user`, `DB_PASSWORD=`, `DB_POOL_LIMIT=10`, `JWT_ACCESS_SECRET=`, `JWT_ACCESS_SECRET_PREVIOUS=`, `JWT_ACCESS_TTL=15m`, `GPS_KEY_PEPPER=`, `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, `SMTP_USER=`, `SMTP_PASSWORD=`, `MAIL_FROM="Servicio de Limpia <no-responder@demo.local>"`, `PUSH_DRIVER=socket`, `EXPO_ACCESS_TOKEN=`, `STORAGE_DRIVER=disk`, `UPLOADS_DIR=./uploads`, `MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty`, `MAP_STYLE_DARK_URL=https://tiles.openfreemap.org/styles/dark` (verificar en openfreemap.org que el estilo exista; si no, usar `positron`), `ADMIN_WEB_ORIGIN=http://localhost:5173`, `DEMO_GPS_DEVICE_KEY=`, `DEMO_USER_PASSWORD=`, `LOG_LEVEL=debug`. Crear también `mobile/.env.example` (`EXPO_PUBLIC_API_URL=http://192.168.X.X:3000`) y `admin-web/.env.example` (`VITE_API_URL=/api/v1`)
- [X] T007 [P] Crear `backend/db/create-local-db.sql` (CREATE DATABASE `recoleccion` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci; CREATE DATABASE `recoleccion_test` con el mismo charset/collation; CREATE USER `app_user`@`localhost`; GRANT ALL sobre `recoleccion.*` y sobre `recoleccion_test.*`). Para el MySQL 8.4 local; sin Docker
- [X] T008 [P] Configurar pruebas: `backend/vitest.config.js` (`environment: 'node'`, coverage v8 con umbral de 70% para `src/services/**`, `fileParallelism: false` para las pruebas de integración con MySQL), `mobile/jest.config.js` (preset jest-expo, `coverageThreshold` de 70% en `services/**` y `hooks/**`) y `admin-web/vitest.config.js` (jsdom, coverage v8 con umbral de 70% en `src/services/**` y `src/hooks/**`)
- [X] T008b [P] Preparar la identidad gráfica a partir de `docs/diseno/WhatsApp Image 2026-10-22 at 22.14.13.jpeg` (logo de 1254 px):
  - exportar `mobile/assets/images/icon.png` (1024 × 1024);
  - exportar `mobile/assets/images/adaptive-icon.png` (logo al 66 % centrado sobre transparente, para que Android no recorte el texto) y `splash-icon.png`;
  - exportar `admin-web/public/favicon.png` (64 px; en tamaños pequeños, la marca simplificada);
  - crear `mobile/assets/images/logo-mark.png` y `admin-web/src/assets/logo-mark.svg`: camión blanco en un círculo `#0B6E35`;
  - en `mobile/app.json`, configurar `icon`, `android.adaptiveIcon` (`backgroundColor: "#0B6E35"`) y el plugin `expo-splash-screen` (fondo `#F4F6F4` y `dark.backgroundColor: "#101411"`), con `userInterfaceStyle: "automatic"`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: base de backend, BD, autenticación, sockets, mapa y clientes que necesitan todas las historias.

**⚠️ CRITICAL**: ninguna historia puede empezar hasta terminar esta fase.

### Backend: configuración y BD

- [X] T009 Crear `backend/src/config/env.js`: carga `dotenv` y valida todas las variables de T006 con zod (falla al arrancar si falta una, salvo `DEMO_GPS_DEVICE_KEY` y `DEMO_USER_PASSWORD`, que son opcionales y solo las usa el seed; `JWT_ACCESS_SECRET` y `GPS_KEY_PEPPER` de ≥ 32 caracteres). Crear `backend/src/config/constants.js` con `NO_SIGNAL_THRESHOLD_MS = 5 * 60 * 1000`, `SIGNAL_CHECK_INTERVAL_MS = 30000`, `ETA_NOTIFY_SECONDS = 600`, `POSITION_RETENTION_DAYS = 30`, `DRIVER_REMINDER_EVENING_TIME = '20:00'`, `DRIVER_REMINDER_BEFORE_MINUTES = 60`, `GPS_MAX_BATCH = 50`, `BCRYPT_ROUNDS = 12`, `DEFAULT_AVG_SPEED_KMH = 10`
- [X] T010 [P] Crear `backend/src/config/db.js` con un único `mysql.createPool` (mysql2/promise; `timezone: 'Z'`, `dateStrings: false`, `connectionLimit` = `DB_POOL_LIMIT`) y los helpers `execute(sql, params)` y `withTransaction(fn)` (getConnection → beginTransaction → commit/rollback → release)
- [X] T011 [P] Crear `backend/src/config/logger.js` con pino (en desarrollo, nivel desde `LOG_LEVEL`) y `redact` para `password`, `token`, `refreshToken`, `deviceKey`, `x-device-key` y `authorization`
- [X] T012 Crear `backend/scripts/migrate.js`: crea `schema_migrations` (`version VARCHAR(100) PK`, `applied_at DATETIME(3)`, `checksum CHAR(64)`), aplica en orden los archivos `backend/db/migrations/NNN_*.sql` no aplicados (cada uno en transacción y con `multipleStatements` solo en esta conexión) y falla si cambió el checksum de uno ya aplicado. Acepta `--database` para la BD de pruebas
- [X] T013 [P] Crear `backend/db/migrations/001_users_sessions.sql` con las tablas del data-model:
  - `users`: `role ENUM('citizen','driver','admin')`, `status ENUM('active','disabled','deleted') DEFAULT 'active'`, `full_name VARCHAR(120) NULL`, `phone VARCHAR(20) NULL`, `email VARCHAR(254) NULL UNIQUE`, `password_hash CHAR(60) NULL`, `photo_path VARCHAR(255) NULL`, `notifications_enabled TINYINT(1) DEFAULT 1`, `reminders_enabled TINYINT(1) DEFAULT 1`, `theme ENUM('light','dark','system') DEFAULT 'system'`, `privacy_accepted_at`, `privacy_version VARCHAR(20)`, `created_at`, `updated_at`, `deleted_at`, e `INDEX(role, status)`
  - `sessions`: `id CHAR(26)` PK, `client ENUM('mobile','web')`, `device_label VARCHAR(120)`, `refresh_token_hash CHAR(64) UNIQUE`, `revoked_at` e `INDEX(user_id, revoked_at)`
  - `password_resets`: `code_hash CHAR(64)`, `expires_at`, `attempts TINYINT`, `used_at`
  - `push_tokens`: `expo_push_token VARCHAR(255) UNIQUE`, FK a `sessions` con ON DELETE CASCADE
- [X] T014 [P] Crear `backend/db/migrations/002_geography.sql`:
  - `colonias`: `name VARCHAR(120)` UNIQUE, `zone POLYGON NOT NULL SRID 4326`, `centroid POINT NOT NULL SRID 4326`, `is_active`, columna generada `name_search` (minúsculas y sin acentos, con índice), `SPATIAL INDEX(zone)`
  - `routes`: `name VARCHAR(80)` UNIQUE, `path LINESTRING NOT NULL SRID 4326`, `path_length_m INT`, `is_active`
  - `route_colonias`: PK (route_id, colonia_id), `position SMALLINT` con UNIQUE(route_id, position), `entry_progress_m INT`, `exit_progress_m INT`, `INDEX(colonia_id)`
  - `route_schedules`: `weekday TINYINT` (1=lunes … 7=domingo) con UNIQUE(route_id, weekday), `start_time TIME`, `end_time TIME`, CHECK `end_time > start_time`
  - `addresses`: `user_id` PK, `address_text VARCHAR(255)`, `colonia_id NULL`, `location POINT NOT NULL SRID 4326`, `INDEX(colonia_id)`
- [X] T015 [P] Crear `backend/db/migrations/003_fleet.sql`:
  - `trucks`: `economic_number VARCHAR(20)` UNIQUE, `plates VARCHAR(15)` UNIQUE, `status ENUM('active','maintenance','out_of_service','retired')`, `last_lat`/`last_lng DECIMAL(9,6) NULL`, `last_recorded_at`, `last_received_at`, `last_speed_kmh DECIMAL(5,1)`
  - `gps_devices`: `truck_id` UNIQUE, `device_uid VARCHAR(64)` UNIQUE, `key_hash CHAR(64)`, `is_enabled`, `key_rotated_at`, `last_seen_at`
  - `truck_positions`: `recorded_at`, `received_at`, `lat`/`lng DECIMAL(9,6)`, `speed_kmh DECIMAL(5,1) NULL`, `heading SMALLINT NULL`, `route_id NULL`, `progress_m INT NULL`, `INDEX(truck_id, recorded_at)` e `INDEX(recorded_at)`
  - `route_assignments`: `assigned_at`, `assigned_by`, `unassigned_at NULL`, columnas `active_route_id` y `active_truck_id` `GENERATED ALWAYS AS (IF(unassigned_at IS NULL, route_id, NULL)) STORED` (ídem con truck_id), ambas UNIQUE
  - `driver_shifts`: `driver_id`, `route_schedule_id` UNIQUE, `truck_id`, `INDEX(driver_id)`
- [X] T016 [P] Crear `backend/db/migrations/004_tracking_content.sql`:
  - `colonia_visits`: `service_date DATE`, truck/route/colonia, UNIQUE(service_date, route_id, colonia_id), `entered_at`, `left_at NULL`
  - `notification_logs`: `user_id NULL`, `colonia_id`, `type ENUM('eta_10min','entered_colonia')`, `service_date`, `sent_at`, UNIQUE(user_id, type, service_date)
  - `faqs`: `question VARCHAR(255)`, `answer TEXT`, `position SMALLINT`, `is_published`
  - `contact_info`: fila única con `id = 1`, `phone VARCHAR(20)`, `email VARCHAR(254)`, `office_hours VARCHAR(120) NULL`
  - `app_settings`: clave/valor
  - `audit_logs`: `user_id NULL`, `action VARCHAR(60)`, `entity_type VARCHAR(40)`, `entity_id NULL`, `details JSON NULL`, `INDEX(created_at)`, `INDEX(user_id, created_at)`
- [X] T017 [P] Crear `backend/src/utils/geo.js` (convertir GeoJSON ↔ texto para `ST_GeomFromGeoJSON` / `ST_AsGeoJSON`; validar Polygon/LineString/Point con zod) y `backend/src/utils/time.js` (`serviceDate(now)` y `weekday(now)` en `APP_TIMEZONE` con `@date-fns/tz`; `toLocalHHMM(date)`)
- [X] T018 [P] Crear `backend/src/services/eta/routeGeometry.js` (funciones puras con turf): `lengthMeters(path)`, `pointAt(path, meters)`, `computeColoniaSpan(path, zone)` (muestrea la línea cada 5 m y devuelve `{entryProgressM, exitProgressM}` o `null` si no la interseca) y `projectPoint(path, point, {fromM, toM})` (progreso del punto más cercano dentro de una ventana)
- [X] T019 [P] Escribir `backend/tests/unit/services/routeGeometry.test.js` con un recorrido sintético en L y dos polígonos: span correcto, `null` sin intersección, proyección limitada a la ventana en un recorrido que pasa dos veces por la misma calle

### Backend: app, errores, autenticación y sockets

- [X] T020 Crear `backend/src/middlewares/errorHandler.js` (clase `AppError(status, code, message, fields)`, respuesta `{error:{code,message,fields}}` con mensajes en español, 404 por defecto y log de errores 500 sin datos sensibles) y `backend/src/middlewares/validate.js` (valida `body`/`query`/`params` con zod y responde 400 `VALIDATION_ERROR` con `fields`)
- [X] T021 [P] Crear `backend/src/models/userModel.js` (`findByEmail`, `findById`, `insert`, `updateFields`), `backend/src/models/sessionModel.js` (`create`, `findActiveById`, `findByRefreshHash`, `rotateRefresh`, `revoke`, `revokeAllForUser`, `listForUser`) y `backend/src/models/auditLogModel.js` (`insert(conn, row)`)
- [X] T022 [P] Crear `backend/src/services/auth/tokenService.js` (`signAccess({sub, role, sid})` con `JWT_ACCESS_TTL`; `verifyAccess` que acepta `JWT_ACCESS_SECRET` o `JWT_ACCESS_SECRET_PREVIOUS`; `newRefreshToken()` de 32 bytes base64url; `hashToken` SHA-256) y `backend/src/services/auth/passwordService.js` (bcrypt con `BCRYPT_ROUNDS`; política de mínimo 8 caracteres con al menos una letra y un número)
- [X] T023 [P] Crear `backend/src/services/audit/auditService.js` con `record(conn, {userId, action, entityType, entityId, details})`, que rechaza claves con datos personales (`email`, `phone`, `fullName`, `password`) en `details`
- [X] T024 Crear `backend/src/middlewares/authenticate.js` (lee `Authorization: Bearer` o la cookie `access_token`, verifica el JWT y que la sesión `sid` siga activa con `sessionModel.findActiveById`, y deja `req.user = {id, role, sessionId}`) y `backend/src/middlewares/requireRole.js` (`requireRole(...roles)` → 403 `FORBIDDEN`)
- [X] T025 Crear `backend/src/controllers/authController.js` y `backend/src/routes/authRoutes.js` con `POST /auth/login` (`{email, password, client, deviceLabel}`; las cuentas `disabled`/`deleted` reciben 401; con `client=web` solo entra `admin`; web recibe las cookies `httpOnly`, `secure: true` (siempre; los navegadores la aceptan en `http://localhost`, y el panel usa el proxy de Vite) y `sameSite: 'strict'`), `POST /auth/refresh` (con rotación; público, porque se autentica con el refresh token) y `POST /auth/logout` (`authenticate` + `requireRole('citizen', 'driver', 'admin')`), con un rate limit de 10/min por IP
- [X] T026 Crear `backend/src/controllers/systemController.js` y `backend/src/routes/systemRoutes.js`: `GET /healthz` (`SELECT 1` con timeout de 2 s) y `GET /api/v1/config/public` → `{mapStyleUrl, mapStyleDarkUrl, privacyNoticeVersion, minAppVersion}`
- [X] T027 Crear `backend/src/app.js` (helmet, `express.json({limit: '100kb'})`, cookie-parser, cors solo para `ADMIN_WEB_ORIGIN` y la red local en desarrollo, `trust proxy`, montaje de los routers en `/api/v1` y errorHandler; exporta `app` sin `listen`)
- [X] T028 Crear `backend/src/sockets/index.js` (Socket.IO sobre el servidor HTTP; autenticación del handshake con `auth.token` o la cookie `access_token` mediante `tokenService` + `sessionModel`; une el socket a `user:{id}` y, si es admin, a `admin:monitor`), `backend/src/sockets/rooms.js` (helpers con los nombres de rooms) y `backend/src/sockets/emitters.js` (`emitToRoute`, `emitToColonia`, `emitToUser`, `emitToAdmins`, `disconnectSession`; usa el `io` registrado)
- [X] T029 Crear `backend/src/server.js`: servidor http + app + sockets + arranque de los *jobs* registrados. En `SIGINT`/`SIGTERM` cierra en orden: io, jobs, server y `pool.end()`
- [X] T030 [P] Crear `backend/tests/helpers/testDb.js` y `backend/.env.test.example` (usa la BD `recoleccion_test` del MySQL local con `DB_NAME` de `.env.test`, aborta si el nombre no termina en `_test`, migra al inicio con `migrate.js --database` y vacía las tablas entre pruebas) y `backend/tests/helpers/factories.js` (crear usuario, sesión y token)
- [X] T031 [P] Escribir `backend/tests/unit/middlewares/auth.test.js` (authenticate y requireRole con modelos mockeados: sin token 401, sesión revocada 401, rol incorrecto 403) y `backend/tests/integration/auth.test.js` (login correcto, contraseña incorrecta, cuenta desactivada, refresh rotado, logout que revoca). Las pruebas de integración leen `Set-Cookie` y reenvían la cookie manualmente, porque el cookie jar de Supertest no envía cookies `Secure` por HTTP
- [X] T031b [P] Escribir `backend/tests/unit/controllers/authController.test.js` (login, refresh y logout; cuentas `disabled` dan 401; con `client=web` solo entra `admin`), `backend/tests/unit/controllers/systemController.test.js` (`/healthz` con la BD caída → 503) y `backend/tests/unit/controllers/meController.test.js` (`GET /me`), con modelos mockeados
- [X] T031c Crear `backend/src/controllers/meController.js` y `backend/src/routes/meRoutes.js` (`authenticate` + `requireRole('citizen', 'driver', 'admin')` en el router) con `GET /me` (`{id, role, fullName, phone, email, photoUrl, preferences, address}`). Crear `backend/src/models/addressModel.js` con `findByUser`

### Backend: datos de demostración

- [X] T047 [P] Crear `backend/src/services/gps/deviceKeyService.js`: `generateKey()` (32 bytes base64url), `hashKey(key)` = HMAC-SHA256 con `GPS_KEY_PEPPER` (hex) y `verifyKey(key, hash)` con `crypto.timingSafeEqual` (lo usan el seed T033 y el alta de camiones T088; por eso va en Foundational)
- [X] T032 Crear `backend/db/seeds/demo-data.json`. Debe tener un centro configurable (por defecto, el centro del municipio que se presentará; si no se conoce, uno de ejemplo) y:
  - 3 colonias con polígonos contiguos;
  - la ruta "Ruta Demo", con un `path` que recorre las 3 colonias en orden y horario los 7 días de 07:00 a 13:00, para que la demo funcione cualquier día;
  - el camión `R-01` (placas `DEMO-001`) con el dispositivo `SIM-R01`;
  - las cuentas `admin@demo.local`, `chofer@demo.local` y `ciudadano@demo.local` (sin contraseñas en el JSON; se toman de `DEMO_USER_PASSWORD`); el ciudadano tiene su domicilio dentro de la colonia 2;
  - 3 FAQs y datos de contacto.
- [X] T033 Crear `backend/scripts/seed.js`. Se niega a correr si `NODE_ENV=production`. Hashea `DEMO_USER_PASSWORD` con `passwordService` para las tres cuentas; si está vacía, genera una contraseña que cumpla la política, la imprime una vez y recuerda guardarla en `.env`. Inserta `demo-data.json` en una transacción: calcula `route_colonias.entry/exit_progress_m` y `path_length_m` con `routeGeometry`, guarda la llave del dispositivo como HMAC de `DEMO_GPS_DEVICE_KEY` (si está vacía, genera una y la imprime), crea la asignación vigente Ruta Demo ↔ R-01 ↔ chofer y los `driver_shifts` de los 7 días. Es idempotente: con `--reset` borra y vuelve a crear

### Móvil (Expo Go)

- [X] T034 Crear `mobile/assets/map/map.template.html`: página con MapLibre GL JS que recibe por `window.ReactNativeWebView` / `message` los comandos `setStyle`, `setRoute(GeoJSON)`, `setZones`, `setTruck({lat, lng, heading, status})`, `setHome`, `fitBounds`, `enablePinDrag` y `setTheme({colors, reduceMotion})`, y envía de vuelta `ready`, `tap` y `pinMoved`. Incluye el estilo `offline` (fondo liso sin teselas, en claro y oscuro) y la atribución "© OpenStreetMap contributors". Dibuja según la guía de diseño: recorrido `accent` de 5 px, zona `primary` al 15 %, camión de 40 px con borde blanco y el color de su estado, y sin animación si `reduceMotion` está activo
- [X] T035 Crear `mobile/scripts/build-map-html.js`: incrusta `node_modules/maplibre-gl/dist/maplibre-gl.js` y su CSS dentro de la plantilla y genera `mobile/assets/map/mapHtml.generated.js` (`export const MAP_HTML = "..."`), para que el mapa funcione en Expo Go sin depender de un CDN. Agregar `"postinstall": "node scripts/build-map-html.js"` en `mobile/package.json`
- [X] T036 Crear `mobile/components/MapWebView.jsx`: `WebView` con `source={{ html: MAP_HTML }}`, cola de comandos hasta recibir `ready`, props declarativas (`styleUrl`, `route`, `zones`, `truck`, `home`, `offline`, `onTap`, `onPinMoved`) que se traducen a `postMessage`, y `className` de NativeWind
- [X] T037 [P] Crear `mobile/services/authStorage.js` (guardar, leer y borrar `accessToken`/`refreshToken` con `expo-secure-store`; nunca AsyncStorage) y `mobile/services/api.js` (fetch a `EXPO_PUBLIC_API_URL + /api/v1`, header Bearer, ante 401 un único refresh y reintento, errores `{code, message}` en español)
- [X] T038 [P] Crear `mobile/services/socket.js` (cliente `socket.io-client` con `auth: {token}` y `transports: ['websocket']`; al recibir `connect_error UNAUTHENTICATED` hace refresh y reconecta) y `mobile/hooks/useSocket.js` (Context `SocketProvider` que expone `socket` y `connected`)
- [X] T039 [P] Crear `mobile/hooks/useSessionStore.js` (Zustand: `user`, `status: 'loading'|'signedOut'|'signedIn'`, `signIn`, `signOut`, `hydrate` desde SecureStore + `GET /me`) y `mobile/services/config.js` (`GET /config/public` en caché de memoria)
- [X] T039b [P] Crear el tema móvil según la guía de diseño:
  - `mobile/theme/tokens.js`: los colores de la tabla de plan.md para `light` y `dark`, más `statusColors` y la escala tipográfica;
  - variables CSS de los tokens en `mobile/global.css` y su uso en `mobile/tailwind.config.js` (`colors.primary: 'rgb(var(--color-primary) / <alpha-value>)'`, ...), con `fontFamily` `sans`/`bold` = Atkinson Hyperlegible y los tamaños `display`, `title`, `heading`, `body`, `label` y `caption`;
  - `mobile/hooks/useThemePreference.js` (Zustand: `'light'|'dark'|'system'`, aplica `colorScheme.set` de NativeWind y por defecto usa `'system'`).
- [X] T039c [P] Crear los componentes base en `mobile/components/ui/`:
  - `AppButton` (variantes `primary`, `secondary`, `danger` y `ghost`; `min-h-14`; estado de carga; `accessibilityRole="button"`);
  - `TextField` (etiqueta visible arriba, ícono a la izquierda, error debajo con ícono y botón "Mostrar" para contraseñas);
  - `Card`, `ListRow` (ícono en un círculo `primary-container` de 48 dp, título, subtítulo, chevron o interruptor), `StatusBadge` (ícono + texto + color según la tabla de estados), `EmptyState`, `OfflineBanner`, `ScreenHeader` y `SegmentedControl`;
  - `TabBar` (barra inferior propia que recibe las props de `BottomTabBar` de Expo Router y se dibuja con clases; la usan T076 y T116) e `Icon` (envuelve `MaterialIcons` de `@expo/vector-icons` con `cssInterop` de NativeWind, para que el color venga de `className`, por ejemplo `text-primary`).
  Ningún componente usa `style={{}}`, `tabBarStyle` ni props de color con hex. Las pantallas ocultan el encabezado nativo (`headerShown: false`) y usan `ScreenHeader`; todo va con clases de NativeWind.
- [X] T039d [P] Escribir `mobile/__tests__/themeTokens.test.js` (calcula el contraste WCAG de cada par texto/fondo de `tokens.js` en claro y oscuro: ≥ 4.5:1 para texto y ≥ 3:1 para `outline` y `accent`) y `mobile/__tests__/ui.test.jsx` (`TextField` muestra la etiqueta y el error; `AppButton` deshabilitado no llama a `onPress`; `StatusBadge` muestra texto para cada estado)
- [X] T040 Crear `mobile/app/_layout.jsx` y `mobile/app/(auth)/login.jsx`:
  - `_layout.jsx`: QueryClientProvider, SocketProvider y `global.css`; carga Atkinson Hyperlegible 400/700 con `useFonts` y mantiene el *splash* hasta tenerla; redirige por rol (`citizen` → `(citizen)`, `driver` → `(driver)`, `admin` → pantalla con la marca, "Usa el panel web para administrar" y Cerrar sesión).
  - `login.jsx` según la guía (pantalla 2): marca, "Truck On Route" / "Tu ruta de recolección", tarjeta "Bienvenido de vuelta" con `TextField` de correo y contraseña, `client: 'mobile'`, `deviceLabel` desde `Platform`, y errores en español. Sin huella.

### Panel web

- [X] T041 [P] Crear `admin-web/src/services/api.js` (fetch a `VITE_API_URL` con `credentials: 'include'`, refresh automático ante 401) y `admin-web/src/services/socket.js` (`io('/', {withCredentials: true})`)
- [X] T041b [P] Crear el tema del panel: en `admin-web/src/theme.css`, los mismos tokens de la guía de diseño con `@theme` de Tailwind 4 y el modo oscuro por `prefers-color-scheme`; importar `@fontsource/atkinson-hyperlegible` 400/700. Crear `admin-web/src/components/ui/Button.jsx`, `Badge.jsx` (estados del camión con ícono + texto) y `EmptyState.jsx`. Los íconos se importan solo de `react-icons/md` y toman el color con clases (`text-primary`)
- [X] T042 [P] Crear `admin-web/src/components/map/MapView.jsx` (MapLibre GL JS con `mapStyleUrl` o `mapStyleDarkUrl` de `/config/public` según el tema, capas GeoJSON para zonas, recorridos y camiones con colores por estado, y atribución OSM) y `admin-web/src/hooks/usePublicConfig.js`
- [X] T043 Crear `admin-web/src/main.jsx`, `admin-web/src/router.jsx` (React Router en modo SPA con `ProtectedRoute` que exige rol `admin`), `admin-web/src/pages/LoginPage.jsx` y `admin-web/src/components/layout/AdminLayout.jsx` (marca arriba y barra superior con el nombre del administrador; menú lateral fijo en español: Monitoreo, Camiones, Choferes, Colonias, Rutas, Horarios, Usuarios, Ayuda, Auditoría, Configuración; botón Cerrar sesión)
- [X] T043b [P] Escribir `mobile/__tests__/api.test.js` y `admin-web/tests/services/api.test.js`: ante un 401 hace un único refresh y reintenta; un segundo 401 cierra la sesión; los errores llegan como `{code, message}` en español

**Checkpoint**: `npm run db:migrate && npm run db:seed && npm run dev` levanta la API. El chofer y el ciudadano inician sesión en Expo Go, el admin en `localhost:5173`, y el mapa se ve en ambos.

---

## Phase 3: User Story 3 - Recepción de posiciones desde el GPS + simulador (Priority: P1)

**Goal**: el backend acepta posiciones solo de dispositivos registrados, guarda la última posición y marca "Sin señal". El **simulador** mueve el camión demo por la ruta.

**Independent Test**: `npm run simulate -- --truck R-01` → respuestas `202` y `trucks.last_*` actualizado. `--bad-key` → `401` sin guardar. Al detener el simulador, `truck:status no_signal` llega en ≤ 6 min.

### Tests for User Story 3

- [X] T044 [P] [US3] Escribir `backend/tests/integration/gpsIngest.test.js` según gps-ingest.md: 202 con una posición y con un lote de 50; 400 con lat > 90 o `recordedAt` más de 1 min en el futuro; 401 `DEVICE_UNAUTHORIZED` con dispositivo desconocido, llave inválida o dispositivo deshabilitado; 403 `TRUCK_RETIRED`; una posición vieja cuenta como `ignoredStale` y no cambia `trucks.last_recorded_at`
- [X] T045 [P] [US3] Escribir `backend/tests/unit/controllers/gpsController.test.js` (modelos mockeados: llama al pipeline y responde `{accepted, ignoredStale}`) y `backend/tests/unit/services/displayStatus.test.js`
- [X] T046 [P] [US3] Escribir `backend/tests/unit/simulator/routePlayer.test.js`: avance según la velocidad y el intervalo, paradas cada N m, `startAt` y `pauseAt`, y `loop`

### Implementation for User Story 3

- [X] T048 [P] [US3] Crear `backend/src/models/gpsDeviceModel.js` (`findByUidWithTruck`, `touchLastSeen`), `backend/src/models/truckModel.js` (`findById`; `updateLastPositionIfNewer` con `UPDATE ... WHERE id = ? AND (last_recorded_at IS NULL OR last_recorded_at < ?)` que devuelve si actualizó; `listForSignalCheck`) y `backend/src/models/positionModel.js` (`insertBatch(conn, rows)` con `execute` por fila dentro de la transacción; `deleteOlderThan(date, limit)`)
- [X] T049 [US3] Crear `backend/src/middlewares/deviceAuth.js`: lee `X-Device-Id` y `X-Device-Key`; 401 `DEVICE_UNAUTHORIZED` si el dispositivo no existe, `is_enabled = 0` o la llave no coincide; 403 `TRUCK_RETIRED` si `trucks.status = 'retired'`; deja `req.device` y `req.truck`
- [X] T050 [US3] Crear `backend/src/services/gps/positionPipeline.js`: `use(handler)` para registrar etapas (ETA en US1, avisos en US6) y `process(truck, savedPositions)`, que corre las etapas en orden sin bloquear la respuesta HTTP, captura y registra los errores de cada etapa y siempre emite `truck:position` básico a `admin:monitor`
- [X] T051 [US3] Crear `backend/src/routes/schemas/gpsSchemas.js` (zod: objeto único o `{positions: [...]}` de máx. `GPS_MAX_BATCH`; `lat` ∈ [−90, 90], `lng` ∈ [−180, 180], `recordedAt` ISO-8601 no más de 1 min en el futuro ni 24 h en el pasado, `speedKmh` ∈ [0, 200], `heading` ∈ [0, 359]), `backend/src/controllers/gpsController.js` y `backend/src/routes/gpsRoutes.js` (`POST /api/v1/gps/positions` con rate limit de 12/min por `X-Device-Id`): guarda en transacción, actualiza la última posición si es más reciente, responde `202 {accepted, ignoredStale}` y luego llama a `positionPipeline.process`
- [X] T052 [P] [US3] Crear `backend/src/services/trucks/displayStatus.js` (función pura: `out_of_service` si status ∈ {maintenance, out_of_service}; `no_signal` si `now − last_received_at > NO_SIGNAL_THRESHOLD_MS`; `on_route` si tiene asignación vigente; `idle` en otro caso)
- [X] T053 [US3] Crear `backend/src/jobs/signalWatcher.js`: cada `SIGNAL_CHECK_INTERVAL_MS` calcula `displayStatus` de los camiones no retirados, guarda el último estado en memoria y, si cambia, emite `truck:status` a `admin:monitor` y a `route:{id}`. Registrarlo en `server.js`
- [X] T054 [P] [US3] Crear `backend/src/jobs/positionsPurge.js` (FR-057): todos los días a las 03:00 de `APP_TIMEZONE` ejecuta `deleteOlderThan(now − 30 días, 5000)` en bucle hasta borrar 0 filas, sin tocar `trucks.last_*`. Registrarlo en `server.js`
- [X] T055 [P] [US3] Crear `backend/scripts/simulator/routePlayer.js` (lógica pura): recibe el `path` GeoJSON y las opciones `{speedKmh, intervalS, stopEveryM, stopSeconds, startAtPct, pauseAtPct, pauseSeconds, loop}` y produce la siguiente posición `{lat, lng, heading, speedKmh, recordedAt}` o una pausa, usando `routeGeometry.pointAt`
- [X] T056 [US3] Crear `backend/scripts/simulate-gps.js` (CLI con `node:util parseArgs`):
  - Opciones: `--truck <economicNumber>` (por defecto `R-01`), `--route <id>` (por defecto, la de la asignación vigente), `--speed 20`, `--interval 5`, `--stop-every 300`, `--stop-seconds 20`, `--start-at 0`, `--pause-at <pct> --pause-seconds 400` (para demostrar "Sin señal"), `--loop`, `--key` (por defecto `DEMO_GPS_DEVICE_KEY`), `--bad-key` (para demostrar el rechazo), `--api-url http://localhost:3000`.
  - Lee el camión, el dispositivo y el recorrido de MySQL y envía cada posición por HTTP a `POST /api/v1/gps/positions` con `X-Device-Id`/`X-Device-Key`.
  - Imprime en español el avance (`%`, colonia actual y código HTTP). Ctrl+C termina limpio.
- [X] T057 [US3] Crear `backend/scripts/demo-reset.js` (`npm run demo:reset`; solo si `NODE_ENV ≠ production`): borra las `truck_positions`, `colonia_visits` y `notification_logs` del día del camión demo y pone en `NULL` `trucks.last_*`, para repetir la presentación

**Checkpoint**: el simulador mueve el camión y el backend lo registra; con llave mala hay rechazo; al pausar aparece "Sin señal".

---

## Phase 4: User Story 1 - Ver el camión en el mapa y su tiempo de llegada (Priority: P1) 🎯 MVP

**Goal**: el ciudadano ve en Expo Go el camión moviéndose, el recorrido y "Aproximadamente X minutos" a su colonia y a su domicilio, sin recargar.

**Independent Test**: con el seed y `npm run simulate -- --loop`, `ciudadano@demo.local` ve el camión avanzar y el ETA actualizarse. Al quitar la asignación (SQL o panel en US2) aparece "Aún no hay un camión asignado a tu colonia" sin reiniciar la app.

### Tests for User Story 1

- [X] T058 [P] [US1] Escribir `backend/tests/unit/services/etaCalculator.test.js`: ETA = (entry − progress) / velocidad; velocidad por defecto con menos de 5 min de datos; estados `approaching`/`inside`/`passed`; ETA del domicilio con `homeProgressM`; redondeo hacia arriba con mínimo 1 min; ruta que pasa dos veces por la misma calle con progreso monótono
- [X] T059 [P] [US1] Escribir `backend/tests/unit/services/progressTracker.test.js` (ventana −200/+2000 m, reinicio al cambiar la asignación) y `backend/tests/unit/services/liveSnapshot.test.js` (estados `no_route`, `no_truck`, `no_service_today` con la siguiente fecha y hora, y `tracking`; con dos rutas el mismo día elige la de menor ETA)
- [X] T060 [P] [US1] Escribir `backend/tests/integration/coloniasLive.test.js`: `GET /colonias/search`, `/colonias/locate` (no se guarda la coordenada), `/colonias/:id/live` con y sin asignación, y `colonia:subscribe` recibiendo `truck:position` tras un POST de GPS
- [X] T061 [P] [US1] Escribir `mobile/__tests__/etaFormat.test.js`: "Aproximadamente 1 minuto" y "Aproximadamente X minutos", "El camión ya pasó por tu colonia hoy a las HH:MM" y "hace X min" para "Sin señal"
- [X] T061b [P] [US1] Escribir `backend/tests/unit/controllers/coloniaController.test.js` con modelos y servicios mockeados (search, locate sin persistir la coordenada, live)

### Implementation for User Story 1

- [X] T062 [P] [US1] Crear `backend/src/models/coloniaModel.js`: `search(q)` con `name_search LIKE ?` usando `normalize(q) + '%'` (límite 20); `locate(pointGeoJSON)` con `ST_Contains(zone, ST_GeomFromGeoJSON(?))`; `findById` con `ST_AsGeoJSON(zone)` y `centroid`
- [X] T063 [P] [US1] Crear `backend/src/models/routeModel.js` (`findRoutesForColoniaOnWeekday(coloniaId, weekday)`, `findWithColonias(routeId)` con `path` GeoJSON y las colonias ordenadas con `entry/exit_progress_m`, `findSchedules(routeId)`), y `backend/src/models/assignmentModel.js` (`findActiveByRoute`, `findActiveByTruck`)
- [X] T064 [P] [US1] Crear `backend/src/models/visitModel.js`: `markEntered` con `INSERT IGNORE` sobre UNIQUE(service_date, route_id, colonia_id), `markLeft` (`UPDATE ... SET left_at = ? WHERE ... AND left_at IS NULL`) y `listForRouteDate`
- [X] T065 [US1] Crear `backend/src/services/eta/progressTracker.js` (estado en memoria por camión: último `progressM` y muestras `{t, progressM}` de los últimos 30 min; `update(truckId, routePath, point, recordedAt)` usa `routeGeometry.projectPoint` con ventana −200/+2000 m; `reset(truckId)`) y `backend/src/services/eta/speedEstimator.js` (avance/tiempo en la ventana; con menos de 5 min de recorrido usa `app_settings.default_avg_speed_kmh` o `DEFAULT_AVG_SPEED_KMH`)
- [X] T066 [US1] Crear `backend/src/services/eta/etaCalculator.js` (puro): `colonyEta({progressM, speedMps, entryProgressM, exitProgressM, visit})` → `{status: 'approaching', etaSeconds}`, `{status: 'inside'}` o `{status: 'passed', passedAt}`; `homeEta({progressM, speedMps, homeProgressM})`
- [X] T067 [US1] Crear `backend/src/services/eta/etaPipelineHandler.js` y registrarlo con `positionPipeline.use`. Por cada posición: obtiene la asignación vigente del camión, actualiza el progreso, guarda `route_id`/`progress_m` en la posición, actualiza `colonia_visits` (entrada si el punto está en la zona; salida si `progress > exit_progress_m`), calcula `etas` para todas las colonias de la ruta y emite `truck:position` a `route:{id}` y `admin:monitor` con el payload de socket-events.md, solo si la posición es más reciente que la última
- [X] T068 [US1] Crear `backend/src/services/schedule/nextServiceService.js` (`nextService(coloniaId, now)` → `{date, approxTime}` a partir de `route_schedules` y `entry_progress_m`; lo reutiliza US7) y `backend/src/services/colonias/liveSnapshotService.js` (`getLive(coloniaId, user)` → los estados de rest-api.md; `home` solo si el usuario es ciudadano y su domicilio está en esa colonia, con `homeProgressM` = proyección del domicilio cacheada por ruta; `etaMayBeInaccurate` si el camión está `no_signal`)
- [X] T069 [US1] Crear `backend/src/controllers/coloniaController.js` y `backend/src/routes/coloniaRoutes.js` (`authenticate` + `requireRole('citizen')`): `GET /colonias/search?q=`, `/colonias/locate?lat=&lng=` (FR-021: nunca persiste ni registra la coordenada en logs), `/colonias/:id` y `/colonias/:id/live`
- [X] T070 [US1] Crear `backend/src/sockets/coloniaHandlers.js`: `colonia:subscribe {coloniaId}` responde `{ok: false, code: 'FORBIDDEN'}` si `socket.data.role ≠ 'citizen'`; si no, sale de la colonia anterior y de sus rutas, se une a `colonia:{id}` y a los `route:{id}` vigentes de hoy, y responde con ack `{ok, routeIds}`; `colonia:unsubscribe`. Exponer `refreshColoniaMembership(coloniaId)` para reacomodar los sockets cuando cambie una asignación. Registrarlo en `sockets/index.js`
- [X] T071 [P] [US1] Crear `mobile/services/etaFormat.js` (`formatEta(seconds)`, `formatPassed(date)`, `formatAgo(date)` en español y en `America/Mexico_City`)
- [X] T072 [P] [US1] Crear `mobile/components/LocationPermissionNotice.jsx` (explica que la ubicación solo sirve para centrar el mapa y detectar la colonia, FR-014) y `mobile/hooks/useCurrentColonia.js` (`requestForegroundPermissionsAsync`; si se concede, `getCurrentPositionAsync` → `/colonias/locate`; si se rechaza, la colonia del domicilio; si no hay ninguna, `needsChoice = true`)
- [X] T073 [US1] Crear `mobile/hooks/useColoniaLive.js`: snapshot con `useQuery(['live', coloniaId])`; emite `colonia:subscribe`; aplica `truck:position` al estado (posición, `etas` y ETA del domicilio = `max(0, homeProgressM − progressM) / avgSpeedMps`), `truck:status`, y vuelve a pedir el snapshot con `assignment:changed`/`route:changed` y al reconectar
- [X] T074 [P] [US1] Crear `mobile/components/EtaCard.jsx`, el panel inferior fijo de la pantalla Mapa (guía de diseño): `StatusBadge`, el ETA en estilo `display` con `accessibilityLiveRegion="polite"` (anuncio como máximo 1 vez por minuto), el número económico y la última señal. Nunca muestra "0 min". Usa los textos exactos "Aproximadamente X minutos" (colonia y domicilio), "El camión ya pasó por tu colonia hoy a las HH:MM", "Aún no hay un camión asignado a tu colonia", el próximo día y horario de paso, y el estado "Sin señal" con "hace X min" y el aviso de que el tiempo puede no ser exacto
- [X] T075 [P] [US1] Crear `mobile/components/ColoniaSearch.jsx` (barra de búsqueda de 56 dp con debounce de 300 ms → `/colonias/search`, resultados en filas de 56 dp y "No encontramos esa colonia" si no hay resultados)
- [X] T076 [US1] Crear `mobile/components/TruckMap.jsx` (`MapWebView` con `mapStyleUrl`/`mapStyleDarkUrl` según el tema, la zona de la colonia, el recorrido, el camión animado con el color de su estado (`warning` si está "Sin señal", `neutral` si está fuera de servicio), el domicilio y un botón "Centrar en mi colonia" de 48 dp con `accessibilityLabel`). Crear también `mobile/app/(citizen)/_layout.jsx` (Stack) y `mobile/app/(citizen)/(tabs)/_layout.jsx` (barra inferior con `TabBar` (T039c), ícono + texto: **Mapa · Calendario · Ayuda · Mi cuenta**; la activa con `primary-container`; sin menú lateral)
- [X] T077 [US1] Crear `mobile/app/(citizen)/(tabs)/index.jsx`: la pantalla Mapa de la guía de diseño. Cabecera compacta "¡Hola, {nombre}!" con el chip de la colonia, `ColoniaSearch`, `TruckMap` en casi toda la pantalla y `EtaCard` abajo; integra `useCurrentColonia` y `LocationPermissionNotice`. Muestra un `OfflineBanner` si no hay conexión. Si `needsChoice` es verdadero, pide elegir colonia; si el domicilio no pertenece a ninguna colonia, muestra el mensaje y enlaza a corregir la dirección

**Checkpoint (MVP / demo mínima)**: en Expo Go, el ciudadano demo ve el camión del simulador moverse y el tiempo estimado bajar, en < 5 s por posición.

---

## Phase 5: User Story 2 - Gestión de camiones, rutas y asignaciones (Priority: P1)

**Goal**: desde el panel, el administrador registra camiones con su GPS, choferes, colonias (dibujando la zona) y rutas (dibujando el recorrido), configura los horarios, asigna camión y chofer y monitorea todo en tiempo real.

**Independent Test**: en `localhost:5173`, crear un camión (copiar la llave), un chofer, dos colonias, una ruta y una asignación. El chofer pasa a "Activo", el camión aparece en Monitoreo y todo queda en Auditoría. Correr el simulador con `--truck <nuevo> --key <llave>`.

### Tests for User Story 2

- [X] T078 [P] [US2] Escribir `backend/tests/integration/adminTrucks.test.js`: POST devuelve `deviceKey` una sola vez (el GET no la incluye); `economic_number` o `plates` duplicados dan 409; DELETE → `retired` y el GPS recibe 403 después; `rotateKey` invalida la llave anterior; cada operación crea una fila en `audit_logs`; un ciudadano recibe 403
- [X] T079 [P] [US2] Escribir `backend/tests/integration/adminRoutesAssignments.test.js`: una colonia no intersecada por el recorrido da 422; se guardan `entry_progress_m`; PUT de asignación crea o sustituye (con una sola vigente por ruta); camión no `active` o ya asignado da 409; DELETE quita; se emite `assignment:changed` a `colonia:{id}` y a `user:{driverId}`
- [X] T080 [P] [US2] Escribir con modelos y servicios mockeados `backend/tests/unit/services/routeService.test.js` y los tests unitarios de los controladores de admin en `backend/tests/unit/controllers/admin/`: `truckController`, `driverController`, `coloniaController`, `routeController`, `assignmentController`, `shiftController`, `monitorController` y `auditController`

### Implementation for User Story 2

- [X] T081 [P] [US2] Ampliar `backend/src/models/truckModel.js` con `list`, `insert`, `update`, `retire` y `listForMonitor` (con asignación y ruta), y `backend/src/models/gpsDeviceModel.js` con `insert`, `updateKey`, `update`
- [X] T082 [P] [US2] Ampliar `backend/src/models/coloniaModel.js` con `insert`, `update` y `deactivate`. Validar con `ST_IsValid(ST_GeomFromGeoJSON(?))` (400 si es inválido) y calcular `centroid` con `ST_Centroid`
- [X] T083 [P] [US2] Ampliar `backend/src/models/routeModel.js` con `insert`/`update` (`path`, `path_length_m`), `replaceColonias(conn, routeId, rows)`, `replaceSchedules(conn, routeId, rows)` y `list`. Ampliar `backend/src/models/assignmentModel.js` con `insert(conn)`, `close(conn, id, at)` y `findActiveByDriver`
- [X] T084 [P] [US2] Crear `backend/src/models/shiftModel.js` (`listByDriver`, `replaceForDriver(conn, driverId, rows)`, `listByRouteSchedule`)
- [X] T085 [US2] Crear `backend/src/services/routes/routeService.js` (`createOrUpdate`): valida el `LineString` y que cada colonia interseque el recorrido (si no, 422 `BUSINESS_RULE` con el nombre de la colonia); calcula `entry/exit_progress_m` con `routeGeometry.computeColoniaSpan`; advierte si el orden de entrada no coincide con `position`; guarda todo en transacción con auditoría `route.create`/`route.update`; emite `route:changed`; reinicia `progressTracker` de los camiones de la ruta
- [X] T086 [US2] Crear `backend/src/services/assignments/assignmentService.js` (`assign(routeId, truckId, driverId, adminId)` y `unassign(routeId, adminId)`): en una transacción, valida que el camión esté `active` y el chofer esté `active` con rol `driver`, cierra la asignación vigente y crea la nueva (traduce el error de UNIQUE a 409), audita `assignment.assign`/`assignment.replace`/`assignment.remove`; después del commit emite `assignment:changed` a cada `colonia:{id}` de la ruta, a `user:{driverId}` (anterior y nuevo) y a `admin:monitor`, y llama a `refreshColoniaMembership` y `progressTracker.reset`
- [X] T087 [US2] Crear `backend/src/services/drivers/shiftService.js` (`replaceShifts(driverId, shifts, adminId)`): no permite dos turnos el mismo `weekday`; `route_schedule_id` es UNIQUE; advierte sin bloquear (`warnings: [{weekday, code: 'SHIFT_CONFLICTS_ASSIGNMENT'}]` en la respuesta) si un turno indica un chofer o un camión distintos a los de la asignación vigente de esa ruta, porque el horario semanal solo es informativo (FR-051); audita `shift.update`; emite `schedule:changed` a `user:{driverId}`. `admin-web/src/pages/SchedulesPage.jsx` (T099) muestra estas advertencias
- [X] T088 [US2] Crear `backend/src/controllers/admin/truckController.js`. POST `{economicNumber, plates, status, deviceUid}` → `201 {truck, deviceKey}` (la llave solo se devuelve aquí y en `POST /admin/trucks/:id/device/rotateKey`). PATCH de estado a `maintenance`/`out_of_service` emite `truck:status`. DELETE → `retired`. Todo auditado
- [X] T089 [P] [US2] Crear `backend/src/controllers/admin/driverController.js` (crear, editar y desactivar choferes `{fullName, phone, email, password}` con rol `driver` fijo; listar choferes con estado Activo/Inactivo derivado de la asignación), `backend/src/controllers/admin/coloniaController.js` y `backend/src/controllers/admin/routeController.js` (delega en `routeService`)
- [X] T090 [P] [US2] Crear `backend/src/controllers/admin/assignmentController.js` (`PUT/DELETE /admin/routes/:id/assignment`), `backend/src/controllers/admin/shiftController.js` (`GET/PUT /admin/drivers/:id/shifts`), `backend/src/controllers/admin/monitorController.js` (`GET /admin/monitor/trucks` con `displayStatus`) y `backend/src/controllers/admin/auditController.js` (`GET /admin/auditLogs` con filtros y paginación `{items, page, pageSize, total}`)
- [X] T091 [US2] Crear `backend/src/routes/admin/index.js`, que monta con `authenticate` + `requireRole('admin')` las subrutas `trucks`, `drivers`, `colonias`, `routes`, `monitor` y `auditLogs`, con esquemas zod en `backend/src/routes/schemas/adminSchemas.js`
- [X] T092 [P] [US2] Crear `admin-web/src/components/DataTable.jsx`, `admin-web/src/components/ConfirmDialog.jsx` y `admin-web/src/components/FormField.jsx` (Tailwind, textos en español, errores de `fields`)
- [X] T093 [US2] Crear `admin-web/src/hooks/useMonitorTrucks.js` (snapshot `/admin/monitor/trucks` + `truck:position`/`truck:status`/`assignment:changed` del socket) y `admin-web/src/pages/MonitorPage.jsx` (mapa con todos los camiones; leyenda En ruta / Sin señal / Fuera de servicio; lista lateral con la última señal "hace X min")
- [X] T093b [P] [US2] Escribir `admin-web/tests/hooks/useMonitorTrucks.test.js` (con socket y API mockeados: aplica `truck:position`, `truck:status` y `assignment:changed` al estado)
- [X] T094 [P] [US2] Crear `admin-web/src/pages/TrucksPage.jsx`, `admin-web/src/components/trucks/TruckForm.jsx` y `admin-web/src/components/trucks/DeviceKeyDialog.jsx` (muestra la llave una sola vez con botón Copiar y el aviso "Guárdala ahora; no se volverá a mostrar", más el comando de ejemplo del simulador)
- [X] T095 [P] [US2] Crear `admin-web/src/pages/DriversPage.jsx` y `admin-web/src/components/drivers/DriverForm.jsx`
- [X] T096 [P] [US2] Crear `admin-web/src/components/map/ZoneEditor.jsx` (terra-draw en modo polígono sobre `MapView`: dibujar, editar vértices y borrar; emite GeoJSON) y `admin-web/src/pages/ColoniasPage.jsx` (lista con buscador y formulario con nombre y zona)
- [X] T097 [US2] Crear `admin-web/src/components/map/RouteEditor.jsx` (terra-draw en modo línea sobre `MapView`, con las zonas de las colonias como referencia), `admin-web/src/components/routes/RouteForm.jsx` (nombre, colonias en orden con subir/bajar y días con hora de inicio y fin) y `admin-web/src/pages/RoutesPage.jsx`. Mostrar los errores 422 y la advertencia de orden
- [X] T098 [US2] Crear `admin-web/src/components/routes/AssignmentPanel.jsx` (en el detalle de la ruta: asignación vigente con fecha y hora, selects de camión y chofer, botones Asignar/Sustituir/Quitar con confirmación)
- [X] T099 [P] [US2] Crear `admin-web/src/pages/SchedulesPage.jsx` (cuadrícula de chofer × día: por día, ruta (de `route_schedules`) y camión; la hora de inicio se muestra desde la ruta)
- [X] T100 [P] [US2] Crear `admin-web/src/pages/AuditLogPage.jsx` (tabla filtrable por fecha, usuario y acción)

**Checkpoint**: el sistema se configura completo desde el panel, sin depender del seed.

---

## Phase 6: User Story 4 - Registro, inicio de sesión y acceso por rol (Priority: P2)

**Goal**: registro de ciudadanos con aviso de privacidad, recuperación de contraseña por correo (Mailpit en local), sesión persistente y pantallas por rol.

**Independent Test**: registrarse en Expo Go, cerrar la app y volver a abrirla con la sesión activa; recuperar la contraseña con el código que llega a `http://localhost:8025`; el chofer solo ve su sección.

### Tests for User Story 4

- [X] T101 [P] [US4] Escribir `backend/tests/integration/register.test.js`: 201 con `privacyAccepted: true`; 400 sin aceptar; ignora `role` en el body y siempre crea `citizen`; correo duplicado da 409; correo de una cuenta eliminada se puede registrar de nuevo; el registro crea una fila `user.register` en `audit_logs` sin datos personales en `details`
- [X] T102 [P] [US4] Escribir `backend/tests/integration/passwordReset.test.js` (transporte nodemailer `jsonTransport` en pruebas): `forgot` siempre 202; código válido 60 min; 5 intentos máximo; una solicitud nueva invalida las anteriores; el reset revoca todas las sesiones y crea una fila `password.reset` en `audit_logs`
- [X] T102b [P] [US4] Ampliar `backend/tests/unit/controllers/authController.test.js` (register, forgot y reset) y `backend/tests/unit/controllers/meController.test.js` (`PATCH /me/preferences`) con modelos mockeados

### Implementation for User Story 4

- [X] T103 [P] [US4] Crear `backend/src/services/mail/mailService.js` (nodemailer con `SMTP_*`; `jsonTransport` si `NODE_ENV=test`) y `backend/src/services/mail/templates.js` (correo en español "Tu código para restablecer la contraseña es 123456; vence en 60 minutos")
- [X] T104 [P] [US4] Crear `backend/src/models/passwordResetModel.js` (`create`, `invalidateForUser`, `findValid`, `incrementAttempts`, `markUsed`) y `backend/src/models/settingsModel.js` (`get(key)`, `set(key, value)`)
- [X] T105 [US4] Ampliar `backend/src/controllers/authController.js` y `backend/src/routes/authRoutes.js` con:
  - `POST /auth/register` `{fullName, phone, email, password, privacyAccepted, privacyVersion}`: rol siempre `citizen`; email en minúsculas; `phone` en formato E.164 o 10 dígitos MX; guarda `privacy_accepted_at`/`privacy_version`; audita `user.register` en la misma transacción; responde con tokens;
  - `POST /auth/password/forgot`: código de 6 dígitos con `crypto.randomInt`, guardado como hash SHA-256;
  - `POST /auth/password/reset`: audita `password.reset` en la misma transacción;
  - `GET /privacyNotice`;
  - rate limit de 5/min por IP en `forgot` y `reset`.
- [X] T106 [US4] Ampliar `backend/src/controllers/meController.js` y `backend/src/routes/meRoutes.js` (creados en T031c) con `PATCH /me/preferences` `{notificationsEnabled?, remindersEnabled?, theme?}`. Las rutas solo para ciudadanos agregan `requireRole('citizen')`: `PUT /me/address` y `PUT/GET /me/photo` (T135), `POST /me/pushTokens` (T124) y `DELETE /me` (T136)
- [X] T107 [P] [US4] Crear `mobile/app/(auth)/register.jsx` según la guía (pantalla 3: marca, "Crear cuenta" / "Únete a Truck On Route" y `TextField` con etiqueta e ícono para nombre, teléfono, correo y contraseña, con validación en español; casilla "Acepto el aviso de privacidad" que abre `mobile/components/PrivacyNoticeModal.jsx` con el texto de `/privacyNotice`; botón deshabilitado sin aceptar) y el enlace desde `login.jsx`
- [X] T108 [P] [US4] Crear `mobile/app/(auth)/forgot-password.jsx` (paso 1: correo; paso 2: código de 6 dígitos y nueva contraseña) y `admin-web/src/pages/ForgotPasswordPage.jsx` (mismo flujo, enlazada desde `LoginPage`)
- [X] T109 [US4] Completar `mobile/app/_layout.jsx` y `mobile/hooks/useSessionStore.js`: `hydrate` al iniciar (la sesión dura hasta el cierre manual, FR-005), protección de los grupos `(citizen)`/`(driver)` según el rol y pantalla de carga mientras hidrata

---

## Phase 7: User Story 5 - Sección del chofer (Priority: P2)

**Goal**: el chofer ve si está Activo o Inactivo, su camión, la ruta de hoy y su horario semanal (también sin conexión), y recibe recordatorios locales.

**Independent Test**: `chofer@demo.local` ve "Activo" con la Ruta Demo. Al quitar la asignación desde el panel cambia a "Inactivo / No tienes ruta asignada" sin reiniciar. En modo avión, la ruta y el horario siguen visibles. `getAllScheduledNotificationsAsync` muestra los recordatorios de las 20:00 del día anterior y de 1 h antes.

### Tests for User Story 5

- [X] T110 [P] [US5] Escribir `backend/tests/integration/driver.test.js` (`/driver/me/status`, `/today`, `/schedule`, `/offline`; un ciudadano recibe 403; con la ruta asignada sin servicio hoy, `status` es `active` y `/today` devuelve `serviceToday: false` con `next`; si `driver_shifts` contradice la asignación vigente, `status` y `/today` siguen la asignación; después de `PUT` y `DELETE /admin/routes/:id/assignment`, `/driver/me/status` cambia a `active` e `inactive`)
- [X] T111 [P] [US5] Escribir `mobile/__tests__/reminders.test.js` (`buildReminders(schedule, now)`: 20:00 del día anterior con el texto "Mañana inicias a las 6:00 en la Ruta 3" y 1 h antes; omite los recordatorios ya pasados; cubre 14 días; vacío si `remindersEnabled` es falso)
- [X] T111b [P] [US5] Escribir `backend/tests/unit/controllers/driverController.test.js` con modelos y servicios mockeados (`status` activo/inactivo, `today` sin ruta, `schedule`, `offline`)

### Implementation for User Story 5

- [X] T112 [US5] Crear `backend/src/controllers/driverController.js` y `backend/src/routes/driverRoutes.js` (`authenticate` + `requireRole('driver')`) con `GET /driver/me/status`, `/driver/me/today`, `/driver/me/schedule` y `/driver/me/offline` según rest-api.md (las horas aproximadas por colonia salen de `nextServiceService`). El estado, el camión y la ruta salen solo de la asignación vigente (`assignmentModel.findActiveByDriver`), nunca de `driver_shifts`. Si la ruta asignada no tiene `route_schedules` para el `weekday` de hoy, `/today` responde `{serviceToday: false, route, truck, next: {date, startTime}}` con el próximo día en que opera esa ruta
- [X] T113 [P] [US5] Crear `mobile/services/offlineStore.js` (expo-sqlite: tabla `driver_cache(key TEXT PRIMARY KEY, json TEXT, updated_at TEXT)`; `save(bundle)`, `load()`, `clear()`)
- [X] T114 [P] [US5] Crear `mobile/services/reminders.js`: `buildReminders` (puro) y `syncReminders(bundle, enabled)`, que cancela todas las notificaciones programadas y programa las de los próximos 14 días con `scheduleNotificationAsync` y trigger por fecha; crea el canal Android "recordatorios"
- [X] T115 [US5] Crear `mobile/hooks/useDriverOffline.js`: descarga `/driver/me/offline` al iniciar sesión, al reconectar (NetInfo) y al recibir `assignment:changed`/`schedule:changed`; guarda con `offlineStore` y llama a `syncReminders`; sin conexión devuelve lo guardado con `stale: true`
- [X] T115b [P] [US5] Escribir `mobile/__tests__/useDriverOffline.test.js` (con `offlineStore`, NetInfo y API mockeados): sin conexión devuelve lo guardado con `stale: true`; al reconectar descarga, guarda y llama a `syncReminders`
- [X] T116 [US5] Crear `mobile/app/(driver)/_layout.jsx` (barra inferior con `TabBar` (T039c), ícono + texto: Hoy · Mi horario · Ajustes; sigue el tema del sistema; la pantalla de la pestaña "Mi horario" se titula **"Mi horario semanal"**, como en US5) y `mobile/app/(driver)/index.jsx`: `StatusBadge` "Activo" (`primary`) / "Inactivo" (`neutral`); "No tienes ruta asignada"; si `serviceToday` es falso, "Activo" con el mensaje "Hoy no hay recolección en tu ruta", el camión y el próximo turno (fecha y hora), sin colonias ni mapa; camión; colonias en orden con hora aproximada; `MapWebView` con el recorrido (con `offline` si no hay conexión); fecha y hora de la asignación; `OfflineBanner` "Sin conexión: mostrando datos guardados"
- [X] T117 [P] [US5] Crear `mobile/app/(driver)/schedule.jsx` (lista de lunes a domingo: trabaja o descansa, hora de inicio y ruta)
- [X] T118 [US5] Crear `mobile/app/(driver)/settings.jsx` (interruptor de recordatorios → `PATCH /me/preferences` + `syncReminders`; Cerrar sesión → `/auth/logout`, `offlineStore.clear()`, `cancelAllScheduledNotificationsAsync()` y borrado de tokens)

---

## Phase 8: User Story 6 - Notificaciones de llegada al ciudadano (Priority: P2)

**Goal**: avisos cuando el camión está a ~10 min y cuando entra a la colonia del domicilio, una vez por día cada uno. En local se entregan por socket como notificación local (funciona en Expo Go).

**Independent Test**: `npm run demo:reset`, luego `npm run simulate`. El ciudadano demo recibe exactamente 2 avisos. Una segunda corrida el mismo día no envía ninguno (`notification_logs`).

### Tests for User Story 6

- [X] T119 [P] [US6] Escribir `backend/tests/unit/services/arrivalNotifier.test.js`: `eta_10min` cuando ETA ≤ 600 s con estado `approaching`; `entered_colonia` al entrar; sin duplicados el mismo día; nada si `notifications_enabled = 0` o la cuenta no está `active`; después de un periodo "Sin señal" llega solo el aviso de entrada; cambio de domicilio el mismo día
- [X] T120 [P] [US6] Escribir `backend/tests/integration/arrivalNotifications.test.js` (`PUSH_DRIVER=log`: el simulador por la ruta completa dos veces produce exactamente 2 filas en `notification_logs` por ciudadano)

### Implementation for User Story 6

- [X] T121 [P] [US6] Crear `backend/src/models/notificationLogModel.js` (`tryInsert(userId, coloniaId, type, serviceDate)` con `INSERT IGNORE`, que devuelve `affectedRows === 1`) y `backend/src/models/pushTokenModel.js` (`upsert(userId, sessionId, token)`, `listForUsers(ids)`, `deleteByToken`). Ampliar `backend/src/models/userModel.js` con `listNotifiableCitizensInColonia(coloniaId)` (rol `citizen`, `status = 'active'`, `notifications_enabled = 1`)
- [X] T122 [US6] Crear `backend/src/services/notifications/pushSender.js` con los drivers de `PUSH_DRIVER`:
  - `socket`: emite `notification:show` a `user:{id}`;
  - `expo`: `expo-server-sdk` en lotes, procesa recibos y borra los tokens `DeviceNotRegistered`;
  - `log`.
- [X] T123 [US6] Crear `backend/src/services/notifications/arrivalNotifier.js` y registrarlo con `positionPipeline.use` después de la etapa de ETA. Para cada colonia de la ruta con estado `approaching` y `etaSeconds <= ETA_NOTIFY_SECONDS`, o recién entrada, obtiene los destinatarios, aplica `tryInsert` y envía en español ("El camión está cerca: llega a {colonia} en aproximadamente 10 minutos" / "El camión ya está en tu colonia")
- [X] T124 [US6] Agregar `POST /me/pushTokens` `{expoPushToken}` (`requireRole('citizen')`) en `backend/src/controllers/meController.js` y `backend/src/routes/meRoutes.js`
- [X] T125 [P] [US6] Crear `mobile/services/notifications.js` (permiso de notificaciones, canal Android "avisos", `setNotificationHandler` para mostrarlas en primer plano, `showLocal({title, body})` con `trigger: null`, y `tryRegisterPushToken()` dentro de try/catch: en Expo Go puede fallar y no es un error)
- [X] T126 [US6] Crear `mobile/hooks/useArrivalNotifications.js` (escucha `notification:show` del socket y llama a `showLocal`; se monta en `mobile/app/(citizen)/_layout.jsx`)
- [X] T127 [US6] Crear `mobile/app/(citizen)/(tabs)/account.jsx` (pestaña **Mi cuenta**: foto y nombre arriba; secciones "Cuenta", "Preferencias" y "Sesión" con `ListRow`, como la Configuración de las capturas) con el interruptor "Avisos de llegada del camión" en Preferencias → `PATCH /me/preferences` (FR-030). US8 amplía esta pantalla

---

## Phase 9: User Story 7 - Calendario de recolección (Priority: P3)

**Goal**: días y horario aproximado de paso de la colonia propia o de una buscada.

**Independent Test**: el calendario de la colonia 2 muestra 7 días con su hora aproximada; al cambiar el horario en el panel se ve el nuevo.

- [X] T128 [P] [US7] Escribir `backend/tests/unit/services/calendarService.test.js` (`approxTime = start_time + entry_progress_m / velocidad predeterminada`, redondeado a 15 min; colonia en dos rutas; días sin servicio)
- [X] T129 [US7] Crear `backend/src/services/schedule/calendarService.js` y agregar `GET /colonias/:id/calendar` en `backend/src/controllers/coloniaController.js` y `backend/src/routes/coloniaRoutes.js` → `{colonia, days: [{weekday, approxTime, routeName}]}`
- [X] T130 [P] [US7] Crear `mobile/components/WeekCalendar.jsx` (lunes a domingo en filas de ≥ 56 dp con el nombre completo del día; hoy resaltado con `primary-container` y la etiqueta "Hoy", no solo con color; "Sin recolección" en los días libres)
- [X] T131 [US7] Crear `mobile/app/(citizen)/(tabs)/calendar.jsx` (colonia propia por defecto, `ColoniaSearch` para cambiarla y nueva consulta al recibir `route:changed`)

---

## Phase 10: User Story 8 - Perfil, configuración y ayuda (Priority: P3)

**Goal**: perfil con foto y domicilio, cambio de contraseña, tema, sesiones abiertas, eliminación de cuenta y ayuda editable.

**Independent Test**: el ciudadano cambia su foto, su domicilio (moviendo el punto) y el tema; cierra la sesión de otro dispositivo; elimina su cuenta y no puede volver a entrar. El admin edita una FAQ y el ciudadano la ve.

### Tests for User Story 8

- [X] T132 [P] [US8] Escribir `backend/tests/integration/me.test.js`: `PUT /me/password` con contraseña actual incorrecta da 422 y con la correcta crea una fila `password.change` en `audit_logs`; un chofer recibe 403 en `PUT /me/address`; `PUT /me/address` detecta la colonia o deja `null`; `DELETE /me/sessions/:id` revoca y emite `session:revoked`; `PUT /me/photo` rechaza archivos de más de 5 MB o de tipo no permitido
- [X] T133 [P] [US8] Escribir `backend/tests/integration/deleteAccount.test.js` (FR-056): contraseña incorrecta da 422. Con la correcta:
  - `full_name`, `phone`, `email`, `password_hash` y `photo_path` quedan en NULL y `status = 'deleted'`;
  - se borran `addresses`, `push_tokens` y `sessions` y el archivo de la foto;
  - `notification_logs` y `audit_logs` se conservan;
  - el login falla y el mismo correo puede registrarse de nuevo.
- [X] T133b [P] [US8] Escribir con modelos y servicios mockeados los tests unitarios de `meController` (photo, password, address, sessions y `DELETE /me`), `helpController` y `admin/helpAdminController`

### Implementation for User Story 8

- [X] T134 [P] [US8] Crear `backend/src/services/photoStorage/index.js` con el driver `disk` (`UPLOADS_DIR/photos/{userId}/{uuid}.webp`, `save`, `read`, `remove`) y la interfaz preparada para el driver `s3` (fase opcional)
- [X] T135 [US8] Ampliar `backend/src/controllers/meController.js` y `backend/src/routes/meRoutes.js` con:
  - `PATCH /me`;
  - `PUT /me/photo` (multer en memoria, máx. 5 MB, jpg/png/webp, sharp a 512 px WebP, borra la anterior) y `GET /me/photo`;
  - `PUT /me/password` (exige la actual; audita `password.change` en la misma transacción);
  - `PUT /me/address` `{addressText, location, coloniaId?}` (detecta la colonia con `coloniaModel.locate` si no viene);
  - `GET /me/sessions` y `DELETE /me/sessions/:id` (`emitters.disconnectSession`).
  Ampliar también `backend/src/models/addressModel.js` con `upsert`.
- [X] T136 [US8] Crear `backend/src/services/account/accountDeletionService.js` (`deleteAccount(userId, password)` en transacción según FR-056; auditoría `account.delete` sin datos personales; borra la foto después del commit) y conectarlo a `DELETE /me`
- [X] T137 [P] [US8] Crear `backend/src/controllers/helpController.js` y `backend/src/routes/helpRoutes.js` (`authenticate` + `requireRole('citizen')`; `GET /help/faqs` publicadas y ordenadas, `GET /help/contact`) y `backend/src/controllers/admin/helpAdminController.js` (CRUD de `/admin/faqs` y `PUT /admin/contactInfo`, auditados), montados en `routes/admin/index.js`
- [X] T138 [P] [US8] Crear `admin-web/src/pages/HelpContentPage.jsx` (lista de FAQs con orden, publicar/ocultar y formulario de datos de contacto)
- [X] T139 [US8] Crear `mobile/components/AddressEditor.jsx` (botón "Detectar mi dirección" con `expo-location` + `reverseGeocodeAsync`; `MapWebView` con `enablePinDrag` para mover el punto; campo de texto editable; guarda con `PUT /me/address` y muestra la colonia detectada)
- [X] T140 [US8] Crear `mobile/app/(citizen)/profile.jsx` ("Mi perfil": foto circular de 120 dp con botón de cámara de 48 dp (`expo-image-picker` y subida multipart), nombre, teléfono, correo y `AddressEditor`; sin el campo "Rol"; botón "Guardar cambios")
- [X] T141 [US8] Ampliar `mobile/app/(citizen)/(tabs)/account.jsx` y crear `mobile/app/(citizen)/change-password.jsx`, `mobile/app/(citizen)/sessions.jsx` y `mobile/app/(citizen)/delete-account.jsx`:
  - Cuenta: Mi perfil, Cambiar contraseña, Sesiones abiertas y Aviso de privacidad (`PrivacyNoticeModal`).
  - Preferencias: tema Claro/Oscuro/Sistema con `SegmentedControl` + `useThemePreference`, que se persiste con `PATCH /me/preferences`.
  - Sesión: Cerrar sesión y, al final, Eliminar cuenta en `danger`.
  - `sessions.jsx`: lista de dispositivos ("Este dispositivo" marcado) con "Cerrar sesión" y confirmación.
  - Eliminar cuenta con advertencia de lo que se borra y confirmación por contraseña.
- [X] T142 [P] [US8] Crear `mobile/app/(citizen)/(tabs)/help.jsx` (pestaña **Ayuda**: FAQs en acordeón con filas de ≥ 56 dp; botones "Llamar" con `Linking` `tel:` y "Escribir correo" con `mailto:`)
- [X] T143 [US8] Crear `mobile/hooks/useSessionRevoked.js` (escucha `session:revoked`; si coincide con la sesión local, borra los tokens y lleva al login con el mensaje "Tu sesión se cerró desde otro dispositivo"); montarlo en `mobile/app/_layout.jsx`

---

## Phase 11: User Story 9 - Gestión de usuarios (Priority: P3)

**Goal**: el administrador consulta usuarios, desactiva cuentas y cambia roles.

**Independent Test**: al desactivar `ciudadano@demo.local` en el panel, su app vuelve al login y ya no puede entrar.

- [X] T144 [P] [US9] Escribir `backend/tests/integration/adminUsers.test.js` (lista con filtros `role`/`status`/`q` y paginación; desactivar revoca las sesiones y el login da 401; cambiar el rol revoca las sesiones; crear un `admin`; no se puede desactivar a uno mismo)
- [X] T144b [P] [US9] Escribir `backend/tests/unit/controllers/admin/userAdminController.test.js` con modelos mockeados
- [X] T145 [US9] Crear `backend/src/controllers/admin/userAdminController.js`: `GET /admin/users`, `POST /admin/users` `{role: driver|admin, ...}` y `PATCH /admin/users/:id` `{fullName?, phone?, role?, status?}`. Al cambiar el rol o desactivar: `sessionModel.revokeAllForUser`, emite `session:revoked` y audita `user.disable`/`user.role_change`. Montarlo en `routes/admin/index.js`
- [X] T146 [US9] Crear `admin-web/src/pages/UsersPage.jsx` (tabla con filtros, acciones Desactivar/Activar y cambio de rol con confirmación, y botón para crear un administrador)

---

## Phase 12: Polish, demostración y calidad

**Purpose**: dejar la demo lista para presentar al municipio y cumplir la calidad que exige la constitución.

- [X] T147 [P] Crear `admin-web/src/pages/SettingsPage.jsx` y `backend/src/controllers/admin/settingsController.js` (`GET/PATCH /admin/settings`: `defaultAvgSpeedKmh`, versión y texto del aviso de privacidad; auditado) con su test `backend/tests/unit/controllers/admin/settingsController.test.js`
- [X] T148 [P] Crear `docs/guion-demo.md`, el guion de presentación paso a paso:
  1. verificar `DEMO_USER_PASSWORD` en `.env` y correr `npm run demo:reset`;
  2. panel en Monitoreo;
  3. ciudadano en Expo Go;
  4. `npm run simulate -- --speed 40 --interval 3`;
  5. aviso de 10 min y de entrada;
  6. `--pause-at 50 --pause-seconds 360` para "Sin señal";
  7. quitar y asignar el camión en vivo;
  8. chofer en modo avión;
  9. `--bad-key` para mostrar el rechazo.
  Incluir un plan B si falla el Wi-Fi (hotspot y video grabado).
- [X] T149 [P] Actualizar `README.md` en la raíz (requisitos gratuitos, instalación de MySQL local y Mailpit, `.env`, comandos y enlace a `quickstart.md` y `docs/guion-demo.md`) y `backend/README.md` (opciones del simulador)
- [X] T150 Verificar el rendimiento: correr `EXPLAIN` sobre las consultas de `positionModel`, `coloniaModel.locate`, `routeModel.findRoutesForColoniaOnWeekday` y `notificationLogModel.tryInsert` y confirmar que usan los índices; medir `/colonias/:id/live` con menos de 200 ms en local
- [X] T151 [P] Revisar la seguridad: no queda ningún SQL con template strings (`grep` de `` execute(` `` y `` ${ `` en `backend/src/models`); helmet; rate limits; `redact` del logger; ninguna coordenada de ciudadano en logs; `.env` fuera de git
- [ ] T152 [P] Revisar cada pantalla del inventario de la guía de diseño (plan.md), en tema claro y oscuro, en `mobile` y `admin-web`:
  - contraste según los tokens; táctiles ≥ 48 dp; `accessibilityLabel` en todos los botones de solo ícono;
  - letra del sistema al 200 % sin texto cortado;
  - recorrido completo con TalkBack (Android) y VoiceOver (iPhone);
  - "reducir movimiento";
  - que no quede ningún color hex fuera de `tokens.js` y `theme.css` (`grep -rn "#[0-9A-Fa-f]\{6\}"` en `mobile/app`, `mobile/components` y `admin-web/src/pages`).

  **Avance (2026-11-24)**: la revisión del código está completa: colores, contraste, táctiles, etiquetas, "reducir movimiento" y texto cortado, con 3 correcciones. Ver [docs/revision-accesibilidad.md](../../docs/revision-accesibilidad.md). Falta la parte en el celular: TalkBack, VoiceOver y letra al 200 %, con la lista de esa misma sección.

  **Avance (2026-11-30, cierre)**: se repitió la revisión del código con las pantallas nuevas y
  rediseñadas (Inicio del panel, `/privacidad`, login, menú lateral, inicio del ciudadano con mapa
  a pantalla completa, aviso de privacidad, respaldo GPS del chofer): ningún color hex fuera de
  los tokens (se agregaron `brand`, `brand-deep` y `on-brand`), contraste con pares de tokens ya
  verificados, etiquetas en los botones de solo ícono (menú, tema, Mapa/Satélite), animaciones
  con "reducir movimiento" (marcador del camión, tarjeta de llegada). Ver
  [docs/revision-accesibilidad.md](../../docs/revision-accesibilidad.md) §3. **Todo lo
  automatizable está hecho; queda solo la lista manual en el celular.**
- [X] T153 Correr `npm run lint` y `npm test -- --coverage` en las tres carpetas; corregir hasta quedar sin advertencias, con ≥ 70% en `backend/src/services` y sin archivos de más de 300 líneas
- [X] T154 [P] Crear `.github/workflows/ci.yml` (jobs `backend` con MySQL 8.4 como servicio, `mobile` y `admin-web`: `npm ci`, `lint`, `test`). Es gratuito y cumple la constitución §6
- [ ] T155 Ejecutar de punta a punta los escenarios 1–14 de `specs/001-garbage-truck-tracking/quickstart.md` en local con Expo Go y anotar los resultados en `docs/guion-demo.md`

  **Avance (2026-11-24)**: los 14 escenarios pasan contra la API real con el simulador, y los resultados están en `docs/guion-demo.md`. Falta confirmar en Expo Go lo que solo se ve en pantalla: los 7 puntos de la lista de esa sección.

  **Avance (2026-11-30, cierre)**: se agregaron los escenarios 15–20 (Google Maps, OsmAnd/Traccar,
  respaldo del celular, aviso de privacidad, descarga de datos, tablero) y todos pasan en las
  pruebas automáticas; resultados en `docs/guion-demo.md`. **Todo lo automatizable está hecho;
  queda la confirmación en el celular listada en esa sección.**

## Phase 12b: Cierre (Fase 5 PMI, 2026-11-30)

- [X] T167 Google Maps en el panel (Maps JavaScript API + terra-draw Google adapter) y en la app (Maps JavaScript API en el WebView), con `MAP_PROVIDER`, `GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_MAP_ID` y respaldo automático a MapLibre; `docs/google-maps.md`
- [X] T168 Ingesta GPS para producción: sin duplicados, reloj del dispositivo, límite por dispositivo + IP, protocolo OsmAnd/Traccar con llave, `truck:position` al chofer; `docs/conectar-gps.md`
- [X] T169 Respaldo con el GPS del celular del chofer (`POST /driver/me/positions`, migración 005 `truck_positions.source`)
- [X] T170 Revisión OWASP Top 10 y `npm audit fix` en las tres carpetas; `docs/seguridad.md`
- [X] T171 Aviso de privacidad integral y simplificado (LFPDPPP 2025) con responsable desde variables de entorno; aceptación por versión (`PUT /me/privacy`); "Descargar mis datos" (`GET /me/export`); página pública `/privacidad`; `docs/aviso-de-privacidad.md`
- [X] T172 Rediseño: panel (menú agrupado y responsivo, tema claro/oscuro, Inicio con indicadores, búsqueda y filtros) y app (mapa a pantalla completa con tarjeta inferior animada, login), nueva identidad (logo, ícono, splash, favicon)
- [X] T173 Railway: conexión MySQL por variables de Railway, `PORT`, migraciones al arrancar, `/healthz`, `CORS_ORIGINS`, `railway.json` de backend y panel; `docs/railway.md` (sin desplegar, por indicación del responsable)
- [X] T174 Documentos de cierre: `docs/cierre.md` y `docs/cierre-decisiones.md`; actualizar README, quickstart, guion de demo y RUNBOOK

---

## Phase 13 (OPCIONAL): Despliegue a producción

**Purpose**: solo si el municipio decide operar el sistema. Sigue [deployment.md](./deployment.md). **No es necesario para la presentación** y algunos pasos requieren servicios de pago (VM, BD administrada, cuenta de Apple; R2 pide tarjeta).

- [X] T156 [P] Crear `backend/Dockerfile` (multi-stage `node:24-slim`, `npm ci --omit=dev`, usuario no root, `HEALTHCHECK` a `/healthz`) y `backend/.dockerignore`
- [X] T157 [P] Implementar el driver `s3` en `backend/src/services/photoStorage/s3Driver.js` (`@aws-sdk/client-s3` con `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` y credenciales; compatible con Cloudflare R2) y agregar las variables `S3_*` a `config/env.js` como obligatorias cuando `STORAGE_DRIVER=s3`
- [X] T158 [P] Agregar `GET /readyz` (verifica la BD y que los *jobs* corrieron hace < 2 min) en `backend/src/controllers/systemController.js`, la opción `ssl` (`DB_SSL_CA`) en `backend/src/config/db.js` y `JWT_ACCESS_SECRET_PREVIOUS` documentado para rotación
- [X] T159 [P] Crear `deploy/docker-compose.prod.yml` (servicios `caddy` y `backend`, `restart: unless-stopped`, logs con `max-size: 50m` y `max-file: 5`, `env_file: .env.production`), `deploy/Caddyfile` (`api.<dominio>` → backend; `panel.<dominio>` → SPA con `try_files` + `/api/*` y `/socket.io/*` → backend; HSTS; página `/privacidad`) y `deploy/web.Dockerfile`
- [X] T160 [P] Crear `deploy/.env.production.example` con todas las variables de deployment.md §9, sin valores reales
- [X] T161 [P] Crear `deploy/scripts/backup-db.sh` (`mysqldump --single-transaction --routines --triggers` excluyendo los datos de `truck_positions`, gzip, `age`, `rclone` a R2 y heartbeat), `deploy/scripts/restore-db.sh`, `deploy/systemd/backup-db.service` y `deploy/systemd/backup-db.timer` (02:30)
- [X] T162 [P] Crear `deploy/scripts/smoke.sh` según deployment.md §7
- [X] T163 Crear `.github/workflows/deploy.yml` (`needs: ci`; build y push a GHCR con el SHA; despliegue SSH a staging con migración + `up -d` + smoke; producción con environment y aprobación manual; rollback por SHA)
- [X] T164 [P] Crear `mobile/eas.json` (perfiles `preview` y `production` con `EXPO_PUBLIC_API_URL`) y documentar en `deploy/RUNBOOK.md` las credenciales FCM/APNs con `eas credentials` y el cambio a `PUSH_DRIVER=expo`
- [X] T165 Crear `deploy/RUNBOOK.md` (provisionar la VM y el firewall; crear la BD administrada con usuarios `app_user`/`migrator`/`backup_user` y `sql_require_primary_key`; DNS con A/AAAA/CAA y SPF/DKIM/DMARC de Brevo; primer despliegue; rollback; restauración trimestral; rotación de secretos)
- [X] T166 ~~Desplegar a staging, correr `smoke.sh` y los escenarios de quickstart con un build `preview`, y hacer un simulacro de restauración antes de producción~~ — **No aplica** (2026-10-27): el sistema se usa solo en local y no se va a desplegar

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)** → **Foundational (2)** → historias.
- **Foundational** bloquea todas las historias.
- **US3 (3)** → **US1 (4)**: US1 se conecta al `positionPipeline` y usa el simulador.
- **US2 (5)**: depende solo de Foundational. Puede ir en paralelo con US3/US1; sus tareas T086 (emitir a rooms) y T085 (`progressTracker.reset`) usan los módulos de US1, así que conviene terminarla después de T065 y T070.
- **US4 (6)**: depende de Foundational; T106 (preferencias) lo usan US5, US6 y US8. `GET /me` está en Foundational (T031c) porque lo usan T039 y US1.
- **US5 (7)**: depende de US4 (T106). Sus datos vienen del seed o de US2.
- **US6 (8)**: depende de US1 (pipeline de ETA) y de US4 (T106).
- **US7 (9)**: depende de US1 (T068 `nextServiceService`).
- **US8 (10)**: depende de US4 y de US6 (amplía `(tabs)/account.jsx`).
- **US9 (11)**: depende de Foundational.
- **Polish (12)**: al terminar las historias deseadas.
- **Producción (13, opcional)**: al terminar Polish.

### Within Each User Story

Tests primero (deben fallar) → models → services → controllers/routes → UI → integración.

### Parallel Opportunities

- Setup: T003, T004, T005, T006, T007, T008 y T008b en paralelo después de T001 y T002.
- Foundational: las migraciones T013–T016, más T017, T018, T021, T022 y T023; el móvil (T037–T039d) y la web (T041, T041b, T042) en paralelo con el backend.
- Una vez terminado Foundational, una persona puede hacer US3 → US1 mientras otra hace el panel US2 y una tercera US4.

---

## Parallel Example: User Story 1

```bash
# Tests en paralelo:
Task: "T058 etaCalculator.test.js"   Task: "T059 progressTracker/liveSnapshot tests"
Task: "T060 coloniasLive.test.js"    Task: "T061 mobile etaFormat.test.js"

# Modelos en paralelo:
Task: "T062 coloniaModel.js"  Task: "T063 routeModel/assignmentModel/addressModel"  Task: "T064 visitModel.js"

# UI móvil en paralelo (después de T073):
Task: "T074 EtaCard.jsx"  Task: "T075 ColoniaSearch.jsx"  Task: "T071 etaFormat.js"
```

## Parallel Example: User Story 2

```bash
Task: "T081 truckModel/gpsDeviceModel"  Task: "T082 coloniaModel admin"
Task: "T083 routeModel/assignmentModel"  Task: "T084 shiftModel"
Task: "T094 TrucksPage"  Task: "T095 DriversPage"  Task: "T096 ZoneEditor/ColoniasPage"
```

---

## Implementation Strategy

### MVP para la presentación (lo mínimo que debe funcionar)

1. Phase 1 + Phase 2 (MySQL local, seed, login, mapa en Expo Go).
2. Phase 3 (US3): GPS + **simulador**.
3. Phase 4 (US1): el camión se mueve en el mapa con su tiempo estimado.
4. **PARAR Y VALIDAR**: `npm run simulate` + Expo Go = demo funcional.

### Demo completa sugerida

5. Phase 5 (US2): el panel para mostrar al municipio cómo se administra.
6. Phase 6–8 (US4, US5, US6): registro, sección del chofer y avisos de llegada.
7. Phase 9–11 (US7, US8, US9) según el tiempo disponible.
8. Phase 12: guion de demo, lint, tests y escenarios de quickstart.

### Después de la presentación

9. Phase 13 (opcional) solo si el municipio quiere operar el sistema.

---

## Notes

- [P] = archivos distintos y sin dependencias pendientes. [USn] = trazabilidad con spec.md.
- Hacer commit después de cada tarea o grupo lógico; validar cada checkpoint antes de seguir.
- Expo Go solo abre proyectos de su SDK: si Expo Go se actualiza en las tiendas antes de la presentación, actualizar el SDK con `npx expo install expo@latest --fix`, o llevar instalado el Expo Go correcto.
- En Expo Go no hay push remotas en Android; los avisos llegan con `PUSH_DRIVER=socket` (notificación local) y los recordatorios del chofer son locales: ambos funcionan sin cuentas.

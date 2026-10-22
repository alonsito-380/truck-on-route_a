# Implementation Plan: Monitoreo en tiempo real de camiones de recolección

**Branch**: `001-garbage-truck-tracking` | **Date**: 2026-10-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-garbage-truck-tracking/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Sistema de seguimiento en tiempo real de camiones de recolección: los dispositivos GPS envían
posiciones a un endpoint dedicado del backend; el backend calcula el progreso del camión sobre
el recorrido dibujado de la ruta y el tiempo estimado a cada colonia y domicilio, y lo difunde por
Socket.IO a la app móvil (ciudadanos y choferes) y al panel web del administrador. Un solo
repositorio con `/backend` (Node.js + Express + `mysql2/promise`, SQL nativo), `/mobile` (Expo +
Expo Router + NativeWind) y `/admin-web` (Vite + React Router + Tailwind). Por indicación del
usuario se usan servicios gratuitos: MapLibre + teselas OpenFreeMap para mapas, Brevo (plan
gratuito, SMTP) para correo y Expo Push Service + notificaciones locales para avisos. Detalle en
[research.md](./research.md).

**Local sin pagos** ([research.md R15b](./research.md#r15b-desarrollo-y-presentación-en-local-sin-pagos)):
el desarrollo y las presentaciones no requieren servicios de pago, tarjeta ni cuentas: MySQL y
Mailpit locales, OpenFreeMap sin API key, GPS simulado, fotos en disco y avisos al ciudadano como
notificaciones locales (`PUSH_DRIVER=socket`).

**Producción** ([deployment.md](./deployment.md)): VM Linux con Docker Compose (Caddy con HTTPS
automático de Let's Encrypt + backend en una sola instancia), MySQL administrado con TLS y
respaldos en dos capas (proveedor con PITR + `mysqldump` cifrado diario en Cloudflare R2), fotos
en R2, entornos de staging y producción, despliegue por GitHub Actions con aprobación manual, y
variables de entorno validadas al arrancar.

## Technical Context

**Language/Version**: JavaScript (ES2023, ESM) en Node.js 24 LTS (backend); React 19 + Expo SDK
estable más reciente (móvil); React 19 + Vite (web)

**Primary Dependencies**: Express 5, `mysql2/promise`, Socket.IO 4, `jsonwebtoken`, `bcrypt`,
`zod`, `helmet`, `express-rate-limit`, `nodemailer`, `expo-server-sdk`, `@turf/*`, `multer`,
`sharp`, `@aws-sdk/client-s3`, `pino`, `date-fns` + `@date-fns/tz` · Móvil (todo compatible con
Expo Go): Expo Router, NativeWind, `react-native-webview` + `maplibre-gl` (mapa en WebView),
`expo-location`, `expo-notifications`, `expo-secure-store`, `expo-sqlite`, `socket.io-client`,
TanStack Query, Zustand · Web: React Router 7 (SPA), Tailwind CSS 4, `maplibre-gl`, `terra-draw`,
`socket.io-client`, TanStack Query, Zustand

**Storage**: MySQL 8.4 LTS (InnoDB, tipos espaciales SRID 4326), administrado en la nube en
producción (8.0 aceptable si el proveedor no ofrece 8.4); fotos en Cloudflare R2 (S3) en
producción y en disco en desarrollo; en el celular del chofer `expo-sqlite` (datos offline) y `expo-secure-store`
(tokens)

**Testing**: Jest + Supertest (backend, unit + integración con MySQL en Docker); `jest-expo` +
React Native Testing Library (móvil); Vitest + React Testing Library (web); ESLint + Prettier

**Target Platform**: **Prioridad: demo local** (proyecto escolar a presentar al municipio):
backend en la PC con MySQL local, app en **Expo Go** (Android/iPhone) y simulador de GPS ·
Opcional: VM Ubuntu con Docker detrás de Caddy con HTTPS y builds de tienda con EAS
([deployment.md](./deployment.md)) · navegadores de escritorio modernos para el panel

**Project Type**: Mobile app + web SPA + API REST/WebSocket (monorepo con tres proyectos
independientes)

**Performance Goals**: Posición visible en app/panel < 5 s p95 (SC-001); snapshot del mapa
< 5 s al abrir (SC-002); endpoints < 200 ms en condiciones normales (constitución §3); ~15
posiciones/s y ~5 000 sockets concurrentes (supuesto R17)

**Constraints**: Sin ORM; SQL parametrizado; sin polling para el mapa; ubicación solo del GPS del
camión; sin historial de ubicación del ciudadano; datos del chofer disponibles offline;
posiciones retenidas 30 días; una zona horaria (`APP_TIMEZONE`); textos en español, código en
inglés; archivos ≤ 300 líneas; dependencias con licencia permisiva; servicios externos
gratuitos; producción solo por HTTPS/WSS; RPO ≤ 24 h, RTO ≤ 4 h; una sola instancia de backend
(Socket.IO + jobs en proceso)

**Scale/Scope**: ~150 camiones, ~500 colonias, ~100 000 ciudadanos (supuesto R17); 9 historias,
57 FR; ~20 pantallas móviles, ~15 páginas del panel

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Principio (constitución) | Diseño | Estado |
|---|---|---|---|
| 1 | §1 Tres partes en un repo: `/backend` Express, `/mobile` Expo, `/admin-web` Vite + React Router | Estructura abajo | ✅ |
| 2 | §1 Tailwind (web) / NativeWind (móvil); sin Bootstrap ni estilos en línea | Sí; versión de NativeWind según R1 | ✅ (ver Complexity Tracking #3) |
| 3 | §1 MySQL + `mysql2/promise`, sin ORM, SQL con `?` | `/backend/src/models` con `pool.execute(sql, params)`; migraciones `.sql` planas | ✅ |
| 4 | §1 Tiempo real con Socket.IO, sin polling | [socket-events.md](./contracts/socket-events.md); el *job* "Sin señal" es interno del servidor | ✅ |
| 5 | §1 Endpoint GPS dedicado, id + llave por dispositivo, rechazo de no registrados | [gps-ingest.md](./contracts/gps-ingest.md) | ✅ |
| 6 | §1 Push con Expo Notifications | Expo Push (ciudadano) + locales (chofer) | ✅ |
| 7 | §1 Mapas con licencia permisiva | `maplibre-gl` (BSD-3) en web y en WebView móvil, `react-native-webview` (MIT), `terra-draw` (MIT) | ✅ (ver #2) |
| 8 | §1 Últimas versiones estables/LTS, sin Beta | R1 | ✅ |
| 9 | §2 JWT; web cookies `httpOnly/secure/strict`; móvil SecureStore + Bearer; nunca AsyncStorage para tokens | R12 | ✅ |
| 10 | §2 RBAC `citizen/driver/admin` con middlewares | `authenticate` + `requireRole` por router | ✅ |
| 11 | §2 bcrypt ≥ 10 rondas; secretos solo por `dotenv` | 12 rondas; `.env.example` sin valores reales | ✅ (ver #4) |
| 12 | §2 / §5 Ubicación del ciudadano solo para centrar/detectar; permiso "mientras se usa" con explicación | `/colonias/locate` no persiste; `requestForegroundPermissionsAsync` | ✅ |
| 13 | §3 < 200 ms, índices (posiciones por camión y fecha), pool de conexiones | `INDEX(truck_id, recorded_at)`, `SPATIAL INDEX(zone)`, `mysql.createPool` único | ✅ |
| 14 | §4 Nomenclatura y código en inglés; carpetas requeridas | Ver estructura | ✅ (ver #1) |
| 15 | §4 ESLint + Prettier sin advertencias; ≤ 300 líneas por archivo | Configurado en las tres carpetas y en CI | ✅ |
| 16 | §5 LFPDPPP; aviso de privacidad en registro | `privacy_accepted_at/version`; eliminación de cuenta (FR-056) | ✅ |
| 17 | §5 Licencias npm permisivas | Dependencias directas revisadas en R2–R16 | ✅ (ver #2) |
| 18 | §5 `audit_logs` con usuario, acción, fecha | Inserción en la misma transacción | ✅ |
| 19 | §6 ≥ 70% en lógica de negocio; unit de controladores con DB mockeada; integración incluyendo GPS | R15 | ✅ |
| 20 | §6 CI con lint + tests antes de desplegar | `.github/workflows/ci.yml` | ✅ |
| 21 | Descartes: sin Next.js, Flutter/nativo, Redux, celular del chofer como GPS | Ninguno se usa | ✅ |
| 22 | §2 Secretos solo por variables de entorno (producción) | `.env.production` (600) en el servidor, GitHub Environments, validación con `zod` al arrancar; `EXPO_PUBLIC_*`/`VITE_*` sin secretos ([deployment.md §9](./deployment.md#9-variables-de-entorno-de-producción)) | ✅ |
| 23 | §2 Cookies `secure` | Solo HTTPS (Caddy + HSTS); `trust proxy` en Express | ✅ |
| 24 | §3 Pool de conexiones | `DB_POOL_LIMIT` por debajo del máximo del plan administrado; `pool.end()` en el apagado | ✅ |
| 25 | §5 LFPDPPP | Aviso de privacidad con encargados (hosting, R2, Brevo, Expo), transferencias y retención de respaldos; revisión legal pendiente (deployment.md §8) | ✅ (acción legal) |
| 26 | §6 CI/CD: lint y tests antes de desplegar | `deploy.yml` depende de `ci.yml`; staging → aprobación → producción | ✅ |

**Resultado pre-Phase 0**: PASA (sin violaciones; 5 interpretaciones documentadas abajo).
**Re-check post-Phase 1** (incluye el diseño de producción): PASA. El modelo de datos usa
`snake_case`, índices requeridos y `audit_logs`; los contratos usan JWT/RBAC y el endpoint GPS
dedicado; no se introdujo ningún ORM, SSR, Redux ni polling. Las piezas de producción (Docker,
Caddy, scripts de respaldo) son infraestructura, no un cuarto proyecto, y las nuevas
dependencias npm (`@aws-sdk/client-s3` Apache-2.0, `pino` MIT) son permisivas.

## Project Structure

### Documentation (this feature)

```text
specs/001-garbage-truck-tracking/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── deployment.md        # Producción: servidor, MySQL, respaldos, HTTPS, variables
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── rest-api.md
│   ├── socket-events.md
│   └── gps-ingest.md
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
docker-compose.yml           # mysql:8.4 + mailpit (desarrollo)
docker-compose.test.yml      # mysql para pruebas de integración
.github/workflows/
├── ci.yml                   # lint + test por carpeta
└── deploy.yml               # build imágenes → GHCR → staging → (aprobación) → producción

deploy/
├── docker-compose.prod.yml  # caddy + backend (mismo archivo para staging y producción)
├── Caddyfile                # api.<dominio>, panel.<dominio> (SPA + /api + /socket.io), HSTS
├── web.Dockerfile           # caddy + admin-web/dist + página /privacidad
├── scripts/                 # backup-db.sh, restore-db.sh, smoke.sh
├── systemd/                 # backup-db.service / backup-db.timer
├── .env.production.example  # nombres de variables, sin valores
└── RUNBOOK.md               # despliegue, rollback, restauración, rotación de secretos

backend/
├── Dockerfile               # multi-stage node:24-slim, usuario no root, HEALTHCHECK
├── db/
│   ├── migrations/          # 001_init.sql, ... (SQL plano, aplicado por scripts/migrate.js)
│   └── seeds/
├── scripts/                 # migrate.js, seed.js, simulate-gps.js
├── src/
│   ├── config/              # db.js (createPool), env.js (dotenv + validación), constants.js
│   ├── models/              # SQL puro por tabla: userModel.js, truckModel.js, positionModel.js, ...
│   ├── services/            # lógica de negocio: eta/, notifications/, signal/, auth/, mail/, photoStorage/
│   ├── controllers/         # authController.js, meController.js, gpsController.js, admin/...
│   ├── routes/              # authRoutes.js, gpsRoutes.js, coloniaRoutes.js, driverRoutes.js, admin/...
│   ├── middlewares/         # authenticate.js, requireRole.js, deviceAuth.js, validate.js, errorHandler.js
│   ├── sockets/             # index.js (auth handshake), rooms.js, emitters.js
│   ├── jobs/                # signalWatcher.js (30 s), positionsPurge.js (diario)
│   ├── utils/               # geo.js, time.js
│   ├── app.js               # Express app (sin listen)
│   └── server.js            # http server + Socket.IO + jobs
└── tests/
    ├── unit/                # controllers (models mockeados), services/eta, services/notifications
    └── integration/         # auth, gps ingest, admin assignments, colonias live

mobile/
├── app/                     # Expo Router
│   ├── (auth)/              # login, register, forgot-password
│   ├── (citizen)/           # map, calendar, profile, settings, help
│   └── (driver)/            # home, schedule, settings
├── assets/map/              # map.html + maplibre-gl.js/.css locales (cargados en la WebView)
├── components/              # MapWebView, TruckMap, EtaCard, ColoniaSearch, ...
├── hooks/                   # useSocket, useColoniaLive, useDriverOffline, ...
├── services/                # api.js, socket.js, authStorage.js (SecureStore), offlineStore.js (SQLite), reminders.js
├── stores/                  # Zustand: session, preferences
├── eas.json                 # perfiles development / preview (staging) / production
└── __tests__/

admin-web/
├── src/
│   ├── pages/               # Login, Monitor, Trucks, Drivers, Users, Colonias, Routes, Schedules, Help, Audit, Settings
│   ├── components/          # MapView, ZoneEditor, RouteEditor, DataTable, ...
│   ├── hooks/               # useSocket, useMonitorTrucks, ...
│   ├── services/            # api.js (fetch con credentials), socket.js
│   └── main.jsx / router.jsx
└── tests/
```

**Structure Decision**: Monorepo con tres proyectos independientes (`/backend`, `/mobile`,
`/admin-web`), cada uno con su `package.json`, lint y tests; sin paquete compartido (los
contratos en `contracts/` son la fuente común). El backend respeta las carpetas obligatorias de
la constitución y agrega `services/`, `jobs/` y `utils/` (ver Complexity Tracking #1). `deploy/`
contiene solo infraestructura de producción ([deployment.md](./deployment.md)).

**Notas de diseño clave**

- *Horario semanal vs. asignación*: `route_schedules` es la fuente única de días/horarios (la ven
  ciudadanos y choferes, FR-051); `driver_shifts` planifica chofer y camión por día;
  `route_assignments` es la asignación **vigente** que activa al chofer y hace visible el camión
  (FR-040, FR-052).
- *Flujo de una posición*: ver [gps-ingest.md](./contracts/gps-ingest.md#post-apiv1gpspositions).
- *ETA*: referenciado lineal sobre el recorrido (R6); lógica pura en `services/eta`, cubierta por
  pruebas unitarias con recorridos sintéticos.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No hay violaciones. Se documentan cuatro interpretaciones de la constitución que conviene que el
equipo confirme:

| # | Punto | Por qué se necesita | Alternativa más simple rechazada porque |
|---|---|---|---|
| 1 | Carpetas extra en backend (`services/`, `jobs/`, `utils/`) además de las obligatorias | Separar ETA, avisos y *jobs* de los controladores mantiene archivos ≤ 300 líneas y permite cobertura ≥ 70% sin HTTP | Meter la lógica en controladores o modelos los vuelve gigantes y mezcla SQL con lógica |
| 2 | Licencias BSD-3 (`maplibre-gl`), MIT-0 (`nodemailer`) e ISC además de MIT/Apache-2.0 | Son licencias permisivas; no existe librería de mapas web madura MIT/Apache sin proveedor propietario. Se interpreta "(MIT, Apache 2.0)" como ejemplos de licencias permisivas, aplicado a dependencias directas (las transitivas ISC/BSD son inevitables en npm) | Google Maps/Mapbox: licencias propietarias y de pago |
| 3 | Posible diferencia de versión de Tailwind entre web (4.x) y móvil (3.4 vía NativeWind 4) | NativeWind 5 (Tailwind 4) solo se usa si ya es estable; la constitución prohíbe Beta | Forzar Tailwind 4 en móvil exigiría una versión preliminar de NativeWind |
| 4 | Llaves GPS: el *pepper* vive en `.env`; las llaves por dispositivo se generan en ejecución y se guardan hasheadas | Las llaves individuales se crean desde el panel y no pueden estar en variables de entorno | Una variable de entorno por camión no escala y requiere redeploy por alta |
| 5 | MySQL 8.0 en lugar de 8.4 si el proveedor administrado aún no ofrece 8.4 | La constitución pide LTS; un servicio administrado con respaldos/PITR pesa más en producción que la versión menor, y el diseño solo usa funciones disponibles desde 8.0 | Autoadministrar MySQL 8.4 en la VM pierde PITR y concentra la operación en el equipo |

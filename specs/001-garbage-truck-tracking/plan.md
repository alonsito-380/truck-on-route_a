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
TanStack Query, Zustand, `expo-font` + `@expo-google-fonts/atkinson-hyperlegible` · Web: React
Router 7 (SPA), Tailwind CSS 4, `maplibre-gl`, `terra-draw`, `socket.io-client`, TanStack Query,
Zustand, `@fontsource/atkinson-hyperlegible`, `react-icons` (solo `md`) · Diseño: [Guía de diseño](#guía-de-diseño-ui)

**Storage**: MySQL **8.4 LTS** (InnoDB, tipos espaciales SRID 4326) en local (instalado en la PC,
sin Docker) y en producción (administrado en la nube); fotos en Cloudflare R2 (S3) en
producción y en disco en desarrollo; en el celular del chofer `expo-sqlite` (datos offline) y `expo-secure-store`
(tokens)

**Testing**: Vitest + Supertest (backend, unit + integración contra la BD `recoleccion_test` del MySQL local); `jest-expo` +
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
| 11 | §2 bcrypt ≥ 10 rondas; secretos solo por `dotenv` | 12 rondas; `.env.example` sin valores reales; llaves GPS hasheadas con *pepper* de `.env` (§2 enmendada) | ✅ |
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
| 27 | §5 Excepción SIL OFL 1.1 solo para fuentes | Atkinson Hyperlegible (OFL 1.1) por `@expo-google-fonts/atkinson-hyperlegible` (código MIT) y `@fontsource/atkinson-hyperlegible` (OFL 1.1); ninguna otra dependencia usa OFL | ✅ |
| 28 | §1 Estilos solo con Tailwind/NativeWind | Los colores de la [Guía de diseño](#guía-de-diseño-ui) son variables CSS consumidas por clases; el único lugar con valores en JS es el HTML del mapa (WebView), que no es un componente React | ✅ |

**Resultado pre-Phase 0**: PASA (sin violaciones; 2 interpretaciones y 2 puntos ya cubiertos por enmiendas, documentados abajo).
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
│   ├── (citizen)/           # Stack: profile, change-password, sessions, delete-account
│   │   └── (tabs)/          # Mapa (index), Calendario (calendar), Ayuda (help), Mi cuenta (account)
│   └── (driver)/            # Tabs: Hoy (index), Mi horario (schedule), Ajustes (settings)
├── assets/map/              # map.html + maplibre-gl.js/.css locales (cargados en la WebView)
├── assets/images/           # icon, adaptive-icon, splash-icon, logo-mark (de docs/diseno)
├── theme/                   # tokens.js (colores claro/oscuro de la guía de diseño)
├── components/ui/           # AppButton, TextField, Card, ListRow, StatusBadge, EmptyState, ...
├── components/              # MapWebView, TruckMap, EtaCard, ColoniaSearch, ...
├── hooks/                   # useSocket, useColoniaLive, useDriverOffline, ...
├── services/                # api.js, socket.js, authStorage.js (SecureStore), offlineStore.js (SQLite), reminders.js
├── stores/                  # Zustand: session, preferences
├── eas.json                 # perfiles development / preview (staging) / production
└── __tests__/

admin-web/
├── src/
│   ├── pages/               # Login, Monitor, Trucks, Drivers, Users, Colonias, Routes, Schedules, Help, Audit, Settings
│   ├── theme.css            # tokens de la guía de diseño (@theme de Tailwind 4, claro/oscuro)
│   ├── components/          # ui/ (Button, Badge, ...), MapView, ZoneEditor, RouteEditor, DataTable, ...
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

## Guía de diseño (UI)

Aplica a la app móvil (ciudadano y chofer) y al panel web. Toma como **inspiración** la app
anterior del usuario en Android Studio (capturas en `docs/diseno/`): se conservan el logo, el verde,
las tarjetas redondeadas, los campos con ícono, la barra inferior y la Configuración por secciones.
Se cambian la letra, los contrastes, la navegación y las funciones que el spec no incluye. Objetivo:
que **cualquier ciudadano** la use sin ayuda, incluidas personas mayores o con baja visión.

### Identidad

- **Logo completo** (`docs/diseno/WhatsApp Image 2026-10-22 at 22.14.13.jpeg`, 1254 × 1254): ícono
  de la app, *splash* y favicon del panel. Es muy detallado, así que **no** se usa por debajo de 64 px.
- **Marca simplificada** (`logo-mark`): camión blanco dentro de un círculo verde `primary`, como en las
  capturas de login y registro. Se usa en login, registro, cabecera del panel y pantallas vacías.
- Nombre visible: **Truck On Route**. Subtítulo del login: "Tu ruta de recolección".
- **Un solo color de marca: verde.** El morado de las capturas se elimina.

### Colores (tokens)

Estos valores son la fuente única. Se definen como variables CSS en `mobile/global.css` (vía
`mobile/theme/tokens.js`) y en `admin-web/src/theme.css`, y se usan con clases (`bg-primary`,
`text-on-surface`, ...). Contrastes verificados según WCAG 2.2 AA (texto ≥ 4.5:1; gráficos y bordes
de controles ≥ 3:1).

| Token | Claro | Oscuro | Uso | Contraste |
|---|---|---|---|---|
| `primary` | `#0B6E35` | `#5BD68A` | Botón principal, pestaña activa, enlaces, camión "En ruta" | 6.4:1 sobre blanco · 10.1:1 sobre fondo oscuro |
| `on-primary` | `#FFFFFF` | `#00391A` | Texto sobre `primary` | 6.4:1 · 7.1:1 |
| `primary-container` | `#DDF3E4` | `#12512B` | Fondo de la pestaña activa, círculos de íconos, chips | — |
| `on-primary-container` | `#0B3D1F` | `#C8F0D5` | Texto e íconos sobre `primary-container` | 10.6:1 · 7.5:1 |
| `accent` | `#0BA84A` | `#5BD68A` | **Solo gráficos**: recorrido en el mapa, adornos (nunca texto en claro) | 3.1:1 · 9.0:1 |
| `background` | `#F4F6F4` | `#101411` | Fondo de pantalla | — |
| `surface` | `#FFFFFF` | `#1A201C` | Tarjetas, barra inferior, campos | — |
| `surface-variant` | `#EEF1EE` | `#242B26` | Botón secundario, filas alternas en tablas | — |
| `on-surface` | `#1A1C1A` | `#E6EBE7` | Texto principal | 15.8:1 · 15.4:1 |
| `on-surface-variant` | `#4A524C` | `#B4BDB6` | Texto secundario (subtítulos y descripciones) | 8.1:1 · 8.6:1 |
| `outline` | `#7A847C` | `#8A948C` | Borde de campos y controles | 3.9:1 · 5.3:1 |
| `divider` | `#DDE2DE` | `#2E3630` | Separadores decorativos | — |
| `warning` / `warning-container` | `#7A4A00` / `#FFF0D6` | `#FFB95C` / `#4A3000` | "Sin señal", "El tiempo puede no ser exacto", sin conexión | 6.7:1 · 7.2:1 |
| `danger` / `danger-container` | `#B3261E` / `#F9DEDC` | `#F2B8B5` / `#8C1D18` | Errores, Eliminar cuenta, Cerrar sesión de otro dispositivo | 6.5:1 · 5.3:1 |
| `neutral` | `#5F6660` | `#A3ACA5` | "Fuera de servicio", "Inactivo", "Ya pasó" | 5.9:1 · 7.1:1 |

**Estados del camión.** Siempre se muestran con **ícono + texto + color**, nunca solo con color:

| Estado | Color | Ícono | Texto |
|---|---|---|---|
| En ruta | `primary` | camión | "En ruta" |
| Sin señal | `warning` | señal tachada | "Sin señal · hace X min" |
| Fuera de servicio | `neutral` | llave inglesa | "Fuera de servicio" |
| Ya pasó por tu colonia | `neutral` | palomita | "El camión ya pasó por tu colonia hoy a las HH:MM" |
| Sin camión asignado | `neutral` | camión tachado | "Aún no hay un camión asignado a tu colonia" |

**Mapa.** En tema claro usa `mapStyleUrl` (OpenFreeMap *liberty*); en oscuro, `mapStyleDarkUrl`
(OpenFreeMap *dark*). Los dos llegan en `/config/public`. Sobre el mapa: recorrido en `accent`
de 5 px, zona de la colonia con `primary` al 15 % y borde al 60 %, camión como círculo de 40 px con
borde blanco y el color de su estado, y domicilio como pin `on-surface`.

### Tipografía

- **Atkinson Hyperlegible** (Regular 400 y Bold 700; licencia SIL OFL 1.1, permitida por la
  constitución §5 solo para fuentes). Respaldo: la fuente del sistema.
- Móvil: se **respeta el tamaño de letra del sistema** (`allowFontScaling`). Las pantallas se revisan
  al 200 %: el texto se acomoda en varias líneas en vez de cortarse, y solo las etiquetas de las
  pestañas se limitan con `maxFontSizeMultiplier={1.5}`.

| Estilo | Móvil (px / interlineado) | Panel (px) | Uso |
|---|---|---|---|
| `display` | 34 / 40, Bold | 32 | Número del ETA ("12 minutos") |
| `title` | 26 / 32, Bold | 24 | Título de pantalla |
| `heading` | 20 / 26, Bold | 18 | Título de tarjeta o sección |
| `body` | 18 / 26, Regular | 16 | Texto general (mínimo 17 en móvil) |
| `label` | 18 / 24, Bold | 15 | Botones y etiquetas de campos |
| `caption` | 15 / 20, Regular | 14 | Ayudas y "hace X min" (nunca menos de 14) |

### Tamaños, forma y espaciado

- Cualquier elemento táctil mide **≥ 48 × 48 dp**. Botón principal e inputs: **56 dp** de alto y
  ancho completo en móvil.
- Radios: tarjetas 20, botones y campos 14, chips e insignias redondeados completos.
- Espaciado en escala de 4 (4, 8, 12, 16, 24, 32). Margen lateral de pantalla: 20 dp. Entre tarjetas: 16.
- Sombras suaves solo en tema claro; en oscuro las tarjetas se distinguen por el color de `surface`.
- Íconos de 24 dp: `MaterialIcons` de `@expo/vector-icons` (paquete MIT; íconos Material con
  licencia Apache-2.0), incluido en Expo. En el panel, los mismos íconos con `react-icons/md` (paquete
  MIT; solo ese conjunto). En listas van dentro de un
  círculo `primary-container` de 48 dp, como en la Configuración de las capturas.

### Reglas de accesibilidad y escritura

1. Los campos llevan **etiqueta visible arriba**: el *placeholder* no sustituye a la etiqueta
   (en las capturas sí lo hacía). El error aparece debajo, en `danger`, con ícono.
2. Las contraseñas tienen un botón "Mostrar" de 48 dp.
3. Todo botón de solo ícono lleva `accessibilityLabel` en español y `accessibilityRole`.
4. El ETA se anuncia a lectores de pantalla con `accessibilityLiveRegion="polite"`, **como máximo
   una vez por minuto**.
5. Con "reducir movimiento" activado, el camión salta de posición sin animar.
6. Ninguna acción depende solo de un gesto: todo lo que se arrastra o desliza tiene también un botón.
7. Las acciones destructivas (eliminar cuenta, cerrar sesión de otro dispositivo, desactivar un
   usuario en el panel) piden confirmación y usan `danger`.
8. Textos: español, trato de "tú", frases cortas y botones con verbo ("Crear cuenta", "Guardar
   cambios"). Los textos exactos del spec (FR-017, FR-024, FR-025, ...) no se modifican.
9. Estados de carga, vacío, error y sin conexión en todas las pantallas con datos. La pantalla vacía
   lleva ícono, título y una acción, como "Aún no tienes reportes" de las capturas.

### Temas

- Claro, Oscuro y **Sistema** (predeterminado), elegidos con un control segmentado de tres opciones
  en Mi cuenta (FR-036). La elección se guarda en `PATCH /me/preferences` y se aplica con
  `colorScheme.set` de NativeWind.
- El chofer sigue el tema del sistema. El panel web sigue el tema del sistema con
  `prefers-color-scheme`.
- El *splash* usa `background` de cada tema y la marca centrada.

### Navegación

**Ciudadano**: barra inferior con 4 pestañas (ícono + texto siempre visibles; la activa con
`primary-container`). Sin menú lateral.

| Pestaña | Contenido | Pantallas que se abren desde aquí |
|---|---|---|
| **Mapa** | Saludo corto, colonia actual, buscador, mapa grande y panel de estado y ETA | Resultados de búsqueda; aviso de ubicación |
| **Calendario** | Semana de recolección de la colonia, con buscador para otra colonia | — |
| **Ayuda** | Preguntas frecuentes (acordeón) y contacto (Llamar / Escribir correo) | — |
| **Mi cuenta** | Foto y nombre. Secciones "Cuenta", "Preferencias" y "Sesión", con el diseño de la Configuración de las capturas. Aquí se activan los avisos (FR-030) y se elimina la cuenta (FR-056) | Mi perfil, Cambiar contraseña, Sesiones abiertas, Aviso de privacidad, Eliminar cuenta |

**Chofer**: barra inferior con **Hoy · Mi horario · Ajustes**. La pestaña "Mi horario" abre la
pantalla titulada "Mi horario semanal" (US5).

**Administrador en móvil**: una sola pantalla, "Usa el panel web para administrar", con la marca y
el botón Cerrar sesión.

**Panel web**: menú lateral fijo a la izquierda con la marca (Monitoreo, Camiones, Choferes,
Colonias, Rutas, Horarios, Usuarios, Ayuda, Auditoría, Configuración) y una barra superior con el
nombre del administrador y Cerrar sesión. Ancho mínimo soportado: 1280 px.

### Pantalla Mapa (ciudadano)

De arriba a abajo:

1. Cabecera compacta "¡Hola, {nombre}!" con un chip de la colonia actual (al tocarlo, cambia de colonia).
2. Buscador de colonia (56 dp).
3. **Mapa en casi toda la pantalla**, con un botón "Centrar en mi colonia" de 48 dp.
4. **Panel inferior fijo** (no requiere arrastrar), con:
   - insignia de estado (tabla de estados);
   - el ETA en `display`: "Aproximadamente 12 minutos";
   - "A tu domicilio: aproximadamente 15 minutos";
   - número económico del camión y "última señal hace X min".

Cuando no hay camión o no hay servicio hoy, el panel muestra el mensaje del spec y el próximo día y
hora. **Nunca muestra "0 min"**. Se elimina el botón de pantalla completa de las capturas.

### Inventario de pantallas

Origen: **C** = hay captura (se rediseña según esta guía), **N** = nueva.

| # | Pantalla | Archivo | Origen | Notas |
|---|---|---|---|---|
| 1 | *Splash* / carga | `app.json` + `app/_layout.jsx` | N | Logo completo; hidrata la sesión |
| 2 | Iniciar sesión | `app/(auth)/login.jsx` | C | Solo correo (FR-003); sin huella; "¿Olvidaste tu contraseña?" de 48 dp; "Crear cuenta" como botón secundario |
| 3 | Crear cuenta | `app/(auth)/register.jsx` | C | Nombre, teléfono, correo, contraseña y casilla obligatoria del aviso de privacidad (FR-002) |
| 4 | Aviso de privacidad | `components/PrivacyNoticeModal.jsx` | N | Texto de `/privacyNotice`; también se abre desde Mi cuenta |
| 5 | Recuperar contraseña | `app/(auth)/forgot-password.jsx` | N | Paso 1: correo. Paso 2: código y nueva contraseña |
| 6 | Explicación de ubicación | `components/LocationPermissionNotice.jsx` | N | Antes del permiso del sistema; si lo rechaza, elegir colonia (FR-014, FR-015) |
| 7 | Mapa | `app/(citizen)/(tabs)/index.jsx` | C | Ver "Pantalla Mapa". Estados: con camión, ya pasó, sin señal, sin camión, sin servicio hoy, sin conexión |
| 8 | Búsqueda de colonia | `components/ColoniaSearch.jsx` | N | Lista de resultados con filas de 56 dp y mensaje "No encontramos esa colonia" |
| 9 | Calendario | `app/(citizen)/(tabs)/calendar.jsx` | N | Lunes a domingo, hoy resaltado, "Sin recolección" en días libres |
| 10 | Ayuda y soporte | `app/(citizen)/(tabs)/help.jsx` | N | FAQs y contacto (FR-038) |
| 11 | Mi cuenta | `app/(citizen)/(tabs)/account.jsx` | C | Con la Configuración de las capturas como base. Interruptor "Avisos de llegada del camión" y selector de tema en la misma pantalla |
| 12 | Mi perfil | `app/(citizen)/profile.jsx` | C | Foto con botón de cámara, datos editables y domicilio con mapa (FR-033, FR-034). **Sin "Rol"** |
| 13 | Cambiar contraseña | `app/(citizen)/change-password.jsx` | N | Contraseña actual + nueva |
| 14 | Sesiones abiertas | `app/(citizen)/sessions.jsx` | N | Captura con la entrada, sin la pantalla. Lista de dispositivos con "Cerrar sesión" (FR-037) |
| 15 | Eliminar cuenta | `app/(citizen)/delete-account.jsx` | N | Explica qué se borra y pide la contraseña (FR-056) |
| 16 | Chofer · Hoy | `app/(driver)/index.jsx` | N | Insignia Activo/Inactivo, camión, colonias en orden, mapa del recorrido y asignación |
| 17 | Chofer · Mi horario semanal | `app/(driver)/schedule.jsx` | N | Pestaña "Mi horario"; semana con días de trabajo y descanso |
| 18 | Chofer · Ajustes | `app/(driver)/settings.jsx` | N | Recordatorios y Cerrar sesión |
| 19 | Admin en móvil | `app/_layout.jsx` | N | "Usa el panel web para administrar" |
| 20 | Aviso sin conexión | `components/ui/OfflineBanner.jsx` | N | "Sin conexión: mostrando datos guardados" (`warning`) |
| 21 | Panel: Login y recuperar contraseña | `admin-web/src/pages/` | N | Misma marca y colores |
| 22 | Panel: Monitoreo, Camiones, Choferes, Colonias, Rutas, Horarios, Usuarios, Ayuda, Auditoría, Configuración | `admin-web/src/pages/` | N | Tablas con `DataTable`, formularios con `FormField` y leyenda de estados |

**Elementos de las capturas que no se implementan**:

- Menú lateral: lo sustituye la barra inferior.
- Pestaña "Alertas": los avisos llegan como notificaciones (US6) y el estado está en el Mapa.
- "Mis reportes / Historial" y "Reportar incidencia": excluidos por FR-055.
- "Iniciar con huella": no está en el spec.
- "Correo electrónico o conductor": el inicio de sesión es solo con correo.
- "Rol" en el perfil.
- "0 min para llegar" cuando no hay ruta.
- El color morado.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No hay violaciones. Los puntos #1 y #3 son interpretaciones de la constitución que conviene que
el equipo confirme; #2 y #4 ya están cubiertos por enmiendas de la constitución (§5 y §2) y se
conservan como registro:

| # | Punto | Por qué se necesita | Alternativa más simple rechazada porque |
|---|---|---|---|
| 1 | Carpetas extra en backend (`services/`, `jobs/`, `utils/`) además de las obligatorias | Separar ETA, avisos y *jobs* de los controladores mantiene archivos ≤ 300 líneas y permite cobertura ≥ 70% sin HTTP | Meter la lógica en controladores o modelos los vuelve gigantes y mezcla SQL con lógica |
| 2 | Licencias BSD-3 (`maplibre-gl`), MIT-0 (`nodemailer`) e ISC además de MIT/Apache-2.0 | **Cubierto por §5**, que enumera MIT, MIT-0, Apache 2.0, BSD-2/3-Clause, ISC y 0BSD (y OFL 1.1 solo para fuentes). Se aplica a dependencias directas; no existe librería de mapas web madura MIT/Apache sin proveedor propietario | Google Maps/Mapbox: licencias propietarias y de pago |
| 3 | Posible diferencia de versión de Tailwind entre web (4.x) y móvil (3.4 vía NativeWind 4) | NativeWind 5 (Tailwind 4) solo se usa si ya es estable; la constitución prohíbe Beta | Forzar Tailwind 4 en móvil exigiría una versión preliminar de NativeWind |
| 4 | Llaves GPS: el *pepper* vive en `.env`; las llaves por dispositivo se generan en ejecución y se guardan hasheadas | **Cubierto por §2 (enmendada)**: las llaves individuales se crean desde el panel, se muestran una vez y se guardan solo como hash | Una variable de entorno por camión no escala y requiere redeploy por alta |

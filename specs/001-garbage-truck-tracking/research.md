# Research: Monitoreo en tiempo real de camiones de recolección

**Feature**: `001-garbage-truck-tracking` | **Fecha**: 2026-10-21 | **Plan**: [plan.md](./plan.md)

Este documento resuelve las incógnitas del Technical Context. El stack base (Node.js + Express,
React Native + Expo, React + Vite, MySQL con `mysql2/promise`, Socket.IO, Expo Notifications,
Tailwind/NativeWind, JWT) viene fijado por la constitución y no se re-evalúa aquí; solo se
deciden las piezas que la constitución deja abiertas. Indicación del usuario: para mapas, correo
y notificaciones, preferir servicios gratuitos o con plan gratuito.

---

## R1. Versiones del stack

- **Decision**: Node.js 24 LTS; Express 5.x; MySQL 8.4 LTS en local y en producción; React 19.x; Vite (última estable)
  con React Router 7 en modo SPA (declarativo/data router, sin framework mode ni SSR); Expo SDK
  estable más reciente (con su versión de React Native asociada) y Expo Router; Tailwind CSS 4.x
  en `/admin-web`; NativeWind en su última versión estable en `/mobile`.
- **Rationale**: La constitución exige últimas versiones estables/LTS sin Beta ni Deprecated.
  Express 5 es la línea estable actual; MySQL 8.4 es la LTS con soporte espacial completo
  (SRID 4326, `ST_Contains`). Local, CI y producción usan la misma versión (8.4), así que no hay
  diferencias de comportamiento entre entornos.
- **NativeWind / Tailwind**: NativeWind 4.x depende de Tailwind 3.4; NativeWind 5 (Tailwind 4)
  se usa solo si ya está publicado como estable al iniciar la implementación. Si no lo está,
  `/mobile` usa NativeWind 4 + Tailwind 3.4 y `/admin-web` Tailwind 4 (ver Complexity Tracking).
- **Alternatives considered**: Node 22 (ya en mantenimiento); Express 4 (línea anterior).
- **Acción al iniciar**: fijar versiones exactas en cada `package.json` (`npx create-expo-app@latest`,
  `npm create vite@latest`) y registrarlas en `quickstart.md`.

## R2. Librería de mapas (licencia permisiva)

- **Decision**:
  - Móvil: **`maplibre-gl` dentro de `react-native-webview`** (MIT; incluido en Expo Go). El
    componente `MapWebView` carga una página HTML local con MapLibre GL JS y OpenFreeMap, y se
    comunica con React Native por `postMessage`: la app envía posiciones, recorrido y zonas, y
    el mapa responde con toques y el centro. Esto **funciona en Expo Go**, que es requisito del
    proyecto (presentación escolar en local), y también en builds de tienda, sin API keys.
  - Descartados para móvil: `@maplibre/maplibre-react-native` (módulo nativo, no funciona en
    Expo Go); `react-native-maps` (funciona en Expo Go, pero en un build propio de Android exige
    una API key de Google Maps con facturación, es decir, tarjeta).
  - Web: `maplibre-gl` (BSD-3-Clause) usado directamente desde componentes React propios (sin
    wrapper adicional).
  - Dibujo de zonas de colonia (polígonos) y recorridos (líneas) en el panel: `terra-draw` (MIT)
    con su adaptador para MapLibre.
- **Rationale**: Mismo motor de render (MapLibre) en móvil y web, mismo estilo de mapa, sin
  llaves de API ni cobro por carga. Soporta capas GeoJSON para recorrido, zonas y marcadores, y
  paquetes offline en móvil (necesario para FR-046).
- **Alternatives considered**: `react-native-maps` (MIT, pero en Android usa Google Maps SDK con
  API key y facturación); Google Maps / Mapbox (licencias propietarias y de pago al escalar);
  Leaflet (BSD-2, solo web; obligaría a usar dos motores distintos).

## R3. Teselas (mapa base) gratuitas

- **Decision**: **OpenFreeMap** (teselas vectoriales de OpenStreetMap, gratuitas, sin API key ni
  límite de peticiones) con el estilo `liberty`. La URL del estilo se configura por variable de
  entorno (`EXPO_PUBLIC_MAP_STYLE_URL`, `VITE_MAP_STYLE_URL`) para poder cambiar de proveedor sin
  tocar código.
- **Respaldo**: MapTiler (plan gratuito con API key, uso no comercial / límite mensual) o
  teselas autoalojadas (Protomaps PMTiles del municipio en almacenamiento estático).
- **Rationale**: Gratuito, compatible con MapLibre y con atribución OSM sencilla.
- **Alternatives considered**: `tile.openstreetmap.org` (su política de uso prohíbe apps con
  tráfico intensivo); Stadia Maps (plan gratuito solo no comercial).
- **Obligación**: mostrar la atribución "© OpenStreetMap contributors" en ambos mapas.

## R4. Geocodificación (dirección y colonia del ciudadano)

- **Decision**:
  - **Colonia**: se detecta en el backend con `ST_Contains(zone, POINT)` sobre las zonas
    registradas por el administrador (fuente de verdad propia, sin servicio externo).
  - **Dirección (texto)**: `Location.reverseGeocodeAsync` de `expo-location`, que usa el
    geocodificador nativo del sistema (gratuito, sin API key). El ciudadano puede corregirla.
  - **Búsqueda de colonias** (FR-020): búsqueda en la tabla `colonias` (prefijo / `LIKE` con
    índice), no en un geocodificador.
- **Rationale**: La colonia que importa es la del catálogo municipal, no la de un proveedor
  externo. Evita cuotas y envío de ubicación del ciudadano a terceros adicionales (LFPDPPP).
- **Alternatives considered**: Nominatim público (límite 1 req/s y prohibido para uso masivo de
  apps); Google Geocoding (de pago).
- **Privacidad**: la ubicación del ciudadano solo se envía al backend en la consulta
  `GET /colonias/locate` y no se persiste (FR-021); solo se guarda el punto del domicilio que el
  ciudadano confirma.

## R5. Recorrido de la ruta

- **Decision**: El administrador dibuja el recorrido como una línea (`LINESTRING`, SRID 4326)
  sobre el mapa del panel con `terra-draw`. Al guardar la ruta, el backend calcula para cada
  colonia la distancia a lo largo del recorrido en la que la línea entra a su zona
  (`entry_progress_m`).
- **Rationale**: Gratuito y exacto respecto al recorrido real del servicio (que suele recorrer
  calles en un orden que un enrutador automático no reproduce).
- **Alternatives considered**: OSRM/GraphHopper público (servidores demo no aptos para
  producción; autoalojar OSRM agrega infraestructura); generar la línea a partir de las
  posiciones del GPS (no disponible antes del primer recorrido).

## R6. Cálculo del tiempo estimado de llegada (ETA)

- **Decision**: Referenciado lineal sobre el recorrido, en el backend (`/backend/src/services/eta`),
  con `@turf/*` (MIT):
  1. Proyectar cada posición del camión sobre el recorrido → `progress_m` (metros recorridos).
     Para recorridos que pasan dos veces por la misma calle, la proyección se busca solo en una
     ventana alrededor del último progreso (−200 m / +2 km) para que el progreso sea monótono.
  2. Velocidad promedio = avance (`Δprogress_m`) / tiempo en una ventana móvil de las últimas
     posiciones del día (por defecto 30 min, incluye paradas de recolección). Sin datos
     suficientes (< 5 min de recorrido), se usa `DEFAULT_AVG_SPEED_KMH` (configurable; p. ej. 10).
  3. ETA colonia = (`entry_progress_m` − `progress_m`) / velocidad.
     ETA domicilio = (`home_progress_m` − `progress_m`) / velocidad, donde `home_progress_m` es
     la proyección del punto del domicilio sobre el recorrido (calculada al guardar el domicilio
     o cambiar el recorrido).
  4. Mostrar "Aproximadamente X minutos" redondeando hacia arriba al minuto (mínimo 1).
- **"Ya pasó"**: tabla `colonia_visits` con `entered_at`/`left_at` por camión, ruta, colonia y
  día; una colonia está "pasada" cuando tiene `left_at` y el progreso del camión supera su tramo.
- **Colonia en varias rutas el mismo día**: se elige la ruta con menor ETA (o, sin camión en
  movimiento, la de horario más temprano).
- **Rationale**: Determinista, testeable con datos sintéticos (cobertura ≥70% exigida para esta
  lógica), sin servicios externos y con costo O(1) por posición.
- **Alternatives considered**: APIs de matriz de tiempos (de pago / cuotas); ETA por distancia
  en línea recta (inexacta en recorridos con vueltas).

## R7. Tiempo real

- **Decision**: Socket.IO 4.x en el mismo proceso que Express, con *rooms*:
  `colonia:{id}`, `route:{id}`, `admin:monitor`, `user:{id}`. Autenticación en el handshake con
  el JWT (móvil: `auth.token`; web: cookie `httpOnly` enviada con `withCredentials`). Flujo:
  posición GPS → guardar → calcular progreso/ETAs → emitir `truck:position` a `route:{id}` y
  `admin:monitor`. Cambios de asignación → `assignment:changed` a las colonias afectadas y al
  chofer (`user:{id}`).
- **"Sin señal"**: un *job* interno del backend revisa cada 30 s `last_position_at` y emite
  `truck:status` al pasar el umbral de 5 min (cumple SC-006 ≤ 6 min). Esto es lógica del
  servidor; los clientes no hacen polling.
- **Reconexión**: al reconectar, el cliente re-suscribe sus rooms y pide un *snapshot*
  (`GET /colonias/:id/live`) para no perder estado.
- **Escalamiento**: un solo proceso basta para la escala esperada; si se requieren varias
  instancias, se agrega `@socket.io/redis-adapter` (MIT) sin cambiar contratos.

## R8. Ingesta de posiciones GPS

- **Decision**: `POST /api/v1/gps/positions` (HTTPS, JSON) con headers `X-Device-Id` y
  `X-Device-Key`. La llave se genera al registrar el dispositivo, se muestra **una sola vez** al
  administrador y se guarda como HMAC-SHA256 con un *pepper* leído de `GPS_KEY_PEPPER` (variable
  de entorno). Acepta una posición o un lote (`positions[]`, máx. 50) para dispositivos que
  acumulan datos sin cobertura. Rate limit por dispositivo.
- **Rationale**: Cumple la constitución (endpoint dedicado, id + llave propia, secretos en
  `.env`). HMAC en vez de bcrypt porque se valida cada 10–30 s por camión y la llave es aleatoria
  de 256 bits (no requiere *key stretching*).
- **Interpretación de la constitución**: "llaves de los dispositivos GPS en variables de
  entorno" se aplica al secreto de verificación (*pepper*); las llaves individuales las genera el
  administrador en tiempo de ejecución y no pueden vivir en `.env`.
- **Posiciones fuera de orden**: se guardan en el histórico pero no reemplazan
  `last_position` si `recorded_at` es anterior (edge case de la spec).
- **Riesgo**: muchos rastreadores comerciales hablan protocolos TCP propietarios (GT06,
  Teltonika). Se asume (spec) que los dispositivos pueden enviar HTTP; si no, se necesitaría un
  adaptador fuera de este alcance.

## R9. Retención de posiciones (30 días)

- **Decision**: *Job* diario del backend (03:00 hora local) que borra en lotes
  (`DELETE ... WHERE recorded_at < ? LIMIT 5000` en bucle) las posiciones con más de 30 días. La
  última posición vive en `trucks.last_*` y nunca se borra.
- **Alternatives considered**: MySQL `EVENT` (requiere `event_scheduler` habilitado, menos
  visible en tests); particionamiento por día (más complejo de lo necesario para la escala).

## R10. Notificaciones push (gratuito)

- **Decision**: Expo Notifications + **Expo Push Service** (gratuito) usando `expo-server-sdk`
  (MIT) en el backend. Credenciales: FCM v1 (Firebase, gratuito) para Android y APNs para iOS
  (requiere cuenta Apple Developer, necesaria de todos modos para publicar).
- **Avisos al ciudadano** (FR-027..029): al procesar cada posición, para la colonia del
  domicilio de los ciudadanos con avisos activos: `eta_10min` cuando ETA ≤ 10 min y el camión
  aún no entra; `entered_colonia` cuando la posición cae dentro de la zona. "Una vez por día" se
  garantiza con índice único `(user_id, type, service_date)` en `notification_logs` e
  `INSERT IGNORE` antes de enviar (SC-004). Se procesan los recibos de Expo para dar de baja
  tokens inválidos.
- **Recordatorios del chofer** (FR-043..045): **notificaciones locales** programadas con
  `Notifications.scheduleNotificationAsync` (trigger por fecha) a partir del horario semanal
  guardado en el celular: 20:00 del día anterior y 1 h antes del turno. Funcionan sin internet.
  Se reprograman (cancelar todas + programar las próximas 14 días) al iniciar sesión, al
  recuperar conexión, al recibir `schedule:changed` y al abrir la app; se cancelan al cerrar
  sesión. No se programan recordatorios cuya hora ya pasó.
- **Driver de envío configurable** (`PUSH_DRIVER`), para que el desarrollo y las presentaciones
  en local no dependan de cuentas ni pagos:
  - `expo`: Expo Push Service. Es gratuito y requiere una cuenta de Expo y un proyecto de
    Firebase en plan Spark; ninguno pide tarjeta. Funciona en Android. En iOS las push remotas
    requieren el Apple Developer Program, que es de pago, porque un Apple ID gratuito no tiene
    el permiso de push.
  - `socket` (valor por defecto en desarrollo): el backend aplica las mismas reglas (≈ 10 min,
    entrada a la colonia, una vez por día con `notification_logs`) pero, en lugar de llamar a
    Expo, emite `notification:show` a `user:{id}`. La app la muestra con
    `Notifications.scheduleNotificationAsync({ trigger: null })`, es decir, una notificación
    local de Expo Notifications. No necesita cuentas, credenciales ni pago y funciona en
    Android e iOS mientras la app está abierta o en segundo plano reciente.
  - `log`: solo registra el aviso (para pruebas automáticas).
- **Alternatives considered**: FCM directo (más trabajo por plataforma); OneSignal (plan
  gratuito, pero proveedor adicional y SDK propietario).

## R11. Correo (recuperación de contraseña)

- **Decision**: `nodemailer` (MIT-0) por SMTP genérico. Proveedor: **Brevo** plan gratuito
  (300 correos/día), suficiente para recuperaciones de contraseña. En desarrollo: **Mailpit**
  (MIT), ejecutable local. El proveedor se cambia solo con variables `SMTP_*`.
- **Mecanismo**: código numérico de 6 dígitos enviado por correo, válido 60 min, máximo
  5 intentos; se guarda hasheado (SHA-256). Funciona igual en la app y en el panel sin
  necesidad de *deep links* ni página pública adicional.
- **Alternatives considered**: Resend (plan gratuito 100/día, 3000/mes; buena alternativa por
  API); SendGrid (plan gratuito retirado); enlace con token (requiere deep links o página web
  pública).

## R12. Autenticación y sesiones

- **Decision**: Access token JWT (`jsonwebtoken`, 15 min, incluye `sub`, `role`, `sid`) + refresh
  token opaco aleatorio (guardado hasheado en `sessions`, rotado en cada uso, sin caducidad por
  inactividad para cumplir FR-005). El middleware `authenticate` verifica el JWT y que la sesión
  `sid` siga activa (consulta indexada por PK), de modo que cerrar una sesión remota o desactivar
  una cuenta tiene efecto inmediato; además se emite `session:revoked` a `user:{id}` para
  desconectar sockets.
  - Web: `access_token` y `refresh_token` en cookies `httpOnly`, `secure`, `sameSite: 'strict'`.
  - Móvil: ambos tokens en `expo-secure-store`; `Authorization: Bearer`.
- **RBAC**: middleware `requireRole('admin' | 'driver' | 'citizen')` en cada router.
- **Contraseñas**: `bcrypt` con 12 rondas.

## R13. Almacenamiento de fotos de perfil

- **Decision**: subida con `multer` (MIT), redimensionado a 512 px WebP con `sharp`
  (Apache-2.0) y servido por ruta autenticada (el bucket no es público). El servicio
  `photoStorage` tiene dos drivers: `disk` (desarrollo, `UPLOADS_DIR`) y `s3` (producción,
  **Cloudflare R2**, plan gratuito de 10 GB sin costo de salida, vía `@aws-sdk/client-s3`
  Apache-2.0). Se borra el objeto al cambiar foto o eliminar la cuenta (FR-056).
- **Rationale**: en producción la VM debe poder reemplazarse sin perder archivos (ver
  [deployment.md](./deployment.md)).
- **Nota**: Cloudflare pide registrar un método de pago para activar R2 aunque el uso quede
  dentro del plan gratuito. Esto **solo aplica a producción**; en local se usa el driver `disk`.
- **Alternatives considered**: disco de la VM + volumen (se pierde al recrear la VM y complica
  los respaldos); Cloudinary (proveedor adicional con SDK propio).

## R14. Datos offline del chofer

- **Decision**: Al iniciar sesión y en cada reconexión, la app descarga `GET /driver/me/offline`
  (estado, camión, ruta de hoy, horario semanal de 7 días con recorridos) y lo guarda en
  `expo-sqlite` (datos no sensibles; los tokens siguen en SecureStore). Sin conexión, el mapa
  del chofer muestra el recorrido y las zonas guardadas sobre un estilo local sin teselas (fondo
  liso), más la lista de colonias en orden. Para que esto funcione sin internet, `maplibre-gl`
  se incluye como archivo local de la app y no se carga desde un CDN. Al cerrar sesión se borran
  la base local y los recordatorios.
- **Alternatives considered**: AsyncStorage (válido para datos no sensibles, pero SQLite permite
  consultar por día sin cargar todo).

## R15. Testing, lint y CI

- **Decision**:
  - Backend: Vitest + Supertest (Jest con ESM requiere el flag experimental
    `--experimental-vm-modules`, que la constitución §1 no permite). Unitarios de controladores con modelos mockeados; integración
    contra MySQL real: la BD `recoleccion_test` del MySQL local (separada de la BD
    `recoleccion` de desarrollo; el helper se niega a correr si el nombre no termina en `_test`),
    incluido el endpoint GPS. Sin Docker en local.
    Cobertura ≥ 70% en `services/` (ETA, avisos, señal) con umbral en `jest.config`.
  - Móvil: `jest-expo` + React Native Testing Library (utilitarios: formato de ETA, reprogramación
    de recordatorios, almacenamiento offline).
  - Web: Vitest + React Testing Library.
  - ESLint (flat config) + Prettier en las tres carpetas.
  - CI: GitHub Actions con un job por carpeta (`lint` + `test`); el backend levanta MySQL como
    *service container*.
- **Rationale**: Cumple la sección 6 de la constitución.

## R15b. Desarrollo y presentación en local sin pagos

- **Decision**: el entorno local solo usa software gratuito o servicios sin tarjeta de crédito:

  | Necesidad | Local | ¿Cuenta? | ¿Tarjeta? |
  |---|---|---|---|
  | Base de datos | MySQL Community 8.4 LTS (instalador; misma versión que producción) | No | No |
  | Correo | Mailpit (captura SMTP local, UI en :8025) | No | No |
  | Mapas | MapLibre + OpenFreeMap (sin API key) | No | No |
  | Dirección (texto) | Geocodificador nativo del celular vía `expo-location` | No | No |
  | Colonia | `ST_Contains` en MySQL | No | No |
  | Avisos al ciudadano | `PUSH_DRIVER=socket` → notificación local de Expo | No | No |
  | Recordatorios del chofer | Notificaciones locales programadas | No | No |
  | Posiciones GPS | `scripts/simulate-gps.js` | No | No |
  | Fotos | Disco local (`STORAGE_DRIVER=disk`) | No | No |
  | App en el celular | **Expo Go** (Android o iPhone) con `npx expo start`; sin Android Studio, Xcode ni EAS | No | No |
  | Push remota real (opcional, solo build propio) | `PUSH_DRIVER=expo`: cuenta de Expo + Firebase Spark. Expo Go en Android ya no recibe push remotas, así que con Expo Go se usa `socket` | Sí, gratuitas | No |

- **Compatibilidad con Expo Go**: todas las librerías del móvil están incluidas en Expo Go:
  `react-native-webview`, `expo-location`, `expo-notifications` (solo locales), `expo-secure-store`,
  `expo-sqlite`, `expo-image-picker` y Expo Router; NativeWind solo usa Babel/Metro. El proyecto
  debe usar **la versión de Expo SDK que soporta el Expo Go publicado en las tiendas**, porque
  Expo Go solo abre proyectos de su SDK.

- **Docker Desktop**: es gratuito para uso personal, educativo y para organizaciones pequeñas,
  pero su licencia exige una suscripción de pago en organizaciones grandes (más de 250
  empleados o más de USD 10 M de ingresos), que podría ser el caso de un municipio. Para no
  depender de eso, **en local no se usa Docker**: MySQL Community y el binario de Mailpit se
  instalan directamente en la PC, y las pruebas de integración usan una BD de prueba aparte en
  ese mismo MySQL. Docker solo se usa en la VM de producción (Docker Engine en Linux, gratuito).
- **Mapa sin internet (opcional)**: OpenFreeMap necesita conexión. Para presentar sin internet
  se puede descargar un extracto PMTiles del municipio (Protomaps, gratuito) y servirlo desde el
  backend en desarrollo. Como la URL del estilo viene de `/config/public` (R21), no hace falta
  cambiar la app.
- **Rationale**: cualquier persona del equipo debe poder clonar, levantar y presentar el sistema
  sin crear cuentas de pago ni registrar tarjetas. Los servicios que piden tarjeta (R2) o pago
  (Apple Developer, VM, BD administrada) quedan solo para producción.

## R16. Estado en clientes y validación

- **Decision**: TanStack Query (MIT) para estado de servidor y caché; Zustand (MIT) para sesión
  y preferencias; Context solo para el socket. Validación de entrada en el backend con `zod`
  (MIT). Seguridad HTTP: `helmet`, `cors`, `cookie-parser`, `express-rate-limit` (MIT).
  Fechas y zona horaria con `date-fns` + `@date-fns/tz` (MIT); zona `APP_TIMEZONE`
  (p. ej. `America/Mexico_City`); fechas en BD en UTC.
- **Alternatives considered**: Redux (prohibido salvo necesidad); `moment` (en modo
  mantenimiento).

## R17. Escala supuesta

- **Decision (supuesto, no especificado en la spec)**: un municipio con hasta ~150 camiones,
  ~150 rutas, ~500 colonias, ~100 000 ciudadanos registrados y ~5 000 conexiones de socket
  simultáneas en horas pico. Con 150 camiones a 1 posición/10 s ≈ 15 posiciones/s y
  ≈ 39 M filas en 30 días (≈ 3–4 GB con índices).
- **Rationale**: Dimensiona índices y el *job* de purga; un servidor Node y un MySQL modestos
  bastan. Si la escala real es mayor, revisar R7 (adapter Redis) y particionamiento (R9).

---

## Producción (detalle operativo en [deployment.md](./deployment.md))

## R18. Hosting del backend y el panel

- **Decision**: una VM Linux (2 vCPU / 4 GB) con Docker Compose: `caddy` (proxy + HTTPS +
  archivos estáticos del panel) y `backend` (una instancia). Proveedor recomendado:
  DigitalOcean (VM + MySQL administrado en la misma región y red privada). Entornos de staging
  y producción separados.
- **Rationale**: Socket.IO necesita un proceso de larga vida con WebSockets, así que el modelo
  serverless queda descartado. Una VM con Docker es barata, portable entre proveedores y
  suficiente para la escala supuesta (R17).
- **Alternatives considered**:
  - PaaS (Render, Railway, DigitalOcean App Platform): menos operación, pero más caro por
    instancia siempre encendida, y algunos planes duermen la instancia o limitan WebSockets.
  - AWS (región México `mx-central-1`), Azure (Mexico Central) o Google Cloud (Querétaro): se
    prefieren **si el operador exige que los datos residan en México**; el diseño no cambia
    (EC2 + RDS MySQL + S3).
  - Kubernetes: complejidad injustificada para una sola instancia.

## R19. MySQL administrado

- **Decision**: MySQL 8.4 LTS administrado con TLS obligatorio,
  acceso solo desde la VM, usuarios separados para la app, las migraciones y los respaldos, y
  `sql_require_primary_key = ON`. Las migraciones son archivos `.sql` versionados y aplicados
  por `scripts/migrate.js` (tabla `schema_migrations`). Siguen el patrón expand/contract para
  permitir rollback.
- **Rationale**: el proveedor se encarga de parches, respaldos automáticos y PITR. Se respeta la
  regla de no usar ORM ni herramientas de migración ligadas a uno.
- **Alternatives considered**: MySQL en la misma VM (sin PITR, la operación recae en el equipo
  y se pierde todo si la VM falla); planes gratuitos de MySQL (Aiven, TiDB Serverless): sin
  SLA, con límites de conexiones y almacenamiento no aptos para 30 días de posiciones.

## R20. Respaldos

- **Decision**: dos capas. (A) Respaldos y PITR del proveedor. (B) `mysqldump` diario propio,
  cifrado con `age`, subido a un bucket R2 separado con retención de 35 días y sin los datos de
  `truck_positions`. Simulacro de restauración trimestral en staging. RPO ≤ 24 h (minutos con
  PITR), RTO ≤ 4 h.
- **Rationale**: la capa B protege contra la pérdida de la cuenta del proveedor o un borrado
  accidental de la instancia. Excluir posiciones reduce el tamaño unas 10 veces y no pierde
  nada necesario (FR-057).
- **Alternatives considered**: solo los respaldos del proveedor (riesgo de un solo punto de
  falla); respaldo físico con XtraBackup (no disponible en BD administradas).

## R21. Mapas en producción

- **Decision**: OpenFreeMap sigue como proveedor (gratuito), pero la URL del estilo se entrega
  desde `GET /api/v1/config/public` en lugar de compilarse en la app. Plan de contingencia:
  teselas autoalojadas en PMTiles (Protomaps, extracto del municipio) en R2 sin costo de salida,
  o MapTiler.
- **Rationale**: OpenFreeMap no ofrece SLA. Con la URL entregada por la API se cambia de
  proveedor sin publicar una nueva versión en las tiendas.

## R22. HTTPS y red

- **Decision**: Caddy con certificados Let's Encrypt automáticos, redirección HTTP→HTTPS, HSTS y
  proxy de WebSocket. El panel y la API comparten origen (`panel.example.mx/api`); la app y los
  GPS usan `api.example.mx`. Firewall solo con 22/80/443. Express con `trust proxy`.
- **Rationale**: renovación de certificados sin intervención. El mismo origen evita CORS y deja
  funcionar `sameSite: 'strict'`.
- **Alternatives considered**: Nginx + certbot (más configuración y otra pieza que renovar);
  Cloudflare como proxy delante (válido después, pero hay que confirmar que deja pasar
  WebSockets y que no cambie las IPs del rate limit).

## R23. Secretos y variables de entorno

- **Decision**:
  - Servidor: `.env.production` con permisos 600 fuera del repositorio.
  - CI: secretos en GitHub Environments.
  - EAS: variables por perfil (`EXPO_PUBLIC_*` son públicas y nunca contienen secretos).
  - El backend valida sus variables con `zod` al arrancar.
  - JWT con secreto anterior (`JWT_ACCESS_SECRET_PREVIOUS`) para rotar sin cerrar sesiones.
  - `GPS_KEY_PEPPER` es fijo; las llaves GPS se rotan una por una desde el panel.
- **Corrección al diseño**: no existe `JWT_REFRESH_SECRET`, porque el refresh token es opaco y
  se guarda hasheado (R12).
- **Alternatives considered**: gestor de secretos del proveedor (Vault, AWS Secrets Manager):
  más robusto, pero no hace falta con una sola VM; se puede adoptar si se migra a AWS (R18).

## R24. Observabilidad

- **Decision**:
  - Logs JSON con `pino` (MIT) a stdout con rotación de Docker, sin datos personales.
  - `/healthz` y `/readyz`.
  - UptimeRobot o Better Stack (gratuitos) para disponibilidad y para el *heartbeat* del
    respaldo.
  - Sentry (gratuito) opcional.
- **Rationale**: lo mínimo para enterarse de una caída o de un respaldo fallido antes que los
  usuarios, sin costo.

## R25. Pipeline de despliegue

- **Decision**: GitHub Actions. `ci.yml` (lint + tests) es requisito de `deploy.yml`. Este
  construye las imágenes `backend` y `web`, las publica en GHCR con el SHA del commit, despliega
  a staging (migración + `up -d` + smoke test) y luego a producción con aprobación manual. El
  rollback consiste en volver a desplegar el SHA anterior. App móvil: EAS Build + EAS Submit.
- **Rationale**: cumple la constitución §6 (lint y pruebas antes de desplegar) con
  herramientas gratuitas para repos de este tamaño.

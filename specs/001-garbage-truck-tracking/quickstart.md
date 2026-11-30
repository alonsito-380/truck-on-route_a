# Quickstart: validación extremo a extremo

**Feature**: `001-garbage-truck-tracking` | Guía para levantar el sistema localmente y validar las
historias de usuario. Contratos: [rest-api](./contracts/rest-api.md),
[socket-events](./contracts/socket-events.md), [gps-ingest](./contracts/gps-ingest.md). Modelo:
[data-model](./data-model.md).

## Prerrequisitos (todo gratuito, sin tarjeta de crédito)

Para desarrollar y presentar en local **no se necesita ningún servicio de pago, tarjeta ni
cuenta**. El detalle por servicio está en [research.md R15b](./research.md#r15b-desarrollo-y-presentación-en-local-sin-pagos).

- Node.js 24 LTS y npm.
- **MySQL Community Server 8.4 LTS instalado localmente** (instalador MSI oficial o
  `winget install Oracle.MySQL --version 8.4.9`, configurado con MySQL Configurator en el puerto
  3306), con `C:\Program Files\MySQL\MySQL Server 8.4\bin` en el PATH (`mysql --version` debe
  mostrar 8.4.x). Producción usa la misma versión ([deployment.md](./deployment.md)). No se usa
  Docker en local.
- **Mailpit** (un solo ejecutable, en el PATH).
- **Expo Go** en el celular (Android o iPhone), en la misma red Wi-Fi que la computadora. Si la
  red de la escuela aísla a los dispositivos, usa el hotspot del celular.
- Conexión a internet para las teselas del mapa (OpenFreeMap, sin API key). Para presentar sin
  internet, ver la opción PMTiles en R15b.

Con `PUSH_DRIVER=socket` (valor por defecto en `.env.example`), los avisos al ciudadano llegan
como notificaciones locales sin Firebase ni Expo Push. Para probar push remota real en Android
(opcional): cuenta de Expo y proyecto de Firebase en plan Spark, ambos gratuitos sin tarjeta, y
`PUSH_DRIVER=expo`.

## Configuración (uso real en local)

```bash
# MySQL local en 3306: crea las BD recoleccion y recoleccion_test y el usuario app_user
mysql -u root -p < backend/db/create-local-db.sql
mailpit                         # SMTP en 1025, UI en http://localhost:8025

cd backend
cp .env.example .env            # DB_*, JWT_ACCESS_SECRET, GPS_KEY_PEPPER, SMTP_* (Mailpit),
                                # APP_TIMEZONE, STORAGE_DRIVER=disk, UPLOADS_DIR, PUSH_DRIVER=socket,
                                # mapa: MAP_STYLE_URL, MAP_CENTER_LAT, MAP_CENTER_LNG, MAP_ZOOM
npm install
npm run db:migrate              # aplica /backend/db/migrations/*.sql
npm run create-admin            # pide nombre, correo y contraseña (oculta) de tu administrador
npm run dev                     # API + Socket.IO en http://localhost:3000

cd ../admin-web
cp .env.example .env            # VITE_API_URL (el mapa y su centro llegan de /config/public)
npm install && npm run dev      # http://localhost:5173

cd ../mobile
cp .env.example .env            # no hace falta poner la IP: la app usa la de Metro
npm install && npx expo start   # escanear el QR con Expo Go
```

Después, en el panel: colonias, rutas, camiones (con su GPS) y choferes, en ese orden
([docs/guion-demo.md](../../docs/guion-demo.md) explica cada paso).

**Mapa.** El centro, el zoom y el área permitida salen de `backend/.env` y llegan a la app y al
panel por `GET /config/public` (`mapView`):

| Variable | Valor (Huauchinango, Puebla) | Uso |
|---|---|---|
| `MAP_CENTER_LAT`, `MAP_CENTER_LNG` | `20.1767`, `-98.0525` | Centro al abrir el mapa |
| `MAP_ZOOM` | `14` | Zoom inicial |
| `MAP_MAX_BOUNDS_KM` | `15` (opcional) | El mapa no sale de un cuadro de ±15 km alrededor del centro |
| `MAP_SATELLITE_TILES_URL`, `MAP_SATELLITE_ATTRIBUTION` | vacías = Esri World Imagery | Capa del botón "Satélite" |

**IP del backend en el celular.** En desarrollo la app toma la IP de la computadora que corre
Metro (`Constants.expoConfig.hostUri`) y usa el puerto 3000, así que sigue funcionando al cambiar
de red. Si defines `EXPO_PUBLIC_API_URL` en `mobile/.env`, esa tiene prioridad; es obligatoria
con `npx expo start --tunnel`.

## Solo desarrollo: datos de demostración y simulador

Estos scripts **no** son parte del uso normal. Cargan cuentas `@demo.local`, borran tablas o
escriben posiciones GPS falsas, así que se niegan a correr si la base tiene cuentas reales (fuera
de `@demo.local`). Úsalos con una base de desarrollo vacía, por ejemplo una copia con otro
`DB_NAME`. Solo si de verdad quieres escribir datos de prueba en una base con cuentas reales,
agrega `--allow-real-data`.

```bash
cd backend
npm run db:seed                 # admin, chofer y ciudadano @demo.local, 3 colonias, Ruta Demo, camión R-01
npm run db:seed -- --reset      # VACÍA TODAS LAS TABLAS y vuelve a sembrar
npm run demo:reset              # borra el recorrido de hoy de R-01 para repetir un ensayo
npm run simulate -- --truck R-01 --speed 25 --interval 5 --loop   # camión recorriendo su ruta
```

Opciones del simulador: [backend/README.md](../../backend/README.md#simulador-de-gps).

## Escenarios de validación (desarrollo)

Se corren en una base de desarrollo con el seed y el simulador (sección anterior).


| # | Historia | Pasos | Resultado esperado |
|---|---|---|---|
| 1 | US2 | En el panel (con el admin de `npm run create-admin`, o el del seed en desarrollo): crear camión con `deviceUid` → copiar `deviceKey`; crear chofer, colonia (dibujar zona), ruta (dibujar recorrido, ordenar colonias, días/horario); asignar camión y chofer | Chofer pasa a "Activo"; el camión aparece en Monitoreo; cada acción aparece en Auditoría |
| 2 | US3 | `npm run simulate -- --truck <economicNumber> --key <deviceKey> --interval 10` (con el camión y la llave del escenario 1) | `202` por envío; `trucks.last_*` se actualiza |
| 3 | US3 | Repetir con `--bad-key`, y enviar un `POST /api/v1/gps/positions` (por ejemplo con `curl`) con un `X-Device-Id` que no existe | `401 DEVICE_UNAUTHORIZED`; nada guardado |
| 4 | US1 | En la app, registrarse como ciudadano y luego, en Mi cuenta → Mi perfil, fijar el domicilio en una colonia de la ruta (o usar `ciudadano@demo.local`, que ya lo tiene); abrir el Mapa con el simulador corriendo | El camión se mueve sin recargar (< 5 s por posición); "Aproximadamente X minutos" para colonia y domicilio |
| 5 | US1 | Detener el simulador 5 min | "Sin señal" con última ubicación y aviso de inexactitud en app y panel en ≤ 6 min |
| 6 | US1/US2 | Con la app abierta, quitar la asignación en el panel; luego volver a asignar | "Aún no hay un camión asignado a tu colonia" y luego el camión de nuevo, en < 10 s, sin reiniciar |
| 7 | US1 | Dejar que el simulador termine la ruta | "El camión ya pasó por tu colonia hoy a las HH:MM" |
| 8 | US6 | Con avisos activos, correr el simulador dos veces el mismo día | Exactamente 2 avisos (≈10 min y entrada); la segunda corrida no genera nuevos (`notification_logs`) |
| 9 | US4 | Olvidé mi contraseña → revisar Mailpit (http://localhost:8025) → ingresar código | Contraseña cambiada; otras sesiones cerradas |
| 10 | US5 | Iniciar sesión como chofer, activar modo avión | Ruta de hoy, mapa y horario semanal siguen visibles; recordatorios programados (`getAllScheduledNotificationsAsync`) |
| 11 | US5 | Cambiar el horario del chofer en el panel con la app conectada | Horario y recordatorios se actualizan |
| 12 | US7 | Abrir Calendario y buscar otra colonia | Días y horario aproximado de cada colonia; reflejan cambios del admin |
| 13 | US8 | Cambiar foto y tema; cerrar una sesión de otro dispositivo; eliminar cuenta | La sesión remota vuelve al login; tras eliminar, el login falla y el correo puede registrarse de nuevo |
| 14 | US9 | Desactivar un ciudadano en el panel | Sus sesiones se cierran y no puede iniciar sesión |
| 15 | Cierre | Sin `GOOGLE_MAPS_API_KEY`, abrir el panel y la app; luego poner una llave válida (o una inválida) y reiniciar el backend | Sin llave: mapa libre (OpenFreeMap). Con llave: Google Maps en español con Mapa/Satélite. Con llave inválida: vuelve solo al mapa libre |
| 16 | Cierre | `curl "http://localhost:3000/api/v1/gps/osmand/<deviceKey>?id=<deviceUid>&lat=20.1767&lon=-98.0525&speed=10"` (o Traccar Client, [docs/conectar-gps.md](../../docs/conectar-gps.md)) | `OK`; el camión se mueve en el panel, la app del ciudadano y la del chofer. Sin llave: `401`. Repetir la misma petición con el mismo `timestamp`: no se duplica |
| 17 | Cierre | Con el GPS del camión apagado > 2 min, abrir **Hoy** en la app del chofer con ruta asignada | Tarjeta "tu celular envía la ubicación como respaldo"; posiciones con `source = 'phone'`. Al volver el GPS: "El GPS del camión está enviando la ubicación" |
| 18 | Cierre | Subir `PRIVACY_NOTICE_VERSION` (o entrar con un chofer recién creado) | La app pide aceptar el aviso (Simplificado/Integral); "Cerrar sesión" es la única otra opción. `/privacidad` del panel muestra el aviso integral |
| 19 | Cierre | Mi cuenta → Privacidad → Descargar mis datos | Se abre Compartir con el JSON de tus datos (sin contraseña ni tokens) |
| 20 | Cierre | Panel → Inicio | Tarjetas (en ruta, sin señal, rutas de hoy, avisos de hoy), mapa grande y lista con búsqueda y filtro; tema claro/oscuro desde la barra superior |

## Pruebas automáticas

```bash
cd backend   && npm run lint && npm test -- --coverage   # unit + integración (BD recoleccion_test del MySQL local); ≥70% en services/
cd admin-web && npm run lint && npm test
cd mobile    && npm run lint && npm test
```

Las pruebas de integración del backend usan la BD `recoleccion_test` del mismo MySQL local
(configurada en `backend/.env.test`), nunca la BD `recoleccion` de desarrollo: el helper se niega
a correr si el nombre de la BD no termina en `_test`. Jest la migra al iniciar y vacía las tablas
entre pruebas.

CI (`.github/workflows/ci.yml`) ejecuta lo mismo por carpeta; un fallo bloquea el despliegue.

## Validación en Railway

Ver [docs/railway.md](../../docs/railway.md) §6: `GET /healthz` → 200, el panel abre y permite
iniciar sesión, y los escenarios 15–20 con las URL `https://…up.railway.app` (en la app,
`EXPO_PUBLIC_API_URL`).

## Validación en staging y producción

Después de cada despliegue: `deploy/scripts/smoke.sh https://api.staging.example.mx` (ver
[deployment.md §7](./deployment.md#7-smoke-test-post-despliegue)). Antes del primer lanzamiento
en producción se repiten en staging los escenarios 1–14 con un build `preview` de la app y un
GPS real, y se hace un simulacro de restauración del respaldo (deployment.md §4).

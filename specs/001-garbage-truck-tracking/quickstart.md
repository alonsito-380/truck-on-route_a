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

## Configuración

```bash
# MySQL local en 3306: crea las BD recoleccion y recoleccion_test y el usuario app_user
mysql -u root -p < backend/db/create-local-db.sql
mailpit                         # SMTP en 1025, UI en http://localhost:8025

cd backend
cp .env.example .env            # DB_*, JWT_ACCESS_SECRET, GPS_KEY_PEPPER, SMTP_* (Mailpit),
                                # APP_TIMEZONE, STORAGE_DRIVER=disk, UPLOADS_DIR, MAP_STYLE_URL,
                                # PUSH_DRIVER=socket
npm install
npm run db:migrate              # aplica /backend/db/migrations/*.sql
npm run db:seed                 # admin demo, 1 chofer, 2 colonias, 1 ruta con recorrido y horario
npm run dev                     # API + Socket.IO en http://localhost:3000

cd ../admin-web
cp .env.example .env            # VITE_API_URL (la URL del mapa llega de /config/public)
npm install && npm run dev      # http://localhost:5173

cd ../mobile
cp .env.example .env            # EXPO_PUBLIC_API_URL=http://<IP-LAN-de-la-PC>:3000
npm install && npx expo start   # escanear el QR con Expo Go

cd ../backend                   # en otra terminal: camión recorriendo la ruta demo
npm run simulate -- --truck R-01 --speed 25 --interval 5 --loop
```

## Escenarios de validación

| # | Historia | Pasos | Resultado esperado |
|---|---|---|---|
| 1 | US2 | En el panel (admin del seed): crear camión con `deviceUid` → copiar `deviceKey`; crear chofer, colonia (dibujar zona), ruta (dibujar recorrido, ordenar colonias, días/horario); asignar camión y chofer | Chofer pasa a "Activo"; el camión aparece en Monitoreo; cada acción aparece en Auditoría |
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

## Validación en staging y producción

Después de cada despliegue: `deploy/scripts/smoke.sh https://api.staging.example.mx` (ver
[deployment.md §7](./deployment.md#7-smoke-test-post-despliegue)). Antes del primer lanzamiento
en producción se repiten en staging los escenarios 1–14 con un build `preview` de la app y un
GPS real, y se hace un simulacro de restauración del respaldo (deployment.md §4).

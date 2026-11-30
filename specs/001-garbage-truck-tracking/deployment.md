# Despliegue y operación en producción

**Feature**: `001-garbage-truck-tracking` | **Fecha**: 2026-10-21 | **Plan**: [plan.md](./plan.md) |
Decisiones: [research.md](./research.md) R18–R25

La arquitectura no depende de un proveedor: una imagen Docker del backend, cualquier MySQL 8
administrado, almacenamiento compatible con S3 y un proxy con HTTPS automático. Abajo va la
configuración recomendada; en R18 están las alternativas, por ejemplo si se exige que los datos
estén en México.

## 1. Topología

```text
                     Internet (HTTPS 443)
   App móvil ──► api.example.mx ─┐
   GPS camiones ─► api.example.mx ┤      ┌──────────── Servidor (VM Linux) ─────────────┐
   Navegador admin ► panel.example.mx ──►│ Caddy (TLS Let's Encrypt, HSTS, gzip)        │
                                         │   ├─ panel.example.mx  → /srv/admin-web (SPA)│
                                         │   │    /api/*, /socket.io/* → backend:3000   │
                                         │   └─ api.example.mx    → backend:3000        │
                                         │ backend (Node 24, Express + Socket.IO + jobs)│
                                         └──────────────┬───────────────────────────────┘
                                                        │ TLS, red privada / IP permitida
                              ┌─────────────────────────┴───────────┐
                              │ MySQL 8 administrado (respaldos auto)│
                              └──────────────────────────────────────┘
   Almacenamiento S3 (Cloudflare R2): fotos de perfil · copias de respaldo de la BD
   Externos gratuitos: OpenFreeMap (mapas) · Brevo (SMTP) · Expo Push (FCM/APNs)
```

- **Una sola instancia del backend**: Socket.IO y los *jobs* (`signalWatcher`,
  `positionsPurge`) corren en el mismo proceso. Alcanza para la escala supuesta (R17). Si se
  escala horizontalmente, hay que agregar el adapter Redis (R7) y sacar los *jobs* a un proceso
  único.
- **El panel y la API comparten origen** (`panel.example.mx/api`), así que no hay CORS para el
  panel y las cookies `sameSite: 'strict'` funcionan sin configuración extra. La app móvil y los
  GPS usan `api.example.mx`.
- **Entornos**: `staging` (VM y BD pequeñas, mismas imágenes, datos de prueba) y `production`.
  Todo se despliega primero a staging.

## 2. Servidor

| Elemento | Recomendación |
|---|---|
| VM | Ubuntu Server LTS, 2 vCPU / 4 GB RAM / 50 GB SSD (DigitalOcean, Hetzner, Linode o equivalente), misma región que la BD |
| Runtime | Docker Engine + Docker Compose plugin; `deploy/docker-compose.prod.yml` con servicios `caddy` y `backend` (`restart: unless-stopped`) |
| Imagen backend | `backend/Dockerfile` multi-stage sobre `node:24-slim`, `npm ci --omit=dev`, usuario no root, `HEALTHCHECK` a `/healthz`; publicada en GHCR con etiqueta = SHA del commit |
| Panel | `npm run build` en CI; `dist/` se copia a una imagen `caddy` propia (`deploy/web.Dockerfile`) |
| Acceso | SSH solo con llave, sin root ni contraseña; usuario `deploy` |
| Firewall | Entrantes: 22 (limitado a IPs de administración si es posible), 80, 443; nada más |
| Sistema | `unattended-upgrades` activo; zona horaria del SO en UTC (la app usa `APP_TIMEZONE`) |
| Apagado ordenado | Ante `SIGTERM` el backend deja de aceptar conexiones, cierra sockets, detiene los *jobs* y ejecuta `pool.end()` (máx. 10 s) |
| Express | `app.set('trust proxy', 1)` para que funcionen las IPs reales en el rate limit y las cookies `secure` |

**Despliegue** (GitHub Actions `deploy.yml`; solo corre si `ci.yml` pasó, constitución §6):

1. Construir y publicar las imágenes `backend:<sha>` y `web:<sha>`.
2. Desplegar a **staging** por SSH: `docker compose pull` → `docker compose run --rm backend
   npm run db:migrate` → `docker compose up -d` → *smoke test* (§7).
3. **Producción** con aprobación manual (GitHub Environment `production` con revisores):
   mismos pasos.
4. **Rollback**: volver a desplegar el `<sha>` anterior. Por eso las migraciones deben ser
   compatibles hacia atrás (expand/contract: primero agregar columnas o tablas y quitar las
   viejas en un despliegue posterior).

El reinicio corta unos segundos. Los clientes de Socket.IO reconectan y piden el snapshot; los
GPS reintentan o envían lotes (`positions[]`).

## 3. MySQL en la nube

| Elemento | Recomendación |
|---|---|
| Servicio | MySQL administrado (DigitalOcean Managed MySQL en la misma región que la VM; alternativas en R18) |
| Versión | MySQL 8.4 LTS, la misma versión que en local y en CI |
| Tamaño | 2 vCPU / 4 GB RAM, ≥ 40 GB de disco con autoexpansión (≈ 4 GB de posiciones por 30 días + crecimiento) |
| Red | Acceso solo desde la VM (*trusted sources* / red privada); nunca abierto a Internet |
| TLS | Obligatorio: `mysql2` con `ssl: { ca: DB_SSL_CA, rejectUnauthorized: true }` |
| Usuarios | `app_user` con `SELECT, INSERT, UPDATE, DELETE` sobre la BD; `migrator` con DDL, usado solo por `db:migrate`; `backup_user` de solo lectura con `LOCK TABLES` y `SHOW VIEW` |
| Parámetros | `time_zone = '+00:00'`; `sql_require_primary_key = ON` (todas las tablas tienen PK); `utf8mb4` |
| Pool | `DB_POOL_LIMIT` = 20, por debajo del máximo de conexiones del plan |
| Migraciones | `backend/db/migrations/NNN_*.sql` aplicadas en orden por `scripts/migrate.js`, que guarda las aplicadas en `schema_migrations` |

## 4. Respaldos y recuperación

| Capa | Qué | Frecuencia / retención |
|---|---|---|
| A. Proveedor | Respaldo automático de la BD administrada con restauración a un punto en el tiempo (PITR) | Diario + PITR de los últimos 7 días (verificar la retención del plan contratado) |
| B. Propio, fuera del proveedor | `deploy/scripts/backup-db.sh` (timer de systemd, 02:30 local): `mysqldump --single-transaction --routines --triggers` con `backup_user`, **sin los datos de `truck_positions`** (solo su esquema), gzip, cifrado con `age`, subida con `rclone` a un bucket de R2 aparte | Diario; borrado automático a los 35 días por regla de ciclo de vida del bucket |
| C. Fotos | Bucket R2 de fotos | La durabilidad del proveedor; las fotos borradas por el usuario no se recuperan, a propósito (FR-056) |
| D. Configuración | `.env.production` y la llave privada de `age` en un gestor de contraseñas del equipo (p. ej. Bitwarden) | Cada vez que cambian |

- **Objetivos**: RPO ≤ 24 h (≤ minutos con PITR); RTO ≤ 4 h.
- **Simulacro**: cada trimestre se restaura la copia B en staging y se corre el smoke test. El
  resultado se anota en `deploy/RUNBOOK.md`.
- **Alertas**: si el respaldo falla, el script avisa por correo (SMTP de Brevo) o por un
  *heartbeat* de monitoreo (§6).
- **Datos personales**: un respaldo puede contener datos de cuentas eliminadas hasta por 35 días.
  Hay que declarar ese plazo en el aviso de privacidad (ver §8).
- Las posiciones no se respaldan por diseño: son operativas, se conservan 30 días y la última
  posición vive en `trucks`.

## 5. HTTPS y dominio

- **DNS**: registros `A`/`AAAA` de `api.` y `panel.` hacia la VM; `CAA` que permita
  `letsencrypt.org`.
- **Certificados**: Caddy obtiene y renueva Let's Encrypt automáticamente, redirige HTTP→HTTPS y
  usa TLS 1.2+.
- **Cabeceras**: HSTS (`max-age=31536000; includeSubDomains`, activar `preload` solo después de
  validar) en Caddy; `helmet` en Express con una CSP para el panel que permita
  `tiles.openfreemap.org` y `wss://panel.example.mx`.
- **WebSocket**: `reverse_proxy` de Caddy maneja el *upgrade* sin configuración extra.
- **GPS**: los dispositivos deben enviar a `https://api.example.mx`. Un dispositivo que no
  soporte TLS queda fuera de alcance; habría que poner un adaptador o *gateway* aparte, porque
  la llave del dispositivo nunca debe viajar en claro.
- **App móvil**: Android e iOS bloquean HTTP en claro por defecto; no se agregan excepciones.
- **Correo**: autenticar el dominio remitente en Brevo con registros SPF, DKIM y DMARC
  (`p=quarantine` al inicio). Sin esto los códigos de recuperación terminan en spam.

## 6. Monitoreo y logs

- **Logs**: JSON con `pino` a stdout, rotados por Docker (`max-size: 50m`, `max-file: 5`). Nunca
  se registran contraseñas, tokens, llaves GPS ni coordenadas de ciudadanos.
- **Disponibilidad**: monitor externo gratuito (UptimeRobot o Better Stack) sobre
  `https://api.example.mx/healthz` cada 1 min y un *heartbeat* del respaldo diario.
- **`/healthz`** responde `200 {status:"ok", db:"ok"}` (hace `SELECT 1` con timeout de 2 s).
  `/readyz` también confirma que los *jobs* corrieron hace menos de 2 min.
- **Errores**: Sentry (plan gratuito) opcional en backend, panel y app. Si se usa, se configura
  para no enviar datos personales.
- **Alertas mínimas**: API caída, respaldo fallido, disco de la VM o de la BD > 80%, más del 20%
  de camiones asignados en "Sin señal" durante el horario de servicio.

## 7. Smoke test post-despliegue

`deploy/scripts/smoke.sh <base-url>` comprueba:

1. `GET /healthz` → 200.
2. Login con la cuenta técnica del entorno → 200.
3. Un `POST /gps/positions` con un dispositivo de prueba **solo en staging** → 202.
4. Conexión de Socket.IO por `wss://`.
5. `GET panel.example.mx` → 200 con `Strict-Transport-Security`.

## 8. App móvil en tiendas

- **Builds**: EAS Build con perfiles `preview` (staging) y `production` en `mobile/eas.json`,
  con un `EXPO_PUBLIC_API_URL` por perfil. Se publica con EAS Submit.
- **Cuentas**: Google Play Console (pago único) y Apple Developer Program (anual), a nombre de la
  organización que opera el servicio.
- **Push**: subir la cuenta de servicio FCM v1 y la llave APNs con `eas credentials`. Activar
  *enhanced push security* en Expo y poner `EXPO_ACCESS_TOKEN` en el backend.
- **Fichas de tienda**: declarar el uso de ubicación solo en primer plano y la URL del aviso de
  privacidad (página pública del panel en `/privacidad`, con el texto vigente de `GET /privacyNotice`).
- **Actualizaciones OTA (EAS Update)**: opcionales. Ojo: el plan gratuito de Expo limita los
  usuarios activos mensuales que reciben actualizaciones, y no alcanza para la escala supuesta.
  Sin plan de pago, cada cambio se publica con un build nuevo en las tiendas.
- **URL del mapa**: la app la obtiene de `GET /config/public`. Así se puede cambiar de proveedor
  de teselas sin publicar otra versión (R21).

**Cumplimiento (revisión legal)**: el aviso de privacidad debe mencionar a los encargados que
tratan datos (hosting de VM y BD, R2, Brevo, Expo/Google/Apple para push), la posible
transferencia internacional y la retención de respaldos (§4). Si el operador es directamente el
municipio y no un particular, la ley aplicable podría ser la Ley General de Protección de Datos
Personales en Posesión de Sujetos Obligados y no la LFPDPPP. Lo debe confirmar el área jurídica.

## 9. Variables de entorno de producción

**Dónde viven**:
- Servidor: `/opt/recoleccion/.env.production`, dueño `deploy`, permisos `600`. Nunca va en git.
- GitHub Actions: secretos del Environment (`SSH_HOST`, `SSH_KEY`, `GHCR_TOKEN`).
- EAS: variables del perfil.

El backend valida todo con `zod` en `config/env.js` al arrancar y **no inicia** si falta alguna
o tiene formato inválido. `.env.example` lista los nombres sin valores reales. Los secretos se
generan con `openssl rand -base64 48`.

### Backend (`.env.production`)

| Variable | Ejemplo / formato | Secreto |
|---|---|---|
| `NODE_ENV` | `production` | |
| `PORT` | `3000` | |
| `TRUST_PROXY` | `1` | |
| `PUBLIC_API_URL` | `https://api.example.mx` | |
| `ADMIN_WEB_ORIGIN` | `https://panel.example.mx` (CORS y verificación de `Origin` del socket) | |
| `APP_TIMEZONE` | `America/Mexico_City` | |
| `LOG_LEVEL` | `info` | |
| `DB_HOST` / `DB_PORT` / `DB_NAME` | host privado del proveedor / `25060` / `recoleccion` | |
| `DB_USER` / `DB_PASSWORD` | `app_user` / … | ✅ |
| `DB_MIGRATOR_USER` / `DB_MIGRATOR_PASSWORD` | solo para `db:migrate` | ✅ |
| `DB_SSL_CA` | ruta al certificado CA del proveedor (`/run/secrets/db-ca.crt`) | |
| `DB_POOL_LIMIT` | `20` | |
| `JWT_ACCESS_SECRET` | ≥ 48 bytes aleatorios | ✅ |
| `JWT_ACCESS_SECRET_PREVIOUS` | secreto anterior durante una rotación (vacío normalmente) | ✅ |
| `JWT_ACCESS_TTL` | `15m` | |
| `GPS_KEY_PEPPER` | ≥ 48 bytes; **no se rota**: cambiarlo invalida todas las llaves de los dispositivos | ✅ |
| `SMTP_HOST` / `SMTP_PORT` | `smtp-relay.brevo.com` / `587` | |
| `SMTP_USER` / `SMTP_PASSWORD` | credencial SMTP de Brevo | ✅ |
| `MAIL_FROM` | `"Servicio de Limpia <no-responder@example.mx>"` | |
| `PUSH_DRIVER` | `expo` (en desarrollo `socket`; ver research R10) | |
| `EXPO_ACCESS_TOKEN` | token de Expo para enviar push | ✅ |
| `STORAGE_DRIVER` | `s3` (en desarrollo `disk`) | |
| `S3_ENDPOINT` / `S3_REGION` / `S3_BUCKET` | `https://<account>.r2.cloudflarestorage.com` / `auto` / `recoleccion-fotos` | |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | llave de R2 limitada al bucket de fotos | ✅ |
| `MAP_STYLE_URL` | `https://tiles.openfreemap.org/styles/liberty` (se entrega en `/config/public`) | |
| `MAP_STYLE_DARK_URL` | `https://tiles.openfreemap.org/styles/dark` (tema oscuro; se entrega en `/config/public`) | |
| `SENTRY_DSN` | opcional | |

Variables del script de respaldo (en `/opt/recoleccion/backup.env`, `600`): `BACKUP_DB_USER`,
`BACKUP_DB_PASSWORD`, `AGE_RECIPIENT` (llave pública), credenciales de `rclone` para el bucket
`recoleccion-respaldos`.

### Panel web (en el build; **son públicas**, sin secretos)

| Variable | Producción |
|---|---|
| `VITE_API_URL` | `/api/v1` (mismo origen) |
| `VITE_SOCKET_URL` | `/` |
| `VITE_SENTRY_DSN` | opcional |

### App móvil (`eas.json` → `env`; **son públicas**, van dentro de la app)

| Variable | `preview` | `production` |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `https://api.staging.example.mx` | `https://api.example.mx` |
| `EXPO_PUBLIC_SENTRY_DSN` | opcional | opcional |

**Rotación**: JWT cada 6 meses, o de inmediato si hay sospecha de fuga, usando `_PREVIOUS`
durante 15 min. Credenciales de BD, SMTP, R2 y Expo cada año o si salen del equipo. Cada llave
GPS se rota desde el panel (`rotateKey`).

## 10. Costos aproximados (verificar precios vigentes)

| Concepto | Orden de magnitud mensual |
|---|---|
| VM producción + staging | USD 25–40 |
| MySQL administrado producción (+ staging pequeño) | USD 30–60 |
| R2, OpenFreeMap, Brevo, Expo Push, UptimeRobot, Let's Encrypt | USD 0 dentro de los planes gratuitos |
| Tiendas | Google Play pago único; Apple anual |

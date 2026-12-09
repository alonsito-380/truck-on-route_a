# Despliegue en Railway (plan Free/Trial)

Tres servicios en un mismo proyecto de Railway, todos desde este repositorio de GitHub:

| Servicio    | Tipo                          | Root Directory | Archivo de configuración  |
| ----------- | ----------------------------- | -------------- | ------------------------- |
| `MySQL`     | Base de datos (plantilla)     | —              | —                         |
| `backend`   | GitHub repo                   | `/backend`     | `/backend/railway.json`   |
| `admin-web` | GitHub repo                   | `/admin-web`   | `/admin-web/railway.json` |

El uso en local no cambia: sin las variables de Railway el backend sigue leyendo `DB_*` de
`backend/.env`, el panel usa el proxy de Vite y la app móvil detecta sola la IP de tu computadora.

> **Estado (2026-11-30):** todo quedó listo para desplegar, pero **no se ha creado nada en
> Railway todavía**. Puedes hacerlo desde la web (secciones 1–3) o con la CLI (sección 7).

> **No pongas secretos en archivos.** Todos los valores se escriben solo en la pestaña
> **Variables** de cada servicio en Railway.

---

## 1. Crear el proyecto y la base de datos

1. En Railway: **New Project → Deploy from GitHub repo** y elige este repositorio.
   Railway crea un servicio; será el `backend` (paso 2).
2. En el mismo proyecto: **+ Create → Database → MySQL**. Déjale el nombre `MySQL`
   (las referencias `${{MySQL.…}}` de abajo usan ese nombre).

No hace falta crear tablas: el backend aplica las migraciones cada vez que arranca
(`scripts/start-prod.js`). **El seed no se ejecuta en Railway.**

## 2. Servicio `backend`

**Settings**

- **Source → Root Directory:** `/backend`
- **Config-as-code → Railway Config File:** `/backend/railway.json`
  (Railway no busca el archivo dentro del Root Directory; hay que darle la ruta completa).
- **Networking → Generate Domain**, puerto **8080** (el de la variable `PORT` de abajo).
  Anota la URL: `https://<backend>.up.railway.app`.

`railway.json` construye con el `Dockerfile`, arranca con `node scripts/start-prod.js`
(migraciones y luego el servidor) y revisa la salud en `/healthz`.

**Variables** (pestaña *Variables* del servicio `backend`):

| Variable | Qué poner |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `8080` (el backend escucha en `process.env.PORT`; el dominio apunta a ese puerto) |
| `MYSQLHOST` | `${{MySQL.MYSQLHOST}}` |
| `MYSQLPORT` | `${{MySQL.MYSQLPORT}}` |
| `MYSQLUSER` | `${{MySQL.MYSQLUSER}}` |
| `MYSQLPASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |
| `MYSQLDATABASE` | `${{MySQL.MYSQLDATABASE}}` |
| | *(alternativa a las cinco anteriores: `MYSQL_URL` = `${{MySQL.MYSQL_URL}}`)* |
| `DB_POOL_LIMIT` | `5` |
| `APP_TIMEZONE` | `America/Mexico_City` |
| `JWT_ACCESS_SECRET` | Secreto aleatorio de 32+ caracteres (ver abajo). |
| `JWT_ACCESS_TTL` | `15m` |
| `GPS_KEY_PEPPER` | Otro secreto aleatorio de 32+ caracteres, distinto del anterior. |
| `CORS_ORIGINS` | URL del panel: `https://<admin-web>.up.railway.app` (sin `/` final; varias separadas por coma). |
| `COOKIE_SAMESITE` | `none` mientras uses los dominios `*.up.railway.app` (ver nota). |
| `SMTP_HOST` | Servidor SMTP de tu proveedor de correo (obligatoria; ver nota de correo). |
| `SMTP_PORT` | `587` o `465`, según el proveedor. |
| `SMTP_USER` | Usuario SMTP (opcional). |
| `SMTP_PASSWORD` | Contraseña SMTP (opcional). |
| `MAIL_FROM` | Remitente, p. ej. `Servicio de Limpia <no-responder@tu-dominio>` |
| `PUSH_DRIVER` | `socket` con Expo Go; `expo` solo con una build propia de la app. |
| `EXPO_ACCESS_TOKEN` | Solo si `PUSH_DRIVER=expo` (opcional). |
| `STORAGE_DRIVER` | `disk` |
| `UPLOADS_DIR` | `/app/uploads` |
| `MAP_STYLE_URL` | `https://tiles.openfreemap.org/styles/liberty` |
| `MAP_STYLE_DARK_URL` | `https://tiles.openfreemap.org/styles/dark` |
| `MAP_CENTER_LAT` | `20.1767` |
| `MAP_CENTER_LNG` | `-98.0525` |
| `MAP_ZOOM` | `14` |
| `MAP_MAX_BOUNDS_KM` | `15` |
| `MAP_PROVIDER` | `google` |
| `GOOGLE_MAPS_API_KEY` | **Déjala vacía hasta tener la llave** ([docs/google-maps.md](./google-maps.md)); mientras esté vacía se usa el mapa libre. |
| `GOOGLE_MAPS_MAP_ID` | Vacía hasta crear el Map ID (se usa `DEMO_MAP_ID`). |
| `NOMINATIM_URL`, `NOMINATIM_USER_AGENT`, `OSRM_URL` | Opcionales: sin definirlas se usan los servidores públicos de OpenStreetMap ([cierre-decisiones.md](./cierre-decisiones.md) §31–33). |
| `PRIVACY_RESPONSIBLE_NAME` | **Vacía hasta que la llenes**: nombre del responsable del aviso de privacidad. |
| `PRIVACY_RESPONSIBLE_ADDRESS` | **Vacía hasta que la llenes**: domicilio del responsable. |
| `PRIVACY_CONTACT_EMAIL` | **Vacía hasta que la llenes**: correo para derechos ARCO. |
| `CITY_NAME` | Nombre de la ciudad que muestran la app y el panel. Sin definirla: `Huauchinango`. |
| `APP_TAGLINE` | Eslogan de la pantalla de carga y del login. Sin definirla: `Una ciudad más limpia`; **definida vacía no se muestra**. |
| `CITY_BACKGROUND_URL` | URL pública (https) de la foto de fondo del splash y del login (app y panel). Vacía: la foto de la ciudad incluida en el proyecto. |
| `LOG_LEVEL` | `info` |

`DB_SSL_CA`, `DB_MIGRATOR_*`, `ADMIN_WEB_ORIGIN`,
`DEMO_*` y las `S3_*` se quedan sin definir.

Para generar cada secreto en tu computadora:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Copia el resultado directo a Railway; no lo guardes en ningún archivo del repositorio.

**Notas**

- **Cookies entre dominios (`COOKIE_SAMESITE=none`).** El panel se identifica con cookies
  httpOnly. `*.up.railway.app` es un dominio público compartido, así que
  `<admin-web>.up.railway.app` y `<backend>.up.railway.app` cuentan como sitios distintos y,
  con `strict`, el navegador no mandaría la sesión. `none` lo permite; a cambio, el backend
  rechaza toda escritura (POST, PATCH…) que venga de un origen que no esté en `CORS_ORIGINS`.
  Safari y algunos navegadores en modo privado bloquean cookies de otros sitios; si te pasa,
  usa Chrome/Edge/Firefox o pon dominios propios del mismo dominio (p. ej.
  `panel.tu-dominio.mx` y `api.tu-dominio.mx`) y vuelve a `COOKIE_SAMESITE=strict`.
- **Correo.** Railway bloquea el SMTP saliente en los planes Free/Trial/Hobby, así que los
  correos (p. ej. recuperar contraseña) no saldrán; el resto de la app funciona igual.
  `SMTP_HOST` sigue siendo obligatoria: pon la de tu proveedor aunque no llegue a conectarse.
- **Fotos.** El disco del contenedor se borra en cada despliegue. Para conservarlas, crea un
  **Volume** en el servicio `backend` montado en `/app/uploads` y añade la variable
  `RAILWAY_RUN_UID=0` (los volúmenes de Railway pertenecen a root).

Trust proxy y HTTPS: el backend ya confía en el primer proxy (`app.set('trust proxy', 1)`), así
que las IP de los límites de frecuencia y las cookies `secure` funcionan detrás del proxy HTTPS
de Railway, y Socket.IO usa la misma URL `https://` (WebSocket `wss://`).

## 3. Servicio `admin-web`

En el proyecto: **+ Create → GitHub Repo →** el mismo repositorio.

**Settings**

- **Source → Root Directory:** `/admin-web`
- **Config-as-code → Railway Config File:** `/admin-web/railway.json`
- **Networking → Generate Domain**, puerto **8080**. Anota `https://<admin-web>.up.railway.app`.

`railway.json` ejecuta `npm run build` y arranca con `npm start`
(`serve -s dist -l tcp://0.0.0.0:$PORT`, que también resuelve las rutas del panel).

**Variables**

| Variable | Qué poner |
| --- | --- |
| `VITE_API_URL` | `https://<backend>.up.railway.app/api/v1` |
| `PORT` | `8080` |

`VITE_API_URL` se lee **al compilar**: si la cambias, vuelve a desplegar el panel
(*Deployments → Redeploy*). El Socket.IO del panel se conecta al mismo dominio del backend.

Después de generar el dominio del panel, vuelve al `backend` y pon esa URL en `CORS_ORIGINS`.

## 4. Primer administrador

El seed no corre en producción; crea la cuenta de administrador dentro del contenedor del
backend con la [CLI de Railway](https://docs.railway.com/guides/cli):

```sh
railway link            # elige el proyecto y el servicio backend
railway ssh             # abre una terminal dentro del contenedor
node scripts/create-admin.js
```

El script pide nombre, correo y contraseña (la contraseña no se muestra ni se guarda en archivos).

## 5. App móvil

En `mobile/.env` (no se sube a git) o en el perfil de `eas.json` que uses:

```sh
EXPO_PUBLIC_API_URL=https://<backend>.up.railway.app
```

Sin `/api/v1` (si lo pones, la app lo quita). Reinicia Metro con `npx expo start -c` para que
lea el cambio. Si dejas la variable sin definir, en desarrollo la app sigue usando la IP de tu
computadora como siempre.

## 6. Comprobar

1. `https://<backend>.up.railway.app/healthz` responde `{"status":"ok","db":"ok"}`.
2. En los logs del `backend` aparecen las migraciones aplicadas (o «La base de datos ya está al día.»).
3. `https://<admin-web>.up.railway.app` abre el panel y puedes iniciar sesión con el administrador.
4. El mapa de monitoreo se actualiza en vivo (Socket.IO conectado).

## Resumen de variables por servicio

- **MySQL:** ninguna (Railway las crea).
- **backend:** `NODE_ENV`, `MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`,
  `MYSQLDATABASE` (o `MYSQL_URL`), `DB_POOL_LIMIT`, `APP_TIMEZONE`, `JWT_ACCESS_SECRET`,
  `JWT_ACCESS_TTL`, `GPS_KEY_PEPPER`, `CORS_ORIGINS`, `COOKIE_SAMESITE`, `SMTP_HOST`,
  `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `PUSH_DRIVER`, `STORAGE_DRIVER`,
  `UPLOADS_DIR`, `MAP_STYLE_URL`, `MAP_STYLE_DARK_URL`, `MAP_CENTER_LAT`, `MAP_CENTER_LNG`,
  `MAP_ZOOM`, `MAP_MAX_BOUNDS_KM`, `LOG_LEVEL`, `PORT`, `MAP_PROVIDER`, `GOOGLE_MAPS_API_KEY`,
  `GOOGLE_MAPS_MAP_ID`, `PRIVACY_RESPONSIBLE_NAME`, `PRIVACY_RESPONSIBLE_ADDRESS`,
  `PRIVACY_CONTACT_EMAIL`, `CITY_NAME`, `APP_TAGLINE`, `CITY_BACKGROUND_URL` (+
  `RAILWAY_RUN_UID=0` si montas un volumen).
- **admin-web:** `VITE_API_URL`, `PORT`.

## 7. Desplegar con la CLI de Railway (alternativa a la web)

Desde la raíz del repositorio, con `railway login` hecho. Los secretos se generan y se mandan
directo a Railway por `--stdin`, sin pasar por ningún archivo ni quedar en el historial.

```bash
# Proyecto y servicios (máximo 3: MySQL, backend y admin-web)
railway init --name truck-on-route
railway add --database mysql
railway add --service backend
railway add --service admin-web

# Secretos del backend (aleatorios, nunca se imprimen)
node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64url'))"   | railway variable set JWT_ACCESS_SECRET --stdin --service backend --skip-deploys
node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64url'))"   | railway variable set GPS_KEY_PEPPER --stdin --service backend --skip-deploys

# Resto de variables del backend (las de Google Maps y privacidad se quedan vacías)
railway variable set --service backend --skip-deploys   NODE_ENV=production PORT=8080 APP_TIMEZONE=America/Mexico_City DB_POOL_LIMIT=5   'MYSQLHOST=${{MySQL.MYSQLHOST}}' 'MYSQLPORT=${{MySQL.MYSQLPORT}}'   'MYSQLUSER=${{MySQL.MYSQLUSER}}' 'MYSQLPASSWORD=${{MySQL.MYSQLPASSWORD}}'   'MYSQLDATABASE=${{MySQL.MYSQLDATABASE}}'   JWT_ACCESS_TTL=15m COOKIE_SAMESITE=none PUSH_DRIVER=socket   SMTP_HOST=smtp.invalid SMTP_PORT=587 'MAIL_FROM=Servicio de Limpia <no-responder@example.mx>'   STORAGE_DRIVER=disk UPLOADS_DIR=/app/uploads LOG_LEVEL=info MAP_PROVIDER=google   MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty   MAP_STYLE_DARK_URL=https://tiles.openfreemap.org/styles/dark   MAP_CENTER_LAT=20.1767 MAP_CENTER_LNG=-98.0525 MAP_ZOOM=14 MAP_MAX_BOUNDS_KM=15

# Dominios (anota las dos URL que imprime)
railway domain --service backend --port 8080
railway domain --service admin-web --port 8080

# Con las URL: CORS del backend y API del panel
railway variable set --service backend --skip-deploys CORS_ORIGINS=https://<admin-web>.up.railway.app
railway variable set --service admin-web --skip-deploys PORT=8080   VITE_API_URL=https://<backend>.up.railway.app/api/v1

# Subir y desplegar cada carpeta (cada una trae su railway.json)
railway up ./backend --path-as-root --service backend --detach
railway up ./admin-web --path-as-root --service admin-web --detach
```

`railway up` sube el código desde tu computadora. Si prefieres que cada `git push` despliegue
solo, conecta el repositorio en cada servicio (Settings → Source) con los Root Directory y
archivos de configuración de las secciones 2 y 3.

Al terminar, revisa la sección 6 (`/healthz` y que el panel abra) y crea tu administrador
(sección 4). Si `SMTP_HOST=smtp.invalid`, los correos no salen (Railway Free/Trial bloquea SMTP
de todos modos); el resto funciona.

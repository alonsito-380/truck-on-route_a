# Despliegue en Railway (plan Free/Trial)

Tres servicios en un mismo proyecto de Railway, todos desde este repositorio de GitHub:

| Servicio    | Tipo                          | Root Directory | Archivo de configuración  |
| ----------- | ----------------------------- | -------------- | ------------------------- |
| `MySQL`     | Base de datos (plantilla)     | —              | —                         |
| `backend`   | GitHub repo                   | `/backend`     | `/backend/railway.json`   |
| `admin-web` | GitHub repo                   | `/admin-web`   | `/admin-web/railway.json` |

El uso en local no cambia: sin las variables de Railway el backend sigue leyendo `DB_*` de
`backend/.env`, el panel usa el proxy de Vite y la app móvil detecta sola la IP de tu computadora.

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
- **Networking → Generate Domain.** Si te pide puerto, usa el que Railway pone en `PORT`
  (el backend escucha en `process.env.PORT`). Anota la URL: `https://<backend>.up.railway.app`.

`railway.json` construye con el `Dockerfile`, arranca con `node scripts/start-prod.js`
(migraciones y luego el servidor) y revisa la salud en `/healthz`.

**Variables** (pestaña *Variables* del servicio `backend`):

| Variable | Qué poner |
| --- | --- |
| `NODE_ENV` | `production` |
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
| `LOG_LEVEL` | `info` |

No pongas `PORT`: Railway la define solo. `DB_SSL_CA`, `DB_MIGRATOR_*`, `ADMIN_WEB_ORIGIN`,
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

## 3. Servicio `admin-web`

En el proyecto: **+ Create → GitHub Repo →** el mismo repositorio.

**Settings**

- **Source → Root Directory:** `/admin-web`
- **Config-as-code → Railway Config File:** `/admin-web/railway.json`
- **Networking → Generate Domain** (puerto: el de `PORT`). Anota `https://<admin-web>.up.railway.app`.

`railway.json` ejecuta `npm run build` y arranca con `npm start`
(`serve -s dist -l tcp://0.0.0.0:$PORT`, que también resuelve las rutas del panel).

**Variables**

| Variable | Qué poner |
| --- | --- |
| `VITE_API_URL` | `https://<backend>.up.railway.app/api/v1` |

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
  `MAP_ZOOM`, `MAP_MAX_BOUNDS_KM`, `LOG_LEVEL` (+ `RAILWAY_RUN_UID=0` si montas un volumen).
- **admin-web:** `VITE_API_URL`.

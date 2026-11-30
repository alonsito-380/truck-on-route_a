# Truck On Route

Monitoreo en tiempo real de camiones de recolección en **Huauchinango, Puebla**: los ciudadanos
ven en el mapa por dónde va el camión y en cuánto tiempo llega a su colonia y a su domicilio; los
choferes consultan su ruta y su horario; el municipio administra camiones, rutas y asignaciones
desde un panel web.

**Versión final (cierre, 2026-11-30)**: mapas de Google Maps con respaldo automático al mapa
libre, GPS real por JSON u OsmAnd/Traccar con el celular del chofer como respaldo, aviso de
privacidad conforme a la LFPDPPP (2025) con derechos ARCO en la app, panel rediseñado y listo
para Railway. Estado y pendientes: [docs/cierre.md](docs/cierre.md).

| Carpeta | Qué es | Tecnología |
|---|---|---|
| `backend/` | API REST + Socket.IO + endpoint de GPS | Node.js 24, Express 5, MySQL 8.4 (`mysql2`, sin ORM) |
| `mobile/` | App para ciudadanos y choferes | Expo SDK 58 (Expo Go), Expo Router, NativeWind |
| `admin-web/` | Panel del administrador | React + Vite + React Router, Tailwind CSS 4 |

La especificación, el plan y la guía de diseño están en
[`specs/001-garbage-truck-tracking/`](specs/001-garbage-truck-tracking/). La guía para levantar todo
en local y validar cada historia es [quickstart.md](specs/001-garbage-truck-tracking/quickstart.md).

## Requisitos (todo gratuito, sin tarjeta)

- Node.js 24 LTS y npm.
- MySQL Community Server 8.4 LTS instalado en la PC (puerto 3306). En Windows, el instalador de
  MySQL; en macOS, `brew install mysql@8.4`; en Linux, el paquete `mysql-server` 8.4.
- Expo Go en el celular (Android o iPhone), en la misma red Wi-Fi que la computadora.
- [Mailpit](https://mailpit.axllent.org/) para ver los correos de recuperación de contraseña: un
  solo ejecutable que recibe en el puerto 1025 y muestra los correos en `http://localhost:8025`.

## Primer arranque

```bash
# 1. Base de datos (una vez). Cambia __APP_USER_PASSWORD__ por el DB_PASSWORD de backend/.env.
mysql -u root -p < backend/db/create-local-db.sql

# 2. Backend
cd backend
cp .env.example .env        # llena DB_PASSWORD, JWT_ACCESS_SECRET y GPS_KEY_PEPPER (≥ 32 caracteres)
npm install
npm run db:migrate
npm run create-admin        # pide tu nombre, correo y contraseña (no se muestra)
npm run dev                 # http://localhost:3000

# 3. Panel web: entra con tu cuenta y da de alta colonias, rutas, camiones y choferes
cd ../admin-web && cp .env.example .env && npm install && npm run dev   # http://localhost:5173

# 4. App móvil (toma sola la IP de la PC desde Metro; no hace falta editar mobile/.env)
cd ../mobile && cp .env.example .env
npm install && npx expo start           # escanea el QR con Expo Go
```

## Variables de entorno

Cada carpeta tiene su `.env.example`; copia a `.env` y nunca subas el `.env` a git. Las más
importantes del backend:

| Variable | Para qué |
|---|---|
| `DB_PASSWORD` | Contraseña de `app_user` en MySQL |
| `JWT_ACCESS_SECRET`, `GPS_KEY_PEPPER` | Secretos de al menos 32 caracteres |
| `PUSH_DRIVER=socket` | Avisos de llegada como notificaciones locales (funciona en Expo Go) |
| `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025` | Mailpit |
| `MAP_CENTER_LAT`, `MAP_CENTER_LNG`, `MAP_ZOOM` | Dónde abre el mapa en la app y el panel (Huauchinango: `20.1767`, `-98.0525`, `14`) |
| `MAP_PROVIDER`, `GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_MAP_ID` | Google Maps; sin llave se usa el mapa libre ([docs/google-maps.md](docs/google-maps.md)) |
| `PRIVACY_RESPONSIBLE_NAME`, `PRIVACY_RESPONSIBLE_ADDRESS`, `PRIVACY_CONTACT_EMAIL` | Responsable que aparece en el aviso de privacidad |
| `CORS_ORIGINS`, `COOKIE_SAMESITE` | Dominios del panel cuando está en otro dominio (Railway) |
| `DEMO_USER_PASSWORD`, `DEMO_GPS_DEVICE_KEY` | Solo desarrollo: cuentas demo y llave del GPS del simulador |

## Comandos frecuentes

| Dónde | Comando | Qué hace |
|---|---|---|
| `backend/` | `npm run create-admin` | Crea otra cuenta de administrador |
| `admin-web/` | `npm run build` | Compila el panel |
| `mobile/` | `npx expo start --tunnel` | Si el celular no alcanza la PC por la red local |

El guion para presentar al municipio, con plan B, está en [docs/guion-demo.md](docs/guion-demo.md).
Los datos de demostración y el simulador de GPS (`db:seed`, `demo:reset`, `simulate`) son solo
para desarrollo y se niegan a correr en una base con cuentas reales; ver
[quickstart.md](specs/001-garbage-truck-tracking/quickstart.md#solo-desarrollo-datos-de-demostración-y-simulador).

## Calidad

En cada carpeta: `npm run lint` (ESLint + Prettier, sin advertencias) y `npm test`. El backend
necesita la base `recoleccion_test` para las pruebas de integración (`backend/.env.test`). GitHub
Actions corre lo mismo en cada push ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Documentación

| Documento | Contenido |
|---|---|
| [docs/railway.md](docs/railway.md) | Despliegue en Railway (MySQL + backend + panel), variables y comandos |
| [docs/google-maps.md](docs/google-maps.md) | APIs, llave restringida, Map ID, presupuesto y cuotas |
| [docs/conectar-gps.md](docs/conectar-gps.md) | Alta del GPS, URL y formato (JSON y OsmAnd/Traccar), pruebas |
| [docs/aviso-de-privacidad.md](docs/aviso-de-privacidad.md) | Aviso integral y simplificado, conservación de datos |
| [docs/seguridad.md](docs/seguridad.md) | Revisión OWASP Top 10 y `npm audit` |
| [docs/cierre.md](docs/cierre.md) | Cierre del proyecto: URLs, tareas, pruebas, pendientes |
| [docs/cierre-decisiones.md](docs/cierre-decisiones.md) | Decisiones tomadas durante el cierre |

## Producción (opcional)

La opción recomendada es **Railway** ([docs/railway.md](docs/railway.md)). Como alternativa, la carpeta
[deploy/](deploy/) tiene las imágenes Docker, Caddy, los respaldos y el smoke test, y
[deploy/RUNBOOK.md](deploy/RUNBOOK.md) los pasos (VM, BD administrada, DNS, primer despliegue,
rollback y rotación de secretos) para operarlo en un servidor propio. Las decisiones están en
[deployment.md](specs/001-garbage-truck-tracking/deployment.md). Algunos servicios son de pago.

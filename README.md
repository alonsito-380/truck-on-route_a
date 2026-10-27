# Truck On Route

Monitoreo en tiempo real de camiones de recolección: los ciudadanos ven en el mapa por dónde va el
camión y en cuánto tiempo llega a su colonia y a su domicilio; los choferes consultan su ruta y su
horario; el municipio administra camiones, rutas y asignaciones desde un panel web.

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
npm run db:seed             # cuentas admin@demo.local, chofer@demo.local, ciudadano@demo.local
npm run dev                 # http://localhost:3000

# 3. Simulador de GPS (otra terminal)
npm run simulate -- --truck R-01 --loop

# 4. Panel web
cd ../admin-web && cp .env.example .env && npm install && npm run dev   # http://localhost:5173

# 5. App móvil
cd ../mobile && cp .env.example .env   # EXPO_PUBLIC_API_URL=http://<IP-de-la-PC>:3000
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
| `DEMO_USER_PASSWORD`, `DEMO_GPS_DEVICE_KEY` | Contraseña de las cuentas demo y llave del GPS del simulador |

## Comandos frecuentes

| Dónde | Comando | Qué hace |
|---|---|---|
| `backend/` | `npm run demo:reset` | Deja la demostración lista para hoy |
| `backend/` | `npm run simulate -- --speed 40` | Mueve el camión por su ruta ([opciones](backend/README.md#simulador-de-gps)) |
| `admin-web/` | `npm run build` | Compila el panel |
| `mobile/` | `npx expo start --tunnel` | Si el celular no alcanza la PC por la red local |

El guion para presentar al municipio, con plan B, está en [docs/guion-demo.md](docs/guion-demo.md).

## Calidad

En cada carpeta: `npm run lint` (ESLint + Prettier, sin advertencias) y `npm test`. El backend
necesita la base `recoleccion_test` para las pruebas de integración (`backend/.env.test`). GitHub
Actions corre lo mismo en cada push ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Producción (opcional)

No hace falta para la presentación. Si el municipio decide operar el sistema, la carpeta
[deploy/](deploy/) tiene las imágenes Docker, Caddy, los respaldos y el smoke test, y
[deploy/RUNBOOK.md](deploy/RUNBOOK.md) los pasos (VM, BD administrada, DNS, primer despliegue,
rollback y rotación de secretos). Las decisiones están en
[deployment.md](specs/001-garbage-truck-tracking/deployment.md). Algunos servicios son de pago.

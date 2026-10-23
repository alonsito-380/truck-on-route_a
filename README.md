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

## Requisitos (todo gratuito)

- Node.js 24 LTS y npm.
- MySQL Community Server 8.4 LTS instalado en la PC (puerto 3306).
- Expo Go en el celular, en la misma red Wi-Fi que la computadora.
- Mailpit para los correos de recuperación de contraseña (solo desde la historia 4).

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

## Calidad

En cada carpeta: `npm run lint` (ESLint + Prettier, sin advertencias) y `npm test`. El backend
necesita la base `recoleccion_test` para las pruebas de integración (`backend/.env.test`).

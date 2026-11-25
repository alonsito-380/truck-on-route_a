# Backend de Truck On Route

API REST, Socket.IO y endpoint de GPS. Node.js 24, Express 5 y MySQL 8.4 con `mysql2` (sin ORM).
La instalación completa está en el [README de la raíz](../README.md) y en
[quickstart.md](../specs/001-garbage-truck-tracking/quickstart.md).

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor con recarga en `http://localhost:3000` |
| `npm run db:migrate` | Aplica las migraciones de `db/migrations/` |
| `npm run create-admin` | Crea una cuenta de administrador; pide nombre, correo y contraseña (oculta) |
| `npm run db:seed` | **Solo desarrollo.** Datos de demostración (colonias, Ruta Demo, camión R-01 y cuentas `@demo.local`) |
| `npm run demo:reset` | **Solo desarrollo.** Borra el recorrido de hoy de R-01 (posiciones, visitas y avisos) |
| `npm run simulate -- [opciones]` | **Solo desarrollo.** Simulador de GPS (ver abajo) |
| `npm test` | Pruebas unitarias y de integración (necesita `recoleccion_test` y `.env.test`) |
| `npm run lint` | ESLint sin advertencias |

Los tres scripts de desarrollo se niegan a correr si la base tiene cuentas reales (fuera de
`@demo.local`); `--allow-real-data` lo permite a propósito.

## Simulador de GPS

Recorre la ruta asignada a un camión y envía posiciones al endpoint real
(`POST /api/v1/gps/positions`) con la llave del dispositivo. Ctrl+C lo detiene.

```bash
npm run simulate -- --truck R-01 --speed 30 --interval 5 --loop
```

| Opción | Predeterminado | Descripción |
|---|---|---|
| `--truck <número>` | `R-01` | Número económico del camión |
| `--route <id>` | ruta asignada | Ruta a recorrer si el camión no tiene una asignada |
| `--speed <km/h>` | `20` | Velocidad mientras avanza |
| `--interval <s>` | `5` | Segundos entre posiciones. El endpoint acepta 12 por minuto por dispositivo, así que menos de 5 provoca respuestas 429 |
| `--stop-every <m>` | `300` | Hace una parada cada tantos metros (`0` = sin paradas) |
| `--stop-seconds <s>` | `20` | Duración de cada parada |
| `--start-at <%>` | `0` | Empieza a ese porcentaje del recorrido |
| `--pause-at <%>` | — | Deja de enviar al llegar a ese porcentaje, para mostrar "Sin señal" |
| `--pause-seconds <s>` | `400` | Duración de esa pausa (más de 300 s para que aparezca "Sin señal") |
| `--loop` | no | Al terminar vuelve a empezar |
| `--key <llave>` | `DEMO_GPS_DEVICE_KEY` | Llave del dispositivo |
| `--bad-key` | no | Usa una llave inválida para mostrar que el servidor la rechaza (401) |
| `--api-url <url>` | `http://localhost:$PORT` | Servidor al que envía |

## Avisos de llegada (`PUSH_DRIVER`)

- `socket` (local y demo): el servidor emite `notification:show` y la app muestra una notificación
  local. Funciona en Expo Go.
- `expo`: Expo Push Service; solo con un build propio de la app.
- `log`: solo registra el aviso (pruebas automáticas).

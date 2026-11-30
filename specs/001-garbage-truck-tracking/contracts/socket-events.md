# Contrato de eventos en tiempo real (Socket.IO)

Servidor: mismo origen que la API, path `/socket.io`, namespace `/`. Sin polling para el mapa
(constitución §1); transporte `websocket` preferido.

## Conexión y autenticación

- Móvil: `io(API_URL, { auth: { token: accessToken }, transports: ['websocket'] })`.
- Web: `io(API_URL, { withCredentials: true })` (cookie `access_token`).
- JWT inválido/expirado → `connect_error` con `message: "UNAUTHENTICATED"`; el cliente refresca
  el token y reconecta.
- Al conectar, el servidor une el socket a `user:{userId}` y, si es admin, a `admin:monitor`.

## Rooms

| Room | Quién | Contenido |
|---|---|---|
| `user:{userId}` | cada usuario | sesión revocada, cambios de asignación/horario del chofer |
| `colonia:{coloniaId}` | ciudadanos viendo esa colonia | cambios de asignación que afectan la colonia |
| `route:{routeId}` | ciudadanos cuya colonia está en la ruta; chofer | posiciones y ETAs |
| `admin:monitor` | admins | todas las posiciones y estados |

## Cliente → servidor

| Evento | Payload | Ack |
|---|---|---|
| `colonia:subscribe` | `{ coloniaId }` | `{ ok: true, routeIds: [3] }` — el servidor une a `colonia:{id}` y a los `route:{id}` vigentes de esa colonia; deja la colonia anterior |
| `colonia:unsubscribe` | `{ coloniaId }` | `{ ok: true }` |

Tras `colonia:subscribe` el cliente pide el *snapshot* `GET /colonias/:id/live`.

## Servidor → cliente

### `truck:position` → `route:{routeId}`, `admin:monitor`, `user:{driverId}` (chofer de la asignación)

```json
{ "truckId": 7, "routeId": 3,
  "position": { "lat": 19.43, "lng": -99.13, "heading": 90, "speedKmh": 14.2,
                "recordedAt": "2026-10-21T13:05:10.000Z" },
  "progressM": 830, "avgSpeedMps": 2.8,
  "etas": [ { "coloniaId": 10, "status": "approaching", "etaSeconds": 540 },
            { "coloniaId": 11, "status": "passed", "passedAt": "2026-10-21T12:40:00.000Z" } ],
  "displayStatus": "on_route" }
```

ETA del domicilio en el cliente: `max(0, homeProgressM − progressM) / avgSpeedMps`
(`homeProgressM` viene del snapshot). Se emite solo si la posición es más reciente que la última.

### `truck:status` → `route:{routeId}` (si asignado), `admin:monitor`

`{ "truckId": 7, "displayStatus": "no_signal" | "on_route" | "out_of_service" | "idle", "lastReceivedAt": "..." }`
Emitido al cruzar el umbral de 5 min sin señal, al recuperar señal y al cambiar el estado del
camión en el panel.

### `assignment:changed` → `colonia:{id}` de todas las colonias de la ruta, `user:{driverId}` (anterior y nuevo), `admin:monitor`

`{ "routeId": 3, "action": "assigned" | "removed" | "replaced", "truckId": 7 | null, "driverId": 12 | null, "assignedAt": "..." }`
El cliente recarga el snapshot / estado del chofer (SC-005: < 10 s). El servidor también
actualiza la pertenencia de sockets a `route:{id}`.

### `schedule:changed` → `user:{driverId}`

`{ "driverId": 12 }` — el chofer descarga `/driver/me/offline` y reprograma recordatorios.

### `route:changed` → `route:{routeId}`, `admin:monitor`

`{ "routeId": 3 }` — recorrido, colonias u horario editados; recargar snapshot / calendario.

### `notification:show` → `user:{userId}` (solo con `PUSH_DRIVER=socket`)

`{ "type": "eta_10min" | "entered_colonia", "title": "El camión está cerca", "body": "Llega a Centro en aproximadamente 10 minutos", "coloniaId": 10 }`
La app lo muestra como notificación local (`scheduleNotificationAsync` con `trigger: null`). Las
reglas de envío y deduplicación son las mismas que con Expo Push (`notification_logs`).

### `session:revoked` → `user:{userId}`

`{ "sessionId": "01J..." }` — si coincide con la sesión local: borrar tokens y volver al login.
El servidor desconecta los sockets de esa sesión.

# Contrato de ingesta GPS

Endpoint dedicado para los dispositivos GPS de los camiones (constitución §1, FR-009..FR-013).

## `POST /api/v1/gps/positions`

**Headers**

| Header | Valor |
|---|---|
| `Content-Type` | `application/json` |
| `X-Device-Id` | identificador único del dispositivo (`gps_devices.device_uid`) |
| `X-Device-Key` | llave propia del dispositivo (32 bytes en base64url, generada por el admin) |

**Body** — una posición o un lote (máx. 50):

```json
{ "positions": [
  { "lat": 19.432608, "lng": -99.133209, "recordedAt": "2026-10-21T13:05:10Z",
    "speedKmh": 14.2, "heading": 90 }
] }
```

También se acepta un objeto único sin `positions` (`{lat, lng, recordedAt, ...}`).

**Validación**

- `lat` ∈ [−90, 90], `lng` ∈ [−180, 180], `recordedAt` ISO-8601 y no más de 1 min en el futuro
  ni más de 24 h en el pasado; `speedKmh` ∈ [0, 200]; `heading` ∈ [0, 359].
- Comparación de la llave en tiempo constante (`crypto.timingSafeEqual`) contra
  `HMAC-SHA256(key, GPS_KEY_PEPPER)`.

**Respuestas**

| Código | Caso |
|---|---|
| `202 {"accepted": n, "ignoredStale": m}` | guardadas; `ignoredStale` = más antiguas que la última posición (se guardan en histórico, no actualizan la última). Si hubo repetidas se agrega `duplicates` |
| `400 VALIDATION_ERROR` | cuerpo inválido; no se guarda nada |
| `401 DEVICE_UNAUTHORIZED` | dispositivo no registrado, deshabilitado o llave inválida (FR-010, SC-007) |
| `403 TRUCK_RETIRED` | camión dado de baja |
| `429 RATE_LIMITED` | más de 30 peticiones/min por dispositivo + IP, o más de 300/min por IP |

**Sin duplicados**: una posición con el mismo `recordedAt` que otra del mismo camión (en la misma
petición o ya guardada) se descarta.

**Reloj del dispositivo**: si `recordedAt` está en el futuro (hasta el límite de 1 min), se guarda
con la hora del servidor.

## `GET|POST /api/v1/gps/osmand[/:key]` — protocolo OsmAnd / Traccar

Para Traccar Client y rastreadores compatibles con OsmAnd. Parámetros por query string o
formulario: `id` (o `deviceid`) = `gps_devices.device_uid`, `lat`, `lon`, `timestamp` (segundos
o milisegundos Unix, ISO-8601 o `yyyy-MM-dd HH:mm:ss` UTC; si falta se usa la hora del
servidor), `speed` (nudos → km/h, máximo 200), `bearing`/`heading`. También acepta el JSON de
Traccar Client 9+: `{ device_id, location: { timestamp, coords: { latitude, longitude, speed
(m/s), heading } } }`.

La llave es obligatoria y puede ir en la ruta (`/osmand/<llave>`), en `key` o en `X-Device-Key`.
Misma validación, autenticación, límites y efectos que el endpoint JSON. Respuesta: `200 OK`
(texto) o los mismos errores JSON.

## `POST /api/v1/driver/me/positions` — respaldo con el celular del chofer

Sesión de chofer (Bearer). Mismo cuerpo que `/gps/positions`. Solo con asignación activa
(`409 NO_ASSIGNMENT` si no hay). Si el GPS del camión reportó en los últimos 2 minutos responde
`202 {"accepted": 0, "usedDevice": true}` y no guarda nada; si no, guarda las posiciones con
`source = 'phone'` y sigue los mismos efectos: `202 {"accepted": n, "usedDevice": false}`.
Límite: 20 peticiones/min por chofer. Cambia FR-013: el celular del chofer es respaldo, nunca
sustituye a un GPS que funciona.

**Efectos** (en orden): insertar en `truck_positions` → actualizar `trucks.last_*` si es más
reciente → calcular progreso y ETAs (servicio ETA) → actualizar `colonia_visits` → evaluar avisos
(`notification_logs` + Expo Push) → emitir `truck:position` al panel, a las colonias de la ruta
y al chofer de la asignación (ver
[socket-events.md](./socket-events.md)). La respuesta HTTP se envía tras el paso 2; los pasos
3–6 continúan en el mismo proceso sin bloquear al dispositivo (objetivo SC-001: < 5 s
extremo a extremo).

## Simulador

`/backend/scripts/simulate-gps.js --device <uid> --key <key> --route <routeId> --interval 10`
recorre el `path` de una ruta enviando posiciones al endpoint; se usa en `quickstart.md` y en
pruebas de integración.

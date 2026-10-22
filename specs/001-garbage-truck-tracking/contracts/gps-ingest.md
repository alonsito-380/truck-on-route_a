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
| `202 {"accepted": n, "ignoredStale": m}` | guardadas; `ignoredStale` = más antiguas que la última posición (se guardan en histórico, no actualizan la última) |
| `400 VALIDATION_ERROR` | cuerpo inválido; no se guarda nada |
| `401 DEVICE_UNAUTHORIZED` | dispositivo no registrado, deshabilitado o llave inválida (FR-010, SC-007) |
| `403 TRUCK_RETIRED` | camión dado de baja |
| `429 RATE_LIMITED` | más de 12 peticiones/min por dispositivo |

Nunca se usa la ubicación del celular del chofer (FR-013): este es el único endpoint que escribe
posiciones.

**Efectos** (en orden): insertar en `truck_positions` → actualizar `trucks.last_*` si es más
reciente → calcular progreso y ETAs (servicio ETA) → actualizar `colonia_visits` → evaluar avisos
(`notification_logs` + Expo Push) → emitir `truck:position` (ver
[socket-events.md](./socket-events.md)). La respuesta HTTP se envía tras el paso 2; los pasos
3–6 continúan en el mismo proceso sin bloquear al dispositivo (objetivo SC-001: < 5 s
extremo a extremo).

## Simulador

`/backend/scripts/simulate-gps.js --device <uid> --key <key> --route <routeId> --interval 10`
recorre el `path` de una ruta enviando posiciones al endpoint; se usa en `quickstart.md` y en
pruebas de integración.

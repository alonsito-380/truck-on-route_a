# Contrato REST API

Base: `/api/v1` · JSON · nombres de campos en `camelCase` · geometrías GeoJSON (`[lng, lat]`) ·
fechas ISO-8601 UTC. Mensajes de error para el usuario en español.

**Autenticación**: móvil `Authorization: Bearer <accessToken>`; web cookies `access_token` /
`refresh_token` (`httpOnly`, `secure`, `sameSite=strict`). Rol requerido indicado por endpoint
(`public`, `citizen`, `driver`, `admin`, `auth` = cualquier rol autenticado).

**Errores** (formato único):

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "El correo no es válido", "fields": { "email": "Formato inválido" } } }
```

Códigos: `400 VALIDATION_ERROR` · `401 UNAUTHENTICATED` · `403 FORBIDDEN` · `404 NOT_FOUND` ·
`409 CONFLICT` · `422 BUSINESS_RULE` · `429 RATE_LIMITED`.

## Auth

| Método | Ruta | Rol | Cuerpo / Respuesta |
|---|---|---|---|
| POST | `/auth/register` | public | `{fullName, phone, email, password, privacyAccepted: true, privacyVersion}` → `201 {user, accessToken, refreshToken}` (web: cookies). `privacyAccepted≠true` → 400 (FR-002). Rol siempre `citizen` (FR-006). Audita `user.register` |
| POST | `/auth/login` | public | `{email, password, client: "mobile"\|"web", deviceLabel}` → `200 {user, accessToken, refreshToken}`. Cuenta `disabled`/`deleted` → 401. Web: solo `admin` |
| POST | `/auth/refresh` | public | `{refreshToken}` (web: cookie) → `200 {accessToken, refreshToken}` (rotación) |
| POST | `/auth/logout` | auth | revoca la sesión actual → `204` |
| POST | `/auth/password/forgot` | public | `{email}` → `202` siempre (no revela si existe) |
| POST | `/auth/password/reset` | public | `{email, code, newPassword}` → `204`; revoca todas las sesiones; audita `password.reset` |
| GET | `/privacyNotice` | public | `{version, text}` |

Contraseña: mínimo 8 caracteres, al menos una letra y un número.

## Perfil y cuenta (`/me`)

| Método | Ruta | Rol | Notas |
|---|---|---|---|
| GET | `/me` | auth | `{id, role, fullName, phone, email, photoUrl, preferences:{notificationsEnabled, remindersEnabled, theme}, address}` |
| PATCH | `/me` | auth | `{fullName?, phone?, email?}` |
| PUT | `/me/photo` | citizen | `multipart/form-data` `photo` (jpg/png/webp ≤ 5 MB) → `{photoUrl}` |
| GET | `/me/photo` | citizen | imagen |
| PUT | `/me/password` | auth | `{currentPassword, newPassword}`; actual incorrecta → 422 (FR-035); audita `password.change` |
| PATCH | `/me/preferences` | auth | `{notificationsEnabled?, remindersEnabled?, theme?}` |
| PUT | `/me/address` | citizen | `{addressText, location: GeoJSON Point, coloniaId?}` → `{address:{addressText, location, colonia:{id,name}\|null}}`; si `coloniaId` se omite se detecta con la zona |
| GET | `/me/sessions` | auth | `[{id, client, deviceLabel, createdAt, lastUsedAt, current}]` |
| DELETE | `/me/sessions/:id` | auth | cierra esa sesión (FR-037) → `204` |
| POST | `/me/pushTokens` | citizen | `{expoPushToken}` → `204` (ligado a la sesión) |
| DELETE | `/me` | citizen | `{password}` → `204`; anonimiza y revoca todo (FR-056) |

## Colonias y vista del ciudadano

| Método | Ruta | Rol | Notas |
|---|---|---|---|
| GET | `/colonias/search?q=` | citizen | `[{id, name, centroid}]` (máx. 20, sin acentos/mayúsculas) |
| GET | `/colonias/locate?lat=&lng=` | citizen | `{colonia:{id,name,centroid}\|null}`; la coordenada no se guarda (FR-021) |
| GET | `/colonias/:id` | citizen | `{id, name, zone: GeoJSON Polygon, centroid}` |
| GET | `/colonias/:id/live` | citizen | *Snapshot* del mapa (ver abajo) |
| GET | `/colonias/:id/calendar` | citizen | `{colonia, days:[{weekday, approxTime:"07:15", routeName}]}` (FR-031) |

`GET /colonias/:id/live` → una de:

```json
{ "state": "tracking",
  "route": { "id": 3, "name": "Ruta 3", "path": {"type":"LineString","coordinates":[...]},
             "colonias": [{"id": 10, "name": "Centro", "position": 1, "entryProgressM": 1200}] },
  "truck": { "id": 7, "economicNumber": "R-07", "displayStatus": "on_route|no_signal",
             "position": {"lat": 0, "lng": 0, "recordedAt": "...", "receivedAt": "..."},
             "progressM": 830, "avgSpeedMps": 2.8 },
  "eta": { "colonia": {"status": "approaching", "etaSeconds": 540},
           "home": {"status": "approaching", "etaSeconds": 620, "homeProgressM": 2560} | null },
  "etaMayBeInaccurate": false }
```

- `eta.colonia.status`: `approaching` (con `etaSeconds`) · `inside` · `passed` (con `passedAt`) ·
  `scheduled` (con `approxTime: "07:15"`) cuando el camión asignado aún no envía posiciones hoy;
  en ese caso `truck.position`, `truck.progressM` y `eta.home` son `null`.
- Con varias rutas el mismo día se elige la de menor ETA; si ningún camión ha salido, la de
  hora de inicio más temprana.
- `home` solo cuando el usuario es ciudadano y su domicilio está en esa colonia.
- `{"state": "no_truck"}` → "Aún no hay un camión asignado a tu colonia" (FR-017).
- `{"state": "no_service_today", "next": {"date": "2026-10-23", "approxTime": "07:15"}}` (FR-019).
- `{"state": "no_route"}` → colonia sin ruta.

## Chofer (`/driver`)

| Método | Ruta | Rol | Notas |
|---|---|---|---|
| GET | `/driver/me/status` | driver | `{status: "active"\|"inactive", assignment: {assignedAt, truck:{id,economicNumber,plates}, route:{id,name}} \| null}` |
| GET | `/driver/me/today` | driver | Según la asignación vigente (FR-040/041), nunca según el horario semanal: `{serviceToday: true, route:{id,name,path,colonias:[{id,name,position,approxTime}]}, shift:{startTime,endTime}, truck}` · `{serviceToday: false, route:{id,name}, truck, next:{date, startTime}}` si la ruta no opera hoy ("Hoy no hay recolección en tu ruta") · `null` sin asignación |
| GET | `/driver/me/schedule` | driver | `{days:[{weekday, works, startTime?, route?, truck?}]}` (FR-042) |
| GET | `/driver/me/offline` | driver | paquete para guardar en el celular: `{generatedAt, status, today, schedule, routes:[{id,name,path,colonias}], bbox}` (FR-046) |

## Administración (`/admin`, rol `admin`; toda escritura → `audit_logs`)

| Recurso | Rutas | Notas |
|---|---|---|
| Camiones | `GET/POST /admin/trucks`, `GET/PATCH /admin/trucks/:id`, `DELETE /admin/trucks/:id` (baja → `retired`) | POST `{economicNumber, plates, status, deviceUid}` → `201 {truck, deviceKey}`; `deviceKey` se muestra **una sola vez**. El chofer del camión sale de la asignación vigente (FR-048) |
| Dispositivo GPS | `POST /admin/trucks/:id/device/rotateKey` → `{deviceKey}` · `PATCH /admin/trucks/:id/device {deviceUid?, isEnabled?}` | |
| Usuarios | `GET /admin/users?role=&status=&q=&page=` · `POST /admin/users` (`{role: driver\|admin, fullName, phone, email, password}`) · `PATCH /admin/users/:id` (`{fullName?, phone?, role?, status?}`) | Desactivar revoca sesiones (FR-008); cambio de rol revoca sesiones para refrescar permisos |
| Colonias | `GET/POST /admin/colonias`, `PATCH/DELETE /admin/colonias/:id` | `{name, zone: GeoJSON Polygon}`; zona inválida → 400 |
| Rutas | `GET/POST /admin/routes`, `GET/PATCH/DELETE /admin/routes/:id` | `{name, path: LineString, colonias:[{coloniaId, position}], schedules:[{weekday, startTime, endTime}]}`; colonia no intersecada por el recorrido → 422 |
| Asignaciones | `PUT /admin/routes/:id/assignment {truckId, driverId}` (crea o sustituye) · `DELETE /admin/routes/:id/assignment` | Camión no `active` o ya asignado / chofer ocupado → 409 |
| Horarios | `GET /admin/drivers/:id/shifts` · `PUT /admin/drivers/:id/shifts {shifts:[{routeScheduleId, truckId}]}` | Emite `schedule:changed` al chofer |
| Monitoreo | `GET /admin/monitor/trucks` | `[{id, economicNumber, displayStatus, position, route}]` snapshot inicial |
| Ayuda | `GET/POST/PATCH/DELETE /admin/faqs[/:id]` · `PUT /admin/contactInfo` | |
| Configuración | `GET/PATCH /admin/settings` | `defaultAvgSpeedKmh`, aviso de privacidad |
| Auditoría | `GET /admin/auditLogs?from=&to=&userId=&action=&page=` | solo lectura |

## Ayuda

| Método | Ruta | Rol |
|---|---|---|
| GET | `/help/faqs` | citizen |
| GET | `/help/contact` | citizen |

## Sistema y configuración pública

| Método | Ruta | Rol | Notas |
|---|---|---|---|
| GET | `/healthz` (sin prefijo `/api/v1`) | public | `200 {status:"ok", db:"ok"}`; `503` si la BD no responde en 2 s |
| GET | `/readyz` (sin prefijo) | public | además verifica que los *jobs* corrieron hace < 2 min |
| GET | `/config/public` | public | `{mapStyleUrl, mapStyleDarkUrl, privacyNoticeVersion, minAppVersion}` (`mapStyleDarkUrl` se usa con el tema oscuro); la app lo lee al iniciar (R21) y pide actualizar si su versión es menor que `minAppVersion` |

## Paginación

Listas admin: `?page=1&pageSize=25` → `{items:[...], page, pageSize, total}`.

## Agregados en el cierre (Fase 5)

| Método y ruta | Rol | Descripción |
|---|---|---|
| `GET /me/export` | todos | Copia de los datos personales del usuario en JSON (derecho de acceso y portabilidad). Sin contraseñas ni tokens. `Cache-Control: no-store`. Límite: 5/min |
| `PUT /me/privacy` `{ version }` | todos | Registra la aceptación del aviso de privacidad vigente. `409 PRIVACY_VERSION_CHANGED` si `version` no es la vigente |
| `GET /me` | todos | Ahora incluye `privacy: { version, acceptedAt }` |
| `GET /privacyNotice` | público | Ahora devuelve `{ version, text (simplificado), integral, responsible, updatedAt }` |
| `GET /config/public` | público | Ahora incluye `mapProvider` (`google` \| `maplibre`), `googleMapsApiKey` y `googleMapsMapId` |
| `GET /admin/dashboard` | admin | Indicadores: `trucks { total, on_route, no_signal, out_of_service, idle }`, `routesToday`, `activeAssignments`, `citizens`, `noticesToday` |
| `GET /admin/trucks?q=&displayStatus=` | admin | Búsqueda por número, placas, GPS, ruta o chofer, y filtro por estado |
| `POST /driver/me/positions` | driver | Respaldo de ubicación desde el celular (ver [gps-ingest.md](./gps-ingest.md)) |
| `GET\|POST /gps/osmand[/:key]` | dispositivo | Protocolo OsmAnd / Traccar (ver [gps-ingest.md](./gps-ingest.md)) |

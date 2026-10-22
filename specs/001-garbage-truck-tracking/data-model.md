# Data Model: Monitoreo en tiempo real de camiones de recolección

**Feature**: `001-garbage-truck-tracking` | **Fecha**: 2026-10-21 | **Plan**: [plan.md](./plan.md)

MySQL 8.4, motor InnoDB, `utf8mb4`. Tablas y columnas en `snake_case` (constitución §4). Todas las
fechas/hora en UTC (`DATETIME(3)`); la conversión a hora local usa `APP_TIMEZONE`. Geometrías con
SRID 4326 (`POINT`, `POLYGON`, `LINESTRING`) y orden de ejes lat/long según MySQL 8; en la API
se intercambian como GeoJSON (`[lng, lat]`). Todas las consultas son SQL nativo con
marcadores `?` en `/backend/src/models`.

## Diagrama de relaciones

```text
users 1─* sessions
users 1─0..1 addresses *─0..1 colonias
users 1─* push_tokens
users 1─* notification_logs
users(driver) 1─* driver_shifts *─1 route_schedules *─1 routes
trucks 1─1 gps_devices
trucks 1─* truck_positions
routes 1─* route_colonias *─1 colonias
routes 1─* route_schedules
routes 1─* route_assignments *─1 trucks, *─1 users(driver)
trucks 1─* colonia_visits *─1 colonias
users(admin) 1─* audit_logs
faqs, contact_info, app_settings (independientes)
```

---

## users

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT UNSIGNED PK AI | |
| role | ENUM('citizen','driver','admin') | NOT NULL; registro público solo crea `citizen` (FR-006) |
| status | ENUM('active','disabled','deleted') | NOT NULL DEFAULT 'active' |
| full_name | VARCHAR(120) NULL | requerido salvo `deleted` |
| phone | VARCHAR(20) NULL | requerido para `citizen`; formato E.164 o 10 dígitos MX |
| email | VARCHAR(254) NULL | UNIQUE; minúsculas; `NULL` tras eliminar cuenta (permite re-registro) |
| password_hash | CHAR(60) NULL | bcrypt ≥ 10 rondas (se usan 12) |
| photo_path | VARCHAR(255) NULL | clave del objeto en el almacenamiento (`photos/{userId}/{uuid}.webp`; R2 en producción, `UPLOADS_DIR` en desarrollo) |
| notifications_enabled | TINYINT(1) | DEFAULT 1 (avisos de llegada, ciudadano) |
| reminders_enabled | TINYINT(1) | DEFAULT 1 (recordatorios, chofer) |
| theme | ENUM('light','dark','system') | DEFAULT 'system' |
| privacy_accepted_at | DATETIME(3) NULL | NOT NULL para `citizen` creados por registro (FR-002) |
| privacy_version | VARCHAR(20) NULL | versión del aviso aceptado |
| created_at / updated_at | DATETIME(3) | |
| deleted_at | DATETIME(3) NULL | fecha de eliminación de cuenta |

Índices: `UNIQUE(email)`, `INDEX(role, status)`.

**Estados**: `active → disabled` (admin, FR-008; revoca sesiones) · `disabled → active` (admin) ·
`active → deleted` (ciudadano, FR-056: anula `full_name, phone, email, password_hash,
photo_path`, borra `addresses`, `push_tokens`, `sessions`; `notification_logs` y `audit_logs`
conservan solo el `user_id` numérico, sin datos personales). `deleted` es terminal.

**Estado del chofer** (Activo/Inactivo, FR-040) **no se guarda**: se deriva de si existe una
`route_assignments` vigente con `driver_id = users.id`.

## sessions

| Columna | Tipo | Reglas |
|---|---|---|
| id | CHAR(26) PK | ULID; va como `sid` en el JWT |
| user_id | BIGINT UNSIGNED FK→users | ON DELETE CASCADE |
| client | ENUM('mobile','web') | |
| device_label | VARCHAR(120) | p. ej. "Android · Pixel 7" (para FR-037) |
| refresh_token_hash | CHAR(64) | SHA-256; rota en cada refresh |
| created_at / last_used_at | DATETIME(3) | |
| revoked_at | DATETIME(3) NULL | sesión cerrada (manual, remota o por desactivación) |

Índices: `INDEX(user_id, revoked_at)`, `UNIQUE(refresh_token_hash)`.

## password_resets

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| user_id | FK→users | CASCADE |
| code_hash | CHAR(64) | SHA-256 del código de 6 dígitos |
| expires_at | DATETIME(3) | creación + 60 min |
| attempts | TINYINT | máx. 5 |
| used_at | DATETIME(3) NULL | |

Una solicitud nueva invalida las anteriores del usuario.

## addresses (Domicilio)

| Columna | Tipo | Reglas |
|---|---|---|
| user_id | BIGINT UNSIGNED PK FK→users | uno por ciudadano |
| address_text | VARCHAR(255) | detectada o capturada |
| colonia_id | FK→colonias NULL | calculada con `ST_Contains`; editable; `NULL` si el punto no cae en ninguna (edge case) |
| location | POINT SRID 4326 NOT NULL | punto del domicilio (clarificación) |
| updated_at | DATETIME(3) | |

`SPATIAL INDEX(location)` no se requiere (búsquedas por `colonia_id`). `INDEX(colonia_id)`.
La proyección del domicilio sobre el recorrido (`home_progress_m`) se calcula al vuelo en el
servicio de ETA por ruta y se cachea en memoria (no se persiste, porque depende de la ruta).

## push_tokens

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| user_id | FK→users | CASCADE |
| session_id | FK→sessions | CASCADE (cerrar sesión elimina el token) |
| expo_push_token | VARCHAR(255) | UNIQUE |
| created_at | DATETIME(3) | |

## colonias

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| name | VARCHAR(120) | NOT NULL; UNIQUE |
| zone | POLYGON SRID 4326 NOT NULL | polígono válido (`ST_IsValid`), sin auto-intersecciones |
| centroid | POINT SRID 4326 NOT NULL | calculado al guardar; centrar mapa |
| is_active | TINYINT(1) | DEFAULT 1 |
| created_at / updated_at | DATETIME(3) | |

Índices: `SPATIAL INDEX(zone)`, `UNIQUE(name)`, `FULLTEXT` no requerido (búsqueda `LIKE 'x%'`
sobre `name` + normalización sin acentos en columna generada `name_search`).

## routes

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| name | VARCHAR(80) | UNIQUE (p. ej. "Ruta 3") |
| path | LINESTRING SRID 4326 NOT NULL | recorrido dibujado por el admin |
| path_length_m | INT | calculado al guardar |
| is_active | TINYINT(1) | DEFAULT 1 |
| created_at / updated_at | DATETIME(3) | |

## route_colonias

| Columna | Tipo | Reglas |
|---|---|---|
| route_id | FK→routes | PK compuesta (route_id, colonia_id) |
| colonia_id | FK→colonias | |
| position | SMALLINT | orden en la ruta; UNIQUE(route_id, position) |
| entry_progress_m | INT | metros a lo largo de `path` donde entra a la zona |
| exit_progress_m | INT | metros donde sale |

Validación: el recorrido debe intersecar la zona de cada colonia de la ruta; el orden de
`entry_progress_m` debe coincidir con `position` (si no, se advierte al admin).
Índice: `INDEX(colonia_id)`.

## route_schedules (días y horario de la ruta — fuente única del calendario)

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| route_id | FK→routes | CASCADE |
| weekday | TINYINT | 1=lunes … 7=domingo; UNIQUE(route_id, weekday) |
| start_time | TIME | hora local de inicio |
| end_time | TIME | > start_time |

El horario aproximado por colonia (FR-031) se deriva: `start_time + (entry_progress_m /
velocidad_predeterminada)`, redondeado a 15 min.

## driver_shifts (Horario semanal del chofer)

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| driver_id | FK→users (role=driver) | |
| route_schedule_id | FK→route_schedules | define día, ruta y hora de inicio → mismo dato que el calendario (FR-051) |
| truck_id | FK→trucks | camión de ese día |

Índices: `UNIQUE(route_schedule_id)` (un chofer por ruta y día), `INDEX(driver_id)`.
Restricción en servicio: un chofer no puede tener dos turnos el mismo `weekday`.

## trucks

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| economic_number | VARCHAR(20) | UNIQUE |
| plates | VARCHAR(15) | UNIQUE |
| status | ENUM('active','maintenance','out_of_service','retired') | `retired` = dado de baja |
| default_driver_id | FK→users NULL | chofer asignado al camión (FR-048) |
| last_lat / last_lng | DECIMAL(9,6) NULL | última posición conocida (FR-011) |
| last_recorded_at | DATETIME(3) NULL | hora del GPS |
| last_received_at | DATETIME(3) NULL | hora de recepción; base de "Sin señal" |
| last_speed_kmh | DECIMAL(5,1) NULL | |
| created_at / updated_at | DATETIME(3) | |

**Estado mostrado** (no persistido; calculado): `out_of_service` si `status ∈ {maintenance,
out_of_service}` · `no_signal` si `now − last_received_at > 5 min` · `on_route` si tiene
asignación vigente · `idle` en otro caso. `retired` no se muestra ni acepta posiciones.

## gps_devices

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| truck_id | FK→trucks | UNIQUE (un dispositivo por camión) |
| device_uid | VARCHAR(64) | UNIQUE; identificador único (IMEI u otro) |
| key_hash | CHAR(64) | HMAC-SHA256(llave, `GPS_KEY_PEPPER`) |
| is_enabled | TINYINT(1) | DEFAULT 1 |
| key_rotated_at | DATETIME(3) | |
| last_seen_at | DATETIME(3) NULL | |

## truck_positions

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT UNSIGNED PK AI | |
| truck_id | BIGINT FK→trucks | |
| recorded_at | DATETIME(3) | hora reportada por el GPS; ≤ now + 1 min |
| received_at | DATETIME(3) | |
| lat / lng | DECIMAL(9,6) | lat ∈ [−90, 90], lng ∈ [−180, 180] |
| speed_kmh | DECIMAL(5,1) NULL | |
| heading | SMALLINT NULL | 0–359 |
| route_id | BIGINT NULL | ruta vigente al recibirla |
| progress_m | INT NULL | progreso sobre el recorrido |

Índices (constitución §3): `INDEX(truck_id, recorded_at)`, `INDEX(recorded_at)` (purga).
Retención: 30 días (FR-057); nunca se expone como historial.

## route_assignments (Asignación)

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| route_id | FK→routes | |
| truck_id | FK→trucks | `status = active` al asignar |
| driver_id | FK→users (role=driver, status=active) | |
| assigned_at | DATETIME(3) | mostrada al chofer (FR-041) |
| assigned_by | FK→users (admin) | |
| unassigned_at | DATETIME(3) NULL | `NULL` = vigente |
| active_route_id | BIGINT GENERATED ALWAYS AS (IF(unassigned_at IS NULL, route_id, NULL)) STORED | `UNIQUE` → máx. una asignación vigente por ruta (clarificación) |
| active_truck_id | ídem con truck_id | `UNIQUE` → un camión no está en dos rutas a la vez |

Transiciones: *crear* (vigente) → *quitar* (`unassigned_at = now`). Sustituir camión = quitar +
crear en una transacción. Cada transición emite `assignment:changed` y escribe `audit_logs`.

## colonia_visits

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| service_date | DATE | fecha local |
| truck_id / route_id / colonia_id | FKs | UNIQUE(service_date, route_id, colonia_id) |
| entered_at | DATETIME(3) | primera posición dentro de la zona |
| left_at | DATETIME(3) NULL | primera posición posterior fuera de la zona con progreso > `exit_progress_m` |

Sustenta "ya pasó a las HH:MM" (FR-025, usa `entered_at`) y el aviso de entrada.

## notification_logs (Aviso enviado)

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT PK AI | |
| user_id | BIGINT NULL | anónimo tras eliminar cuenta |
| colonia_id | FK→colonias | |
| type | ENUM('eta_10min','entered_colonia') | |
| service_date | DATE | |
| sent_at | DATETIME(3) | |

`UNIQUE(user_id, type, service_date)` + `INSERT IGNORE` → máximo una vez por día (FR-029, SC-004).

## faqs / contact_info

- `faqs`: `id`, `question VARCHAR(255)`, `answer TEXT`, `position SMALLINT`, `is_published`,
  `updated_at`.
- `contact_info`: fila única (`id = 1`): `phone VARCHAR(20)`, `email VARCHAR(254)`,
  `office_hours VARCHAR(120) NULL`, `updated_at`.

## app_settings

Clave/valor para parámetros operativos editables: `default_avg_speed_kmh`, `privacy_notice_version`,
`privacy_notice_text`. Los umbrales fijos de la spec (5 min "Sin señal", 10 min aviso, 30 días,
20:00 recordatorio) son constantes en `/backend/src/config/constants.js`.

## schema_migrations

| Columna | Tipo | Reglas |
|---|---|---|
| version | VARCHAR(100) PK | nombre del archivo `NNN_descripcion.sql` |
| applied_at | DATETIME(3) | |
| checksum | CHAR(64) | SHA-256 del archivo; si cambia un archivo ya aplicado, `db:migrate` falla |

Las migraciones las aplica `scripts/migrate.js` con el usuario `migrator`. En producción
siguen el patrón expand/contract ([deployment.md §2](./deployment.md#2-servidor)).

## audit_logs

| Columna | Tipo | Reglas |
|---|---|---|
| id | BIGINT UNSIGNED PK AI | |
| user_id | BIGINT NULL | admin que actúa (o ciudadano en eliminación de cuenta) |
| action | VARCHAR(60) | p. ej. `truck.create`, `assignment.remove`, `user.disable` |
| entity_type / entity_id | VARCHAR(40) / BIGINT NULL | |
| details | JSON NULL | sin datos personales |
| created_at | DATETIME(3) | |

Índices: `INDEX(created_at)`, `INDEX(user_id, created_at)`. Se inserta en la misma transacción
que la operación (SC-010).

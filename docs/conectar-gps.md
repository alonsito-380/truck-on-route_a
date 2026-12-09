# Conectar el GPS de un camión

Cada camión tiene **un GPS** con un **identificador** (lo eliges tú, por ejemplo el IMEI) y una
**llave** secreta que genera el panel. Cada posición que manda el GPS se guarda en MySQL
(`truck_positions`), actualiza la última posición del camión y se transmite al instante por
Socket.IO al panel (Monitoreo), a los ciudadanos de las colonias de su ruta y al chofer.

Hay dos formas de mandar posiciones; usa la que permita tu dispositivo:

| Forma | Para qué dispositivos | Ruta |
| --- | --- | --- |
| **OsmAnd / Traccar** | App **Traccar Client** (Android/iPhone) y rastreadores que permiten configurar una URL "OsmAnd" | `/api/v1/gps/osmand/<LLAVE>` |
| **JSON nativo** | Dispositivos o scripts que pueden mandar encabezados HTTP | `POST /api/v1/gps/positions` con `X-Device-Id` y `X-Device-Key` |

**La ubicación solo viene del GPS del camión.** La app del chofer no manda la ubicación del
celular ni pide permiso de ubicación: si el GPS del camión deja de reportar, el camión aparece
como "Sin señal" en la app y en el panel hasta que vuelva.

> Los GPS que solo hablan protocolos binarios (GT06, TK103, Teltonika, etc.) no pueden mandar
> HTTP directo; necesitan un servidor Traccar intermedio que reenvíe en formato OsmAnd. La app
> Traccar Client o un rastreador compatible con OsmAnd no lo necesitan.

---

## 1. Dar de alta el camión y su GPS en el panel

1. Entra al panel → **Camiones** → **Registrar camión**.
2. Llena **Número económico**, **Placas**, **Estado** e **Identificador del GPS**:
   - En Traccar Client es el campo **Identificador del dispositivo** (*Device identifier*).
   - En un rastreador, normalmente su **IMEI** o **ID**.
   - Máximo 64 caracteres; debe coincidir exactamente con lo que manda el dispositivo.
3. Al guardar aparece **una sola vez** la ventana **Llave del GPS de …**. **Cópiala** y guárdala en
   un lugar seguro (por ejemplo, un gestor de contraseñas). El sistema solo guarda una huella
   de la llave; si la pierdes, usa **Nueva llave** (la anterior deja de funcionar al instante).

La llave tiene 43 caracteres (letras, números, `-` y `_`), así que se puede poner tal cual en una URL.

## 2. Qué URL configurar

| Dónde corre el backend | URL base |
| --- | --- |
| **Railway** | `https://<backend>.up.railway.app` (HTTPS, puerto 443) |
| **Local** (misma red Wi-Fi) | `http://<IP de tu computadora>:3000`, por ejemplo `http://192.168.1.20:3000` |

En local, el GPS debe estar en la **misma red** que la computadora (un celular con Traccar
Client conectado al mismo Wi-Fi). Un rastreador con SIM no puede llegar a tu computadora: pruébalo
contra Railway.

### Opción A: Traccar Client (recomendada para empezar)

1. Instala **Traccar Client** en un celular que viaje en el camión.
2. Configura:
   - **Identificador del dispositivo**: el mismo "Identificador del GPS" del panel.
   - **URL del servidor**: `https://<backend>.up.railway.app/api/v1/gps/osmand/<LLAVE>`
     (en local: `http://192.168.1.20:3000/api/v1/gps/osmand/<LLAVE>`).
   - **Precisión de ubicación**: Alta.
   - **Intervalo**: `10` segundos (el sistema acepta hasta 30 posiciones por minuto por
     dispositivo).
   - **Distancia**: `0`; **Ángulo**: `0`.
   - **Almacenamiento sin conexión** (*Offline buffering*): activado. Al recuperar señal manda
     las posiciones pendientes; las repetidas se descartan solas.
3. Activa **Estado del servicio**. Desactiva la optimización de batería para Traccar Client en
   el celular, o Android lo detendrá.

### Opción B: rastreador con protocolo OsmAnd

Configura en el rastreador (por SMS o su programa de configuración):

- **Servidor / URL**: `https://<backend>.up.railway.app/api/v1/gps/osmand/<LLAVE>`
- **Puerto**: `443` (HTTPS). Railway no expone otros puertos, así que el puerto 5055 típico de
  Traccar **no** se usa.
- **Protocolo**: OsmAnd (HTTP GET o POST).
- **ID del dispositivo**: el "Identificador del GPS" del panel.

El servidor acepta estos parámetros (por GET en la URL o por POST como formulario):

| Parámetro | Significado |
| --- | --- |
| `id` (o `deviceid`) | Identificador del GPS |
| `lat`, `lon` | Latitud y longitud en grados decimales |
| `timestamp` | Hora del dispositivo: segundos Unix, milisegundos o `aaaa-mm-dd hh:mm:ss` (UTC). Si falta, se usa la hora del servidor |
| `speed` | Velocidad en **nudos** (se convierte a km/h) |
| `bearing` (o `heading`) | Rumbo en grados |
| `key` | La llave, si no puedes ponerla en la ruta |

También acepta el JSON de Traccar Client 9+ (`device_id` y `location.coords`). Responde
`200 OK` si se aceptó.

### Opción C: JSON nativo

```http
POST /api/v1/gps/positions
Content-Type: application/json
X-Device-Id: <identificador del GPS>
X-Device-Key: <LLAVE>

{ "lat": 20.1767, "lng": -98.0525, "recordedAt": "2026-11-30T15:04:05Z", "speedKmh": 18, "heading": 90 }
```

Acepta una posición o `{ "positions": [ … ] }` con hasta 50. Responde
`202 {"accepted": n, "ignoredStale": m}` (y `duplicates` si había repetidas).

## 3. Reglas que aplica el servidor

| Caso | Respuesta |
| --- | --- |
| Identificador inexistente, GPS desactivado o llave incorrecta | `401 DEVICE_UNAUTHORIZED` (no dice cuál de las tres falló) |
| Camión dado de baja | `403 TRUCK_RETIRED` |
| Coordenadas fuera de rango, hora más de 1 min en el futuro o más de 24 h en el pasado | `400 VALIDATION_ERROR`, no se guarda nada |
| Más de 30 peticiones por minuto del mismo GPS (o 300 de la misma IP) | `429 RATE_LIMITED` |
| Posición con la misma hora que otra ya guardada | Se descarta (sin duplicados) |
| Posición más vieja que la última conocida | Se guarda en el historial pero no mueve el camión |
| Reloj del GPS adelantado menos de 1 min | Se guarda con la hora del servidor |

Las posiciones se borran automáticamente a los **30 días** (`POSITION_RETENTION_DAYS`).

## 4. Probar que llegan las posiciones

1. **Con curl** (sustituye los valores; en Windows usa Git Bash):

   ```bash
   curl "https://<backend>.up.railway.app/api/v1/gps/osmand/<LLAVE>?id=<ID>&lat=20.1767&lon=-98.0525&speed=10&bearing=90"
   ```

   Debe responder `OK`. Si responde `401`, revisa el identificador y la llave (o genera una
   **Nueva llave**). `429`: espera un minuto.
2. En el panel, **Inicio**: el camión aparece en el mapa y en la lista con "Última señal: hace
   unos segundos". Si tiene ruta y chofer asignados, cambia a **En ruta**.
3. En **Camiones**, la columna del GPS muestra la última vez que reportó.
4. En la app del ciudadano (colonia de la ruta del camión) el camión se mueve y el tiempo de
   llegada se actualiza; en la app del chofer, el camión se mueve en el mapa de **Hoy**.
5. Si deja de reportar 5 minutos, el camión pasa a **Sin señal** en el panel y en la app.

### Comprobar en la base de datos (local)

```sql
SELECT recorded_at, received_at, lat, lng, speed_kmh, source
FROM truck_positions
WHERE truck_id = (SELECT id FROM trucks WHERE economic_number = 'R-01')
ORDER BY recorded_at DESC LIMIT 10;
```

`source` siempre es `device` (GPS del camión); las filas `phone` antiguas venían del respaldo
del celular, que ya no existe.

## 5. La app del chofer

- El chofer entra con la cuenta que le creó el administrador y ve **Hoy**: su ruta en el mapa,
  sus colonias en orden, su camión asignado y el estado del camión (según el GPS del camión).
- **Iniciar ruta / Terminar ruta** registra la hora de inicio y fin del recorrido del día; el
  panel lo recibe al momento.
- **Reportar un problema** (camión descompuesto, calle cerrada u otro, con comentario) llega al
  panel: aviso en **Inicio** y en la lista de **Camiones**, donde el administrador lo marca como
  atendido.
- La app del chofer **no** usa la ubicación del celular; el endpoint de respaldo que existía
  (`POST /api/v1/driver/me/positions`) se quitó.

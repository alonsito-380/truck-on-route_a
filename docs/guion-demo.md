# Guion de la demostración

Presentación de Truck On Route al municipio de Huauchinango, en local y sin servicios de pago,
con **cuentas y datos reales** (no hay cuentas de demostración). Duración aproximada: 20 minutos.
Se necesitan tres pantallas: la terminal, el panel web en el navegador y la app en un celular con
Expo Go (si hay un segundo celular, uno para el ciudadano y otro para el chofer).

## Preparación (una vez, días antes)

1. Crea tu cuenta de administrador: `cd backend && npm run create-admin` (pide nombre, correo y
   contraseña; la contraseña no se muestra).
2. En el panel (`http://localhost:5173`), con esa cuenta, da de alta en este orden:
   1. **Colonias**: solo escribe el nombre (ej. "5 de Octubre") y pulsa **Buscar en el mapa**
      (ver [Crear colonias y rutas](#crear-colonias-y-rutas) abajo).
   2. **Rutas**: elige las colonias en el orden en que pasa el camión; el recorrido por las calles
      se genera solo. Pon los días y el horario.
   3. **Camiones**: número económico, placas y el identificador del GPS. Copia la **llave del
      GPS** que aparece una sola vez y configúrala en el dispositivo o en Traccar Client
      ([conectar-gps.md](./conectar-gps.md)).
   4. **Choferes**: nombre, teléfono, correo y contraseña inicial.
   5. En **Rutas**, asigna a cada ruta su camión y su chofer; en **Horarios**, los turnos.
   6. En **Ayuda**, el teléfono, el correo y el horario de atención reales del servicio de limpia.
3. En el celular del ciudadano: crea una cuenta desde la app (**Crear cuenta**) y, en Mi cuenta →
   Mi perfil, fija un domicilio dentro de una colonia con ruta.
4. En el celular del chofer: entra con la cuenta que creaste en el panel.

## Crear colonias y rutas

Ya no se dibuja nada a mano (el dibujo queda como opción **Avanzado**).

**Colonia por nombre**

1. **Colonias → Nueva colonia**, escribe el nombre y pulsa **Buscar en el mapa** (o Enter).
2. El panel pregunta a OpenStreetMap por "‹nombre›, Huauchinango, Puebla, México", solo dentro del
   área de Huauchinango:
   - Si OpenStreetMap tiene el **contorno** de la colonia, ese contorno es la zona.
   - Si solo tiene un **punto**, la zona es un círculo de 300 m; mueve el control **Radio de la
     zona** (100–1000 m) para ajustarlo.
   - Si hay **varios lugares** con ese nombre, aparece la lista para elegir el correcto. Los que
     son solo una calle se marcan "Es una calle": no se usan si no los eliges tú.
   - Si **no encuentra nada**, da un clic en el mapa en el centro de la colonia (también con el
     botón **Marcar el centro en el mapa**) y ajusta el radio.
3. Revisa la zona en el mapa y pulsa **Guardar colonia**.

La búsqueda se guarda en la base: la misma colonia no se vuelve a preguntar a OpenStreetMap.
Muchas colonias de Huauchinango no están en OpenStreetMap como área (por ejemplo, "5 de Octubre"
solo aparece como calle); para ellas usa el clic en el mapa.

**Ruta automática**

1. **Rutas → Nueva ruta**, escribe el nombre.
2. Agrega las colonias y ordénalas **arrastrándolas** (o con las flechas Subir/Bajar).
3. Con cada cambio, el panel genera el recorrido por las calles (OSRM, perfil de auto) pasando
   por el centro de cada colonia en ese orden, y lo muestra en el mapa con su longitud.
4. Si no te convence, pulsa **Volver a generar**. Si OSRM no responde, el panel une los centros en
   línea recta y lo avisa; si el recorrido no entra a alguna colonia, también lo avisa.
5. Marca los días y el horario y pulsa **Guardar ruta**.

El GPS real del camión se sigue viendo en vivo y el tiempo de llegada y los avisos usan estas
zonas y recorridos igual que antes: al guardar, el sistema mide dónde entra y sale el camión de
cada colonia sobre el recorrido generado.

**Colonias guardadas sin área**: al arrancar en Railway (y con `npm run colonias:repair` en
local), las zonas que quedaron sin área o como una línea delgada se reemplazan por el contorno de
OpenStreetMap del área con ese nombre o, si no hay, por un círculo de 300 m en su propio centro.
Así se corrigió "5 de octubre". Después guarda de nuevo las rutas que la usen.

## Antes de empezar (30 minutos antes)

1. Revisa en `backend/.env`: `PUSH_DRIVER=socket`, el mapa en Huauchinango
   (`MAP_CENTER_LAT=20.1767`, `MAP_CENTER_LNG=-98.0525`, `MAP_ZOOM=14`), `GOOGLE_MAPS_API_KEY`
   (la llave de desarrollo, [google-maps.md](./google-maps.md); sin ella se ve el mapa libre) y
   los datos `PRIVACY_*` del responsable.
   Si presentas desde Railway, usa sus URL y pon `EXPO_PUBLIC_API_URL` en `mobile/.env`.
2. Arranca MySQL y Mailpit (`http://localhost:8025`), luego `cd backend && npm run dev`.
3. Panel: `cd admin-web && npm run dev` y entra con tu cuenta de administrador.
4. App: `cd mobile && npx expo start` y escanea el QR con Expo Go. No hace falta escribir la IP:
   la app usa la de la computadora que corre Metro. Acepta el permiso de notificaciones.
5. Sube el volumen del celular y desactiva "No molestar".

**Sin GPS instalado todavía**: el simulador puede mover el camión real, pero escribe posiciones de
prueba en la base. Por eso pide `--allow-real-data` y la llave del GPS del camión:

```bash
cd backend
npm run simulate -- --allow-real-data --truck <número económico> --key <llave del GPS> --speed 40 --interval 5
```

Ese día la app mostrará el recorrido simulado (y "ya pasó por tu colonia" al terminar), así que
ensaya y presenta en un horario en el que no confunda a nadie.

## Paso a paso

| # | Qué hacer | Qué se ve | Qué decir |
|---|---|---|---|
| 1 | Panel en **Inicio** | Tarjetas (en ruta, sin señal, rutas de hoy, avisos), el mapa de Google de Huauchinango con los camiones y la lista con búsqueda | "El municipio ve toda la flota y el día en una sola pantalla." |
| 2 | Botón **Satélite** y de vuelta a **Mapa**; cambiar a tema oscuro arriba a la derecha | La imagen satelital con las calles en español; el panel en oscuro | "Se reconocen las calles y las colonias como se ven desde arriba." |
| 3 | Celular del ciudadano en **Mapa** | Su colonia, la ruta y el próximo paso del camión | "El ciudadano no tiene que salir a esperar." |
| 4 | Encender el GPS del camión (o el simulador de arriba) | El camión se mueve a la vez en el panel y en el celular; el tiempo estimado baja | "El GPS del camión reporta su posición en tiempo real." |
| 5 | Esperar a que falten ~10 minutos | Llega el aviso "El camión está cerca: llega a … en aproximadamente 10 minutos" | "Cada aviso llega una sola vez al día." |
| 6 | Esperar a que entre a la colonia | Llega "El camión ya está en tu colonia" | |
| 7 | Apagar el GPS (o Ctrl+C en el simulador) 5 minutos | El camión cambia a "Sin señal" (ícono y texto, no solo color) y el tiempo muestra la advertencia | "Si el GPS pierde señal, nadie ve datos falsos." |
| 8 | En el panel, **Rutas** → la ruta → quitar la asignación; luego asignarla de nuevo | En menos de 10 s el ciudadano ve "Sin camión asignado" y después vuelve a ver el camión | "Los cambios del panel se ven al instante." |
| 9 | En el celular del chofer, ver **Hoy** y **Mi horario**; activar el modo avión y reabrir la app | "Activo", el camión, las colonias en orden y el mapa; sin conexión aparece "Sin conexión: mostrando datos guardados" | "El chofer no depende de tener datos." |
| 10 | `npm run simulate -- --allow-real-data --truck <número económico> --bad-key` | La terminal muestra respuestas 401 y no se guarda nada | "Solo los GPS registrados pueden reportar posiciones." |
| 11 | En **Hoy** del chofer: **Iniciar ruta** y luego **Reportar un problema** → "Calle cerrada" con un comentario | En el panel, **Inicio** y **Camiones** muestran el aviso al momento; "Marcar como atendido" lo quita | "El chofer avisa en un toque; la ubicación solo viene del GPS del camión." |
| 12 | En la app del ciudadano: Mi cuenta → Privacidad | Aviso simplificado/integral, Descargar mis datos, Eliminar mi cuenta | "Cumplimos la Ley de Protección de Datos: el ciudadano controla sus datos." |

El endpoint acepta hasta 30 posiciones por minuto por dispositivo; con el simulador usa
`--interval 5` o más y, para que la demo sea más rápida, sube la velocidad (`--speed 40`).

## Plan B

- **Falla el Wi-Fi del lugar**: comparte internet desde el celular (hotspot), conecta la
  computadora y el celular a esa red y reinicia `npx expo start`; la app toma sola la nueva IP.
  La app y el panel funcionan sin internet mientras estén en la misma red; solo los mosaicos del
  mapa (calles y satélite) necesitan conexión.
- **Expo Go no conecta**: usa `npx expo start --tunnel` y, en ese caso, pon la IP de la
  computadora en `EXPO_PUBLIC_API_URL` de `mobile/.env` (el túnel no lleva al backend).
- **Nada funciona**: reproduce el video grabado de la demo (guárdalo en el escritorio con el nombre
  `demo-truck-on-route.mp4`; grábalo el día anterior siguiendo esta misma tabla).

## Resultados de la validación (quickstart.md)

**Corrida del 2026-11-30 (cierre, automatizada).** Los escenarios 1–20 que se pueden comprobar
sin un celular se verificaron con las pruebas automáticas contra MySQL 8.4 local
(`recoleccion_test`): backend 51 archivos / 300+ pruebas, panel y app en verde (detalle en
[cierre.md](./cierre.md)). Los escenarios nuevos:

| # | Resultado | Cómo |
|---|---|---|
| 15 | ✅ API: `mapProvider` es `maplibre` sin llave y `google` con llave; panel y app vuelven solos al mapa libre si Google rechaza la llave | `privacyAndMap.test.js`; backend local con `GET /config/public` |
| 16 | ✅ OsmAnd GET (llave en la ruta), POST formulario y JSON de Traccar Client 9; `401` sin llave; `400` con coordenadas inválidas; sin duplicados | `gpsOsmand.test.js`, `osmand.test.js` |
| 17 | ✅ API: no hay endpoint de ubicación del celular (`404`); Iniciar/Terminar ruta una vez al día; reportes del chofer al panel y "atendido" | `gpsOsmand.test.js`, `driver.test.js`, `driverToday.test.jsx`, `DriverReports.test.jsx` |
| 18 | ✅ API: `PUT /me/privacy` guarda versión y fecha y rechaza versiones viejas | `dataExport.test.js` |
| 19 | ✅ API: `GET /me/export` sin contraseñas ni tokens | `dataExport.test.js` |
| 20 | ✅ API: `GET /admin/dashboard` y búsqueda de camiones; solo administradores | `adminDashboard.test.js` |

**Falta en el celular / navegador** (no automatizable aquí): ver Google Maps con tu llave real en
el panel y en Expo Go, Traccar Client en un celular dentro del camión, la tarjeta del respaldo
del chofer, la ventana de aceptación del aviso y el botón Compartir de "Descargar mis datos".

Resultado de cada escenario de
[quickstart.md](../specs/001-garbage-truck-tracking/quickstart.md) en local.

**Corrida del 2026-11-24** (Windows 11, MySQL 8.4 local, Mailpit, `PUSH_DRIVER=socket`), con
los datos de desarrollo que había entonces (después se vació la base para el uso real). Se
ejecutó contra la API real con el simulador `npm run simulate`, sin celular. Cada paso del
quickstart se hizo con la misma llamada que usan la app y el panel. Al terminar se borraron los
datos de prueba (rutas, colonias, camiones y choferes "QA") y se corrió `npm run demo:reset`.

| # | Historia | API | Observaciones |
|---|---|---|---|
| 1 | US2 | ✅ | Camión (con `deviceKey`), chofer, colonia, ruta con horario y asignación. El chofer queda "Activo", el camión aparece en Monitoreo y Auditoría registra `truck.create`, `user.create`, `colonia.create`, `route.create` y `assignment.assign` |
| 2 | US3 | ✅ | 17 respuestas `202` con la llave del camión nuevo; `trucks.last_*` se actualiza |
| 3 | US3 | ✅ | `--bad-key` → `401`; `X-Device-Id` inexistente → `401 DEVICE_UNAUTHORIZED` |
| 4 | US1 | ✅ | ETA "≈ 4 min" para la colonia y "≈ 7 min" para el domicilio; nueva posición cada 4–5 s |
| 5 | US1 | ✅ | `no_signal` en la vista del ciudadano y en Monitoreo a los 5.7 min sin posiciones (límite: 6), con la última ubicación y `etaMayBeInaccurate` |
| 6 | US1/US2 | ✅ | Al quitar la asignación, la vista cambia a `no_truck`; al reasignar, vuelve a `tracking`. Las dos cosas en menos de 1 s |
| 7 | US1 | ✅ | Al terminar la ruta: `passed` con la hora de paso |
| 8 | US6 | ✅ | `notification_logs`: un `eta_10min` y un `entered_colonia`; la segunda corrida del mismo día no agrega avisos |
| 9 | US4 | ✅ | Llega el código a Mailpit, la contraseña cambia y la sesión anterior recibe `401` |
| 10 | US5 | ✅ | `/driver/me/today`, horario de 7 días y paquete sin conexión con rutas y `bbox` |
| 11 | US5 | ✅ | Al cambiar los turnos en el panel, el horario del chofer pasa a lunes–miércoles |
| 12 | US7 | ✅ | Búsqueda de "San Miguel" y su semana a las 07:15; un cambio de horario del admin se ve en la siguiente consulta |
| 13 | US8 | ✅ | Tema oscuro guardado, foto subida, la sesión remota recibe `401`; tras eliminar la cuenta el login falla y el correo se puede registrar de nuevo |
| 14 | US9 | ✅ | Al desactivar al ciudadano, su sesión recibe `401` y el login se rechaza |

**Falta comprobarlo en el celular con Expo Go** (lo que la API no puede mostrar):

- [ ] 4: el camión se mueve en el mapa sin recargar.
- [ ] 5: la insignia "Sin señal · hace X min" y el aviso de inexactitud, en la app y el panel.
- [ ] 6: la app cambia sola en menos de 10 s, sin reiniciar (evento de socket).
- [ ] 8: las 2 notificaciones locales aparecen en el celular.
- [ ] 10: con modo avión siguen visibles la ruta, el mapa y el horario; recordatorios en
  `getAllScheduledNotificationsAsync`.
- [ ] 11: la app del chofer actualiza horario y recordatorios sin reiniciar.
- [ ] 13: el celular con la sesión cerrada regresa al login.

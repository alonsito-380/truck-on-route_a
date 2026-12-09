# Decisiones tomadas durante el cierre (Fase 5)

Registro de las decisiones que se tomaron sin consulta durante el trabajo autónomo de cierre.
Cada una indica la opción elegida y por qué es la más segura o razonable.

## Despliegue

1. **No se desplegó nada en Railway.** Siguiendo tu instrucción posterior, no se creó el
   proyecto ni los servicios con la CLI. La configuración (`backend/railway.json`,
   `admin-web/railway.json`) y los pasos (`docs/railway.md`) quedan listos para que tú
   despliegues.

## GPS

2. **Llave del GPS también en protocolo OsmAnd.** El protocolo OsmAnd solo manda `id`; aceptar
   posiciones solo con el `id` permitiría que cualquiera moviera un camión. Se exige además la
   llave del dispositivo, que puede ir en la ruta (`/api/v1/gps/osmand/<LLAVE>`), en el
   parámetro `key` o en el encabezado `X-Device-Key`. La ruta es la opción que funciona con
   Traccar Client, que solo deja configurar una URL. Riesgo aceptado: la URL con la llave puede
   aparecer en los registros HTTP de Railway; se mitiga con HTTPS y rotando la llave desde el
   panel si se filtra.
3. **Velocidad OsmAnd en nudos.** Traccar Client y el protocolo OsmAnd envían la velocidad en
   nudos (y Traccar Client 9 en JSON, en m/s); se convierte a km/h. Velocidades imposibles
   (> 200 km/h, fallas del GPS) se limitan a 200 en lugar de rechazar una posición válida.
4. **Sin duplicados sin borrar datos.** En vez de un índice único (que obligaría a borrar
   duplicados existentes en la base local), el servidor descarta posiciones con la misma hora
   del mismo camión antes de guardarlas.
5. **Hora del dispositivo vs. servidor.** Se mantiene el contrato: se rechazan horas más de
   1 minuto en el futuro o más de 24 h en el pasado. Si el reloj del dispositivo va adelantado
   menos de 1 minuto, se guarda con la hora del servidor, para que un reloj adelantado no
   impida que las posiciones siguientes actualicen la última posición.
6. **Límite de frecuencia por dispositivo y por IP.** Antes el límite era por `X-Device-Id`,
   que cualquiera puede enviar: alguien podía agotar la cuota de un GPS real. Ahora es por
   dispositivo + IP (30/min) más un techo por IP (300/min). Se subió de 12 a 30/min porque
   Traccar Client reenvía de golpe las posiciones acumuladas al recuperar señal.
7. **Celular del chofer como respaldo (cambia FR-013).** El sistema no tenía GPS del celular.
   Se agregó `POST /api/v1/driver/me/positions`: solo para choferes con asignación activa, y
   solo se guarda si el GPS del camión lleva más de 2 minutos sin reportar (o no tiene). Cada
   posición guarda su origen (`source`: `device` o `phone`, migración 005, que solo agrega una
   columna). La app manda la ubicación únicamente con la pantalla del turno abierta y en primer
   plano (Expo Go no permite ubicación en segundo plano).
8. **El chofer también recibe `truck:position`** de su propio camión.

## Seguridad

9. **`npm audit fix` sin `--force`.** Se corrigieron todas las vulnerabilidades altas y
   críticas (zod en mobile). Quedan 22 moderadas en mobile dentro de las herramientas de
   Expo (glob/minimatch de la CLI de desarrollo); solo se quitan con `--force`, que cambia la
   versión de Expo y rompería Expo Go. No llegan a la app instalada.
10. **Límite de intentos de login por cuenta** (5/min por correo) además del límite por IP,
    contra ataques de fuerza bruta repartidos en muchas IP.
11. **Socket.IO limita mensajes a 16 KB** (los clientes solo envían eventos pequeños).
12. **Comparación de llave GPS en tiempo constante también para dispositivos inexistentes**,
    para no revelar por tiempo de respuesta qué ids existen.

## Datos personales

13. **"Descargar mis datos"** es `GET /api/v1/me/export` (JSON sin contraseñas ni tokens). En
    la app se comparte con el menú del sistema (Compartir), que funciona en Expo Go sin
    permisos de archivos.

## Google Maps

14. **La llave se entrega desde el backend** (`GOOGLE_MAPS_API_KEY` en `/config/public`) en vez
    de `VITE_GOOGLE_MAPS_API_KEY` / `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`: una sola configuración,
    y cambiarla no exige recompilar el panel ni la app. Es una llave de navegador (pública por
    diseño) protegida con restricciones por dominio y por API (docs/google-maps.md).
15. **App móvil: Maps JavaScript API dentro del WebView actual**, no `react-native-maps`: en
    Expo Go, `react-native-maps` con Google en Android requiere su propia llave nativa en una
    build propia; el WebView funciona igual en Expo Go, Android e iOS y comparte la llave.
16. **Panel: `@googlemaps/js-api-loader` + `terra-draw-google-maps-adapter`** en lugar de
    `@vis.gl/react-google-maps`: el mapa del panel ya era imperativo (MapLibre) y así ambos
    proveedores comparten la misma interfaz (`onMapReady` con `createAdapter` y `fitBounds`) y
    la edición de colonias y rutas sigue igual.
17. **Map ID**: los marcadores avanzados (camión animado) y el modo oscuro de Google requieren un
    Map ID. Se agregó `GOOGLE_MAPS_MAP_ID`; si está vacío se usa `DEMO_MAP_ID` (válido solo
    para pruebas).
18. **Respaldo automático a MapLibre** si no hay llave, si Google la rechaza
    (`gm_authFailure`) o si el celular está sin conexión.

## Diseño

19. **Tema del panel**: además de seguir al sistema, ahora se puede elegir Claro/Oscuro/Sistema;
    se guarda en el navegador (`localStorage`), no en el servidor, para no agregar migraciones.
20. **Inicio del panel = Monitoreo**: el antiguo Monitoreo se convirtió en el Inicio con tarjetas
    de indicadores (nuevo `GET /admin/dashboard`), para no duplicar el mapa en dos páginas.
21. **Tokens de marca fijos** (`brand`, `brand-deep`, `on-brand`) para el panel de marca del login
    y el contorno blanco de las rutas, que no deben cambiar con el tema y cumplen la regla de
    "ningún color fuera de los tokens".
22. **Imágenes de la app** generadas con `mobile/scripts/build-brand-images.js` usando `sharp`
    del backend (sin dependencias nuevas en la app). En Expo Go no se ven ícono ni splash propios.

## Privacidad

23. **Responsable desde variables de entorno** (`PRIVACY_*`); mientras estén vacías el aviso
    muestra «pendiente de configurar» en lugar de inventar un responsable.
24. **Versión del aviso subida a `2026-11`**: el contenido cambió por la nueva ley, así que la app
    pide aceptarlo de nuevo a todos (ciudadanos y choferes; los choferes creados por el
    administrador nunca lo habían aceptado). La alternativa a aceptar es cerrar sesión.
25. **`/privacidad` lo sirve el panel** con el texto vigente de la API; se eliminó la página
    estática de `deploy/privacidad` (texto viejo) y su bloque en el Caddyfile.
26. **Remisión a Google**: el aviso explica que el mapa se carga directamente de Google desde el
    dispositivo (IP y zona del mapa) y que no se le comparten nombre, correo, teléfono ni
    domicilio; no se trató como transferencia que requiera consentimiento.

## Datos locales y despliegue

27. **Respaldo antes de migrar la base local**: `mysqldump` de `recoleccion` en
    `~/recoleccion-backups/` (fuera del repositorio) y luego `npm run db:migrate` (migración 005,
    solo agrega una columna). No se borró ningún dato. `recoleccion_test` solo la tocan las pruebas.
28. **`PORT=8080` explícito en Railway** (backend y panel) y dominios apuntando a 8080, para que
    el puerto del dominio y el del proceso siempre coincidan.
29. **`SMTP_HOST=smtp.invalid` en el ejemplo de la CLI**: Railway Free/Trial bloquea el SMTP; la
    variable es obligatoria y así queda claro que el correo no está configurado.
30. **No se verificó el panel en un navegador real** (la extensión de Chrome no estaba conectada):
    se comprobó que Vite compila todos los módulos nuevos, que el backend responde
    (`/healthz`, `/config/public`, `/privacyNotice`) y las pruebas automáticas. La revisión
    visual queda en la lista del responsable.

## Colonias por nombre y rutas automáticas (OpenStreetMap)

31. **Nominatim para encontrar colonias por nombre** (`backend/src/services/geo/nominatim.js`),
    servicio gratuito de la Fundación OpenStreetMap. Se respeta su
    [política de uso](https://operations.osmfoundation.org/policies/nominatim/): un `User-Agent`
    propio (`NOMINATIM_USER_AGENT`), como máximo **1 petición por segundo** en todo el servidor
    (cola interna de 1.1 s), resultados limitados a la caja de Huauchinango (`viewbox` +
    `bounded=1`) y **cada respuesta guardada** en la tabla `geocode_cache` (migración 006) para no
    repetir búsquedas. No permite uso masivo ni autocompletar letra por letra: por eso la búsqueda
    se hace solo al pulsar "Buscar en el mapa". Si falla, el panel deja marcar el centro con un clic.
32. **Contorno o círculo**: si OpenStreetMap tiene el polígono se usa (el más grande, sin huecos,
    simplificado a ~5 m); si solo hay un punto, un círculo de 300 m (ajustable 100–1000 m).
    Los resultados que son áreas (`place`, `boundary`, `landuse`) van primero y las calles al
    final, marcadas; el panel nunca elige una calle solo.
33. **OSRM para la ruta** (`backend/src/services/geo/osrm.js`): servidor público de demostración
    `router.project-osrm.org`, perfil `driving`, pasando por el centro de cada colonia en el orden
    elegido. Es gratuito pero **sin garantía de servicio** y con límite de uso razonable (≈1
    petición por segundo, sin uso intensivo); el panel solo lo llama al cambiar las colonias o al
    pulsar "Volver a generar". Si no responde en 10 s, se unen los centros en línea recta y se
    avisa. Para producción con más carga se puede apuntar `OSRM_URL` a un OSRM propio.
34. **Zonas sin área**: una zona con menos de 500 m² o tan delgada que no puede contener una calle
    (compacidad 4π·área/perímetro² < 0.08) se rechaza al guardar. Las que ya existían (la colonia
    "5 de octubre" había quedado como una línea de ~900 m) se reparan solas al arrancar el
    servidor (`start-prod.js`) o con `npm run colonias:repair`: contorno de OpenStreetMap de un
    área con ese nombre, o un círculo de 300 m en su propio centro. En OpenStreetMap "5 de Octubre"
    solo existe como calle, así que quedó como círculo en el centro donde se había dibujado.
35. **El dibujo a mano queda como opción avanzada** (zona y recorrido), para los casos que
    OpenStreetMap no resuelve. El ETA, los avisos y el GPS en vivo no cambiaron: siguen usando el
    recorrido guardado y la entrada/salida de cada colonia medida sobre él.

## Rediseño (2026-12-09)

36. **Se quita el respaldo con el celular del chofer (revierte la decisión 7).** La ubicación
    solo viene del GPS del camión: se eliminó `POST /api/v1/driver/me/positions`, el hook de la
    app y el permiso de ubicación del chofer. La columna `source` se queda para las filas viejas.
    El aviso de privacidad pasa a la versión `2026-12` (se vuelve a pedir la aceptación).
37. **Iniciar/Terminar ruta y reportes del chofer.** Migración 007: `route_runs` (una por
    asignación y día) y `driver_reports` (camión descompuesto, calle cerrada u otro con
    comentario). Los reportes llegan al panel por Socket.IO (`report:new`) y se ven en Inicio y en
    Camiones hasta que un administrador los marca como atendidos.
38. **Nada fijo de la ciudad.** `CITY_NAME`, `APP_TAGLINE` y `CITY_BACKGROUND_URL` salen del
    `.env` por `GET /config/public`; la app y el panel traen la foto de la ciudad como respaldo.


# Cierre del proyecto — Truck On Route (Fase 5 PMI)

Huauchinango, Puebla · 30 de noviembre de 2026

## 1. URLs del sistema

| Componente | Local | Railway |
|---|---|---|
| API y Socket.IO | `http://localhost:3000` (`/healthz`) | `https://<backend>.up.railway.app` — **se genera al desplegar** |
| Panel web | `http://localhost:5173` | `https://<admin-web>.up.railway.app` — **se genera al desplegar** |
| Aviso de privacidad público | `http://localhost:5173/privacidad` | `https://<admin-web>.up.railway.app/privacidad` |
| Ingesta GPS (OsmAnd/Traccar) | `http://<IP>:3000/api/v1/gps/osmand/<LLAVE>` | `https://<backend>.up.railway.app/api/v1/gps/osmand/<LLAVE>` |
| App móvil | Expo Go (`npx expo start`) | Expo Go con `EXPO_PUBLIC_API_URL=https://<backend>.up.railway.app` |

**No se desplegó en Railway** por indicación del responsable: la configuración
(`backend/railway.json`, `admin-web/railway.json`) y los pasos ([railway.md](./railway.md), con
la opción por web y por CLI) están listos para hacerlo.

## 2. Estado de las tareas

| Fase | Estado |
|---|---|
| Fases 1–12 (setup, historias US1–US9, pulido) | ✅ Completas salvo la parte manual de T152 y T155 |
| T152 Accesibilidad | ✅ Revisión de código completa (incluidas las pantallas nuevas). ⏳ Falta la prueba manual en el celular (TalkBack/VoiceOver, letra al 200 %) |
| T155 Escenarios del quickstart | ✅ Escenarios 1–20 verificados contra la API y en pruebas automáticas. ⏳ Falta confirmar en Expo Go lo visual |
| Fase 12b Cierre (T167–T174) | ✅ Completa |
| Fase 13 Producción en VM (opcional) | Alternativa documentada en `deploy/RUNBOOK.md`; se recomienda Railway |

Detalle en [tasks.md](../specs/001-garbage-truck-tracking/tasks.md).

## 3. Resultado de las pruebas (2026-11-30)

| Carpeta | Lint | Pruebas | Otros |
|---|---|---|---|
| `backend` | ✅ sin advertencias | ✅ 52 archivos, 296 pruebas (unitarias + integración con MySQL 8.4) | Cobertura 87.7 % líneas (servicios ≥ 70 % en todos) |
| `admin-web` | ✅ | ✅ 7 archivos, 24 pruebas | `npm run build` ✅ |
| `mobile` | ✅ | ✅ 27 suites, 160 pruebas | — |
| `npm audit` | — | — | 0 altas/críticas en las tres; 22 moderadas solo en herramientas de Expo ([seguridad.md](./seguridad.md)) |

Ningún archivo de código supera 300 líneas. La base local `recoleccion` se respaldó con
`mysqldump` (fuera del repositorio, en `~/recoleccion-backups/`) antes de aplicar la migración
005, que solo agrega una columna.

## 4. Qué se hizo en el cierre

1. **Google Maps** en el panel y en la app (dentro del WebView, funciona en Expo Go), con una
   sola configuración en el backend y respaldo automático al mapa libre
   ([google-maps.md](./google-maps.md)).
2. **GPS real**: JSON nativo y protocolo OsmAnd/Traccar con llave, sin duplicados, control del
   reloj del dispositivo, límites por dispositivo e IP, posiciones en MySQL y en tiempo real al
   panel, al ciudadano y al chofer (desde el rediseño ya no hay respaldo con el celular del chofer)
   ([conectar-gps.md](./conectar-gps.md)).
3. **Seguridad** OWASP Top 10 y dependencias ([seguridad.md](./seguridad.md)).
4. **Protección de datos**: aviso integral y simplificado (LFPDPPP 2025, nota sobre la Ley
   General si lo opera el municipio), aceptación con fecha y versión, Descargar mis datos,
   Eliminar mi cuenta, página `/privacidad` ([aviso-de-privacidad.md](./aviso-de-privacidad.md)).
5. **Diseño**: panel con Inicio de indicadores, mapa protagonista, menú agrupado y responsivo,
   tema claro/oscuro, búsqueda y filtros; app con mapa a pantalla completa y tarjeta de llegada;
   nueva identidad (logo, ícono, splash, favicon).
6. **Railway** listo: variables de MySQL de Railway, `PORT`, migraciones al arrancar, `/healthz`,
   CORS y cookies entre dominios ([railway.md](./railway.md)).

Las decisiones tomadas sin consulta están en [cierre-decisiones.md](./cierre-decisiones.md).

## 5. Deuda técnica

**Resuelta en el cierre**

- El límite de frecuencia del GPS se podía agotar enviando el id de otro dispositivo.
- Duplicados de posiciones al reenviar el búfer del GPS.
- Un reloj del GPS adelantado podía congelar la última posición del camión.
- Sin GPS de respaldo si fallaba el dispositivo del camión.
- El aviso de privacidad era solo simplificado y la ley cambió (2025); no había re-aceptación por
  versión ni descarga de datos.
- `/privacidad` en Caddy era una página estática desactualizada; ahora la sirve el panel.
- El panel exigía 1280 px de ancho y no tenía tema manual.
- Vulnerabilidades altas de `zod` en la app.

**Pendiente**

- Pruebas manuales en el celular (T152 y T155) y con un GPS real en el camión.
- Revisión legal del aviso de privacidad y llenado de `PRIVACY_*`.
- Correo: Railway Free/Trial bloquea SMTP; "Olvidé mi contraseña" no enviará correos hasta usar un
  plan que lo permita o un proveedor por API.
- Fotos de perfil en disco efímero en Railway (se pierden al redesplegar salvo con un Volume).
- Ubicación del chofer en segundo plano: Expo Go no lo permite; requiere una build propia
  (`eas build`) con permiso de ubicación en segundo plano.
- Notificaciones push remotas (`PUSH_DRIVER=expo`) requieren build propia; en Expo Go se usan
  notificaciones locales por socket.
- Cookies entre dominios (`COOKIE_SAMESITE=none`) mientras se usen los dominios de Railway;
  con dominios propios volver a `strict`.
- 22 vulnerabilidades moderadas en herramientas de desarrollo de Expo (se resuelven al
  actualizar el SDK de Expo).

## 6. Dictamen final

**Listo para presentar y para publicarse en Railway**, condicionado a los pasos del responsable
de la sección 7. El sistema cumple las historias US1–US9 y los requisitos del cierre (Google
Maps, GPS real, seguridad, protección de datos, diseño y despliegue), con todas las pruebas y el
lint en verde. Lo pendiente es configuración que requiere datos o cuentas del responsable (llave
de Google Maps, datos del aviso, cuenta de administrador, GPS) y verificaciones manuales en el
celular; ninguna requiere cambios de código.

## 7. Lo que debes hacer antes de presentar

**Configuración (computadora)**

1. Desplegar en Railway ([railway.md](./railway.md), web o CLI) y comprobar `/healthz` y el panel.
2. Llave de Google Maps restringida y Map ID ([google-maps.md](./google-maps.md)); ponerlos en
   las variables del backend. Presupuesto y cuotas.
3. Llenar `PRIVACY_RESPONSIBLE_NAME`, `PRIVACY_RESPONSIBLE_ADDRESS` y `PRIVACY_CONTACT_EMAIL`, y
   comprobar `/privacidad` sin «pendiente de configurar».
4. Crear tu administrador: `railway ssh --service backend` y luego
   `node scripts/create-admin.js`.
5. En el panel: colonias, rutas, camión con su GPS (copiar la llave), chofer y asignación.
6. Configurar el GPS o Traccar Client con la URL OsmAnd ([conectar-gps.md](./conectar-gps.md)) y
   probar con `curl`.

**En el celular (Expo Go)**

- [ ] `mobile/.env` con `EXPO_PUBLIC_API_URL=https://<backend>.up.railway.app` y
  `npx expo start -c`; escanear el QR.
- [ ] Registrarse como ciudadano: casilla del aviso obligatoria; fijar domicilio.
- [ ] Ver el mapa de Google a pantalla completa con la tarjeta de llegada; probar Satélite.
- [ ] Con el GPS moviéndose: el camión avanza sin recargar y llegan los 2 avisos.
- [ ] Mi cuenta → Privacidad: ver el aviso (Simplificado/Integral), Descargar mis datos.
- [ ] Entrar como chofer: aceptar el aviso; en **Hoy** permitir la ubicación; apagar el GPS
  2 min y ver la tarjeta del respaldo.
- [ ] Modo avión en el chofer: la ruta y el horario siguen visibles.
- [ ] Accesibilidad: TalkBack/VoiceOver y letra al 200 % ([revision-accesibilidad.md](./revision-accesibilidad.md) §2).
- [ ] Grabar el video de respaldo de la demo ([guion-demo.md](./guion-demo.md), Plan B).

Nota: en Expo Go el ícono y el splash propios no se ven (Expo Go muestra los suyos); aparecen en
una build propia de la app.

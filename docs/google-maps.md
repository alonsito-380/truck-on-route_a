# Google Maps en Truck On Route

El panel web y la app móvil (ciudadano y chofer) dibujan el mapa con **Google Maps
(Maps JavaScript API)**. La app lo carga dentro del WebView que ya usaba, así que sigue
funcionando en **Expo Go**. Se configura en un solo lugar: las variables del **backend**, que
entrega la llave a los dos clientes en `GET /api/v1/config/public`.

| Variable (backend) | Qué poner |
| --- | --- |
| `MAP_PROVIDER` | `google` (por defecto) o `maplibre` para forzar el mapa libre. |
| `GOOGLE_MAPS_API_KEY` | La llave de navegador creada abajo. |
| `GOOGLE_MAPS_MAP_ID` | El Map ID creado abajo (si se deja vacío se usa `DEMO_MAP_ID`, solo para pruebas). |

**Nunca se queda sin mapa:** si falta la llave, si `MAP_PROVIDER=maplibre`, si Google rechaza la
llave (dominio no permitido, facturación desactivada) o si el celular no tiene internet, el
panel y la app cambian solos al mapa anterior (MapLibre + OpenFreeMap).

No hace falta `VITE_GOOGLE_MAPS_API_KEY` ni `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`: la llave llega
desde el backend, así que para cambiarla no hay que volver a compilar nada.

> Una llave de Maps JavaScript API siempre es visible para el navegador; eso es normal. Lo que la
> protege son las **restricciones** de abajo. No la pongas en archivos del repositorio.

---

## 1. Proyecto y facturación

1. Entra a <https://console.cloud.google.com/> y crea un proyecto, por ejemplo `truck-on-route`.
2. **Facturación → Vincular una cuenta de facturación** (Google Maps lo exige aunque el uso
   quede dentro de lo gratuito).

## 2. Habilitar solo la API que se usa

**APIs y servicios → Biblioteca →** busca **Maps JavaScript API → Habilitar**.

Es la única API que usa el sistema (no se usan Geocoding, Places ni Directions). No habilites
otras: cada API habilitada es una puerta más para cobros.

## 3. Crear el Map ID (para los marcadores de camión)

**Google Maps Platform → Administración de mapas (Map Management) → Crear ID de mapa**:

- Nombre: `truck-on-route`
- Tipo de mapa: **JavaScript**, rasterizado o vectorial (cualquiera sirve).

Copia el ID y ponlo en `GOOGLE_MAPS_MAP_ID` del backend.

## 4. Crear y RESTRINGIR la llave

**APIs y servicios → Credenciales → Crear credenciales → Clave de API.** Luego ábrela y
configura:

**Restricciones de aplicación → Sitios web (referentes HTTP)**, agrega:

```
https://<admin-web>.up.railway.app/*
https://<backend>.up.railway.app/*
```

- El primero es el panel.
- El segundo es para la **app móvil**: el WebView carga el mapa con la URL del backend como
  origen, así que Google ve ese dominio como referente.
- Si usas dominios propios, agrégalos igual (`https://panel.tu-dominio.mx/*`, etc.).

**Restricciones de API → Restringir clave →** marca solo **Maps JavaScript API**.

Guarda. Los cambios tardan hasta 5 minutos en aplicarse.

### Llave para desarrollo (local)

Para no abrir la llave de producción a `localhost`, crea **una segunda llave** solo para tu
computadora, con los mismos pasos y estos referentes:

```
http://localhost:5173/*
http://localhost:3000/*
http://192.168.1.20:3000/*
```

Cambia `192.168.1.20` por la IP de tu computadora en tu Wi-Fi (la que muestra
`npx expo start`); la app móvil en desarrollo usa esa dirección como origen del mapa. Pon esa
llave solo en `backend/.env` (que no se sube a git).

## 5. Alertas de presupuesto y límites para que no te cobren de más

### Alerta de presupuesto

**Facturación → Presupuestos y alertas → Crear presupuesto**:

- Alcance: el proyecto `truck-on-route`, todos los servicios.
- Importe: por ejemplo **200 MXN** al mes.
- Alertas al **50 %, 90 % y 100 %**, enviadas por correo a los administradores de facturación.

Un presupuesto **avisa pero no detiene** el cobro. Para poner un tope real usa las cuotas:

### Cuotas (tope real de uso)

**APIs y servicios → Maps JavaScript API → Cuotas y límites del sistema**:

- **Map loads per day**: por ejemplo **300** por día (≈ 9 000 al mes).
- Si existe, **Map loads per minute per user**: por ejemplo **30**.

Al llegar al tope el mapa de Google deja de cargar ese día y el panel y la app cambian solos
al mapa libre, así que el servicio sigue funcionando.

### Cuánto se usa

Se cobra por **carga de mapa** (cada vez que se abre una pantalla con mapa): el monitor del
panel, el editor de colonias/rutas, la pantalla de inicio del ciudadano, la del chofer y el
editor de domicilio. Mover el camión o hacer zoom **no** genera cargas nuevas.

Revisa la tabla de precios vigente en <https://mapsplatform.google.com/pricing/>: Google
incluye cada mes un número de cargas de mapa sin costo para la API de mapas dinámicos, y para
una ciudad del tamaño de Huauchinango con las cuotas de arriba el uso normal debería quedarse
dentro de ese margen. Revisa el uso real en **Google Maps Platform → Métricas** la primera
semana.

## 6. Comprobar

1. Pon las variables en el backend (local: `backend/.env`; Railway: pestaña Variables) y
   reinícialo.
2. `GET /api/v1/config/public` debe responder `"mapProvider": "google"`.
3. Abre el panel → Monitoreo: el mapa debe decir «Google» abajo a la izquierda y tener el
   botón **Mapa | Satélite**.
4. En la app, la pantalla de inicio debe mostrar el mapa de Google con el camión.
5. Si ves el mapa libre en lugar del de Google, abre la consola del navegador: un error
   `RefererNotAllowedMapError` significa que falta el dominio en las restricciones de la llave.

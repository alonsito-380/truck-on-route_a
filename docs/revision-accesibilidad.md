# Revisión de accesibilidad (T152)

Revisión de las 22 pantallas del [inventario de la guía de diseño](../specs/001-garbage-truck-tracking/plan.md#inventario-de-pantallas)
en `mobile` y `admin-web`, en tema claro y oscuro. Fecha: 2026-11-24.

Hay dos partes. La **revisión del código** se hizo completa. La **revisión en el celular** (TalkBack,
VoiceOver y letra al 200 %) necesita un dispositivo físico y queda como lista para hacerla a mano.

## 1. Revisión del código (hecha)

| Punto | Resultado | Cómo se comprobó |
|---|---|---|
| Colores hex fuera de `tokens.js` y `theme.css` | ✅ Ninguno | `grep -rnE "#[0-9A-Fa-f]{6}\b\|#[0-9A-Fa-f]{3}\b"` en `mobile/app`, `mobile/components`, `admin-web/src/pages` y `admin-web/src/components`; tampoco hay `rgb()` ni `hsl()` |
| Tokens iguales en móvil y panel | ✅ Los 34 valores coinciden | Comparación de `mobile/theme/tokens.js` con `admin-web/src/theme.css` |
| Contraste de texto (≥ 4.5:1) | ✅ Todas las combinaciones que se usan pasan en los dos temas | Cálculo WCAG 2.2 de 25 pares texto/fondo; el más bajo es `on-surface-variant` sobre `primary-container` en oscuro (4.87:1) |
| Contraste de bordes y gráficos (≥ 3:1) | ✅ `outline` 3.57–5.92:1; `accent` 3.13:1 (claro) y 9.02:1 (oscuro) | Mismo cálculo. `divider` (1.3:1) es solo decorativo, como indica la guía |
| `accent` nunca como texto | ✅ Sin `text-accent`, `text-outline` ni `text-divider` | `grep` de clases |
| Táctiles ≥ 48 dp (móvil) | ✅ Los 17 `Pressable` y el `Switch` usan `min-h-touch` (48), `min-h-control` (56), `min-h-[56px]` o `h-12 w-12` | Revisión de cada `Pressable` |
| Táctiles en el panel | ✅ `Button` y filas de listas con `min-h-11` (44 px), por encima del mínimo de 24 px de WCAG 2.2 AA para escritorio | Revisión de `Button.jsx`, `ColoniasPage`, `RoutesPage` |
| `accessibilityLabel` en botones de solo ícono | ✅ Regresar, Borrar búsqueda, Centrar en mi colonia, Cambiar foto de perfil, Mostrar/Ocultar contraseña; en el panel, Subir/Bajar/Quitar colonia y Subir/Bajar pregunta usan `aria-label` | Revisión de cada botón; los íconos decorativos se ocultan al lector (`Icon.jsx`) |
| Estados del camión con ícono + texto + color | ✅ `StatusBadge` siempre incluye ícono y texto | Revisión del componente |
| ETA anunciado con `accessibilityLiveRegion="polite"` | ✅ `EtaCard`, `OfflineBanner`, errores de campos | `grep` |
| "Reducir movimiento" | ✅ Móvil: `useReducedMotion` llega al mapa y el camión salta sin animar; `fitBounds`/`flyTo` con duración 0. Panel: el mapa no anima; **corregido**: `Button` usaba `transition` sin respetar la preferencia | Revisión de `MapWebView.jsx`, `map.template.html` y `admin-web` |
| Foco visible en el panel | ✅ `:focus-visible` con contorno `primary` de 3 px | `theme.css` |
| Letra al 200 % (texto cortado) | ✅ Tras dos correcciones; solo las etiquetas de pestañas usan `numberOfLines` con `maxFontSizeMultiplier={1.5}`, como permite la guía | `grep` de `numberOfLines`, `allowFontScaling` y alturas fijas con texto |

### Correcciones hechas

1. `mobile/app/(citizen)/(tabs)/index.jsx`: el chip de la colonia usaba `numberOfLines={1}` y
   cortaba nombres largos con letra grande. Ahora el texto pasa a otra línea.
2. `mobile/app/(driver)/index.jsx`: el círculo con el número de orden de cada colonia medía
   36 × 36 fijos y el número se cortaba al 200 %. Ahora tiene tamaño mínimo y crece con la letra.
3. `admin-web/src/components/ui/Button.jsx`: se agregó `motion-reduce:transition-none`.

## 2. Revisión en el celular (pendiente, a mano)

Hazla con Expo Go en un Android y un iPhone. Marca cada casilla al terminar.

**Preparación**

- [ ] Android: Ajustes → Accesibilidad → Tamaño de fuente al máximo y Tamaño de pantalla grande
  (≈ 200 %). iPhone: Ajustes → Accesibilidad → Pantalla y tamaño de texto → Texto más grande al máximo.
- [ ] Activa "Quitar animaciones" (Android) o "Reducir movimiento" (iPhone).

**Por cada pantalla del inventario (1–20), en tema claro y oscuro**

- [ ] Ningún texto se corta ni se encima con letra al 200 % (solo las pestañas pueden recortarse).
- [ ] Con TalkBack / VoiceOver se puede recorrer todo deslizando, en orden lógico, y cada botón
  dice qué hace en español.
- [ ] Con el simulador corriendo, el ETA se anuncia como máximo una vez por minuto.
- [ ] Con "reducir movimiento", el camión salta de posición en el mapa sin animarse.

**Panel web (pantallas 21–22)**

- [ ] Recorrido completo solo con el teclado (Tab, Enter, Esc en los diálogos) con el foco visible.
- [ ] Zoom del navegador al 200 % sin texto cortado en las tablas y formularios.

Anota aquí lo que encuentres:

| Pantalla | Celular | Problema | Estado |
|---|---|---|---|
| | | | |

## 3. Revisión del código del cierre (2026-11-30)

Pantallas nuevas o rediseñadas: panel (Inicio, menú lateral y cajón móvil, `/privacidad`,
login, búsqueda de camiones) y app (inicio con mapa a pantalla completa, tarjeta de llegada,
aviso de privacidad con pestañas, aceptación obligatoria, Privacidad en Mi cuenta, respaldo GPS
del chofer).

| Punto | Resultado |
|---|---|
| Colores hex fuera de los tokens | ✅ Ninguno. Para el panel de marca del login y el contorno blanco de la ruta se agregaron tokens fijos (`brand`, `brand-deep`, `on-brand`) en `theme.css` |
| Contraste | ✅ Solo se usan pares ya medidos (`primary`/`on-primary`, `surface-variant`/`on-surface-variant`, `warning-container`/`warning`); texto blanco al 85–90 % sobre `brand` ≥ 5:1 |
| Botones de solo ícono | ✅ "Abrir menú", "Cerrar menú", "Tema claro/oscuro/del sistema" con `aria-label`; el selector Mapa/Satélite tiene texto y `aria-pressed` |
| Táctiles | ✅ Panel ≥ 36 px (filtros) y 44 px (botones); app ≥ 48 dp (Privacidad, tarjeta del chofer) |
| Reducir movimiento | ✅ Marcador del camión en Google Maps (panel y app) sin animación ni pulso; tarjeta de llegada con `FadeInDown` de Reanimated, que respeta la preferencia del sistema |
| Lector de pantalla | ✅ Mapa con `role="region"` y nombre; marcadores con título "Camión …"; la tarjeta de respaldo del chofer usa `accessibilityLiveRegion="polite"`; el cajón del menú es `role="dialog"` y cierra con Esc |
| Responsive (panel) | ✅ Se quitó el ancho mínimo de 1280 px; el menú pasa a cajón bajo 1024 px y el Inicio apila mapa y lista |

Pendiente a mano (sección 2): recorrido en el celular con TalkBack/VoiceOver y letra al 200 %,
incluidas las pantallas nuevas.

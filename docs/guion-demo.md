# Guion de la demostración

Presentación de Truck On Route al municipio, en local y sin servicios de pago. Duración aproximada:
20 minutos. Se necesitan tres pantallas: la terminal, el panel web en el navegador y la app en un
celular con Expo Go (si hay un segundo celular, uno para el ciudadano y otro para el chofer).

## Antes de empezar (30 minutos antes)

1. Revisa `backend/.env`:
   - `DEMO_USER_PASSWORD` tiene la contraseña de las cuentas `@demo.local` (si está vacía, el seed
     genera una y la imprime una sola vez);
   - `DEMO_GPS_DEVICE_KEY` tiene la llave del GPS del camión R-01;
   - `PUSH_DRIVER=socket`.
2. Arranca MySQL y Mailpit (`http://localhost:8025`).
3. Deja la demo como nueva para hoy:

   ```bash
   cd backend
   npm run demo:reset
   npm run dev
   ```

4. Panel: `cd admin-web && npm run dev`, entra con `admin@demo.local` en `http://localhost:5173`.
5. App: `cd mobile && npx expo start`. En `mobile/.env`, `EXPO_PUBLIC_API_URL` debe apuntar a la
   IP de la computadora en la red Wi-Fi (`http://192.168.x.x:3000`). Escanea el QR con Expo Go y
   entra con `ciudadano@demo.local`. Acepta el permiso de notificaciones.
6. Sube el volumen del celular y desactiva "No molestar".

## Paso a paso

| # | Qué hacer | Qué se ve | Qué decir |
|---|---|---|---|
| 1 | Panel en **Monitoreo** | El mapa con el camión R-01 "Fuera de servicio" o detenido y la leyenda de estados | "El municipio ve toda la flota en un solo mapa." |
| 2 | Celular del ciudadano en **Mapa** | Su colonia, la ruta y "Sin camión en movimiento" o el próximo paso | "El ciudadano no tiene que salir a esperar." |
| 3 | En la terminal: `npm run simulate -- --speed 40 --interval 5` | El camión se mueve a la vez en el panel y en el celular; el tiempo estimado baja | "Este es el mismo endpoint que usará el GPS real." |
| 4 | Esperar a que falten ~10 minutos | Llega el aviso "El camión está cerca: llega a … en aproximadamente 10 minutos" | "Cada aviso llega una sola vez al día." |
| 5 | Esperar a que entre a la colonia | Llega "El camión ya está en tu colonia" | |
| 6 | Ctrl+C y `npm run simulate -- --start-at 30 --pause-at 50 --pause-seconds 360` | A los 5 minutos sin posiciones el camión cambia a "Sin señal" (ícono y texto, no solo color) y el tiempo muestra la advertencia | "Si el GPS pierde señal, nadie ve datos falsos." |
| 7 | En el panel, **Rutas** → Ruta Demo → quitar la asignación; luego asignarla de nuevo | En menos de 10 s el ciudadano ve "Sin camión asignado" y después vuelve a ver el camión | "Los cambios del panel se ven al instante." |
| 8 | Entrar en otro celular como `chofer@demo.local`, ver **Hoy** y **Mi horario**; activar el modo avión y reabrir la app | "Activo", el camión, las colonias en orden y el mapa; sin conexión aparece "Sin conexión: mostrando datos guardados" | "El chofer no depende de tener datos." |
| 9 | `npm run simulate -- --bad-key` | La terminal muestra respuestas 401 y el camión no se mueve | "Solo los GPS registrados pueden reportar posiciones." |

El intervalo mínimo del simulador es de 5 segundos porque el endpoint acepta 12 posiciones por
minuto por dispositivo; para que la demo sea más rápida se sube la velocidad (`--speed 40`).

## Plan B

- **Falla el Wi-Fi del lugar**: comparte internet desde el celular (hotspot), conecta la
  computadora y el celular a esa red, actualiza `EXPO_PUBLIC_API_URL` con la nueva IP de la
  computadora y reinicia `npx expo start`. La app y el panel funcionan sin internet mientras estén
  en la misma red; solo los mosaicos del mapa necesitan conexión.
- **Expo Go no conecta**: usa `npx expo start --tunnel`.
- **Nada funciona**: reproduce el video grabado de la demo (guárdalo en el escritorio con el nombre
  `demo-truck-on-route.mp4`; grábalo el día anterior siguiendo esta misma tabla).

## Resultados de la validación (quickstart.md)

Anota aquí el resultado de cada escenario de
[quickstart.md](../specs/001-garbage-truck-tracking/quickstart.md) al probarlo en local con Expo
Go (fecha, celular usado y observaciones).

| Escenario | Resultado | Observaciones |
|---|---|---|
| 1–14 | Pendiente | Requiere probarlo con un celular físico y Expo Go |

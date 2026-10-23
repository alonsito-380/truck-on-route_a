# Constitution.md - Directrices Globales del Proyecto

Este documento establece las reglas inmutables de desarrollo para el agente de IA. Toda propuesta de diseño, estructura y generación de código debe alinearse estrictamente con estas directrices.

---

## 1. Estándares Tecnológicos
* **Arquitectura General:** El sistema se compone de tres partes independientes dentro del mismo repositorio:
  * `/backend`: API REST con Node.js y Express.
  * `/mobile`: App móvil (ciudadanos y choferes) con React Native usando Expo.
  * `/admin-web`: Panel web del administrador con React (Vite + React Router).
* **Estilos:** Tailwind CSS en el panel web y NativeWind (Tailwind para React Native) en la app móvil.
* **Base de Datos:** MySQL.
* **Persistencia de Datos (Regla Estricta):** Queda **estrictamente prohibido el uso de cualquier ORM** (como Prisma, Sequelize o TypeORM). Las interacciones con la base de datos se deben realizar mediante consultas SQL nativas utilizando el driver oficial `mysql2` (preferiblemente su versión basada en Promesas, `mysql2/promise`).
* **Tiempo Real:** Las posiciones de los camiones se envían a la app móvil y al panel web en tiempo real mediante WebSockets usando Socket.IO. No usar polling (consultas repetidas cada X segundos) para actualizar el mapa.
* **Dispositivos GPS:** Los dispositivos GPS de los camiones envían sus posiciones a un endpoint dedicado del backend. Cada dispositivo se autentica con un identificador único y una llave propia; las posiciones de dispositivos no registrados se rechazan.
* **Notificaciones Push:** Se implementan con Expo Notifications.
* **Mapas:** Usar únicamente librerías de mapas con licencia permisiva.
* **Versiones:** Se utilizarán las últimas versiones estables y LTS de Node.js, Express, React, React Native, Expo y Tailwind CSS. No utilizar características en fase Beta o Deprecated.

## 2. Requisitos de Seguridad
* **Autenticación:** Implementar mediante JSON Web Tokens (JWT).
  * Panel web: los tokens viajan en cookies seguras (`httpOnly`, `secure`, `sameSite: 'strict'`).
  * App móvil: los tokens se guardan con `expo-secure-store` y se envían en el header `Authorization: Bearer`. Nunca guardar tokens en `AsyncStorage`.
* **Autorización:** Control de acceso basado en roles (RBAC) con tres roles: `citizen`, `driver` y `admin`. Las rutas protegidas de Express deben usar middlewares dedicados para validar el rol del usuario antes de ejecutar los controladores.
* **Manejo de Datos Sensibles:**
  * Las contraseñas deben hashearse antes de guardarse en la base de datos usando `bcrypt` (mínimo 10 rondas de salting). Nunca guardar contraseñas en texto plano.
  * Todas las credenciales, accesos a la base de datos, llaves de los dispositivos GPS y llaves secretas de JWT deben leerse exclusivamente de variables de entorno (`process.env` mediante el paquete `dotenv`). Queda prohibido hardcodear credenciales en el código. Excepción: la llave individual de cada dispositivo GPS la genera el sistema al registrar el dispositivo, se muestra una sola vez y se guarda en la base de datos únicamente como hash; el secreto con el que se calcula ese hash sí debe leerse de variables de entorno.
* **Ubicación del Usuario:** La ubicación del ciudadano solo se usa para centrar el mapa y detectar su colonia. No se guarda un historial de ubicaciones de los ciudadanos.

## 3. Rendimiento y Escalabilidad
* **Límites de Latencia:** Las respuestas de los endpoints de Express deben optimizarse mediante consultas SQL eficientes para mantener la latencia por debajo de los 200ms en condiciones normales.
* **Capacidad Esperada:** Toda consulta de lectura masiva o filtrado repetitivo debe apoyarse en una correcta indexación de las tablas en MySQL, en especial las tablas de posiciones de los camiones (indexadas por camión y fecha/hora).
* **Gestión de Conexiones:** El backend debe utilizar un **Pool de Conexiones** (`mysql.createPool`) gestionado correctamente para liberar las conexiones después de cada consulta y evitar la saturación del servidor MySQL.

## 4. Estándares de Código
* **Convenciones de Nomenclatura:**
  * `camelCase` para variables, funciones y nombres de rutas en Express.
  * `PascalCase` para componentes de React y React Native, y clases (si aplica).
  * `snake_case` para los nombres de las columnas y tablas en la base de datos MySQL.
  * `SCREAMING_SNAKE_CASE` para constantes globales y variables de entorno.
* **Idioma:** Todo el código (variables, funciones, componentes, consultas SQL) y los comentarios deben escribirse en inglés para mantener un estándar limpio. Los textos que ve el usuario en la app y el panel se escriben en español.
* **Linters:** El código debe pasar limpio y sin advertencias por la configuración estándar de ESLint y el formateador Prettier.
* **Estructura de Carpetas:**
  * Backend: Arquitectura limpia separada en `/config` (conexión DB), `/controllers`, `/routes`, `/middlewares`, `/sockets` (eventos de tiempo real) y `/models` (donde se escribirán las consultas SQL puras).
  * App móvil: Arquitectura modular separada en `/app` (pantallas con Expo Router), `/components`, `/hooks` y `/services` (peticiones a la API y conexión de sockets).
  * Panel web: Arquitectura modular separada en `/components`, `/hooks`, `/pages` (o `/views`) y `/services` (para peticiones `fetch`/`axios`).
* **Revisión:** El código debe ser modular, evitando funciones gigantescas o archivos de más de 300 líneas para facilitar las revisiones de código individuales.

## 5. Cumplimiento y Gobernanza
* **Regulaciones:** Cumplimiento de la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (México) y de políticas de privacidad, ya que se capturan nombre, teléfono, dirección y ubicación. La app debe mostrar el aviso de privacidad en el registro.
* **Permisos del Dispositivo:** La app solo pide permiso de ubicación mientras está en uso y explica al usuario para qué lo necesita.
* **Licencias:** Solo se permite el uso de dependencias npm con licencias permisivas: MIT, MIT-0, Apache 2.0, BSD-2-Clause, BSD-3-Clause, ISC y 0BSD. Se prohíben licencias copyleft (GPL, LGPL, AGPL) y propietarias. Excepción: se permite SIL Open Font License (OFL) 1.1 únicamente para fuentes tipográficas (por ejemplo, Atkinson Hyperlegible); no aplica a código ni a otras dependencias.
* **Auditoría y Trazabilidad:** Las operaciones críticas (inserciones, actualizaciones de estatus y borrados importantes) deben registrar una traza en una tabla de auditoría (`audit_logs`) con el ID del usuario, acción, y la fecha/hora.

## 6. Políticas de Testing
* **Cobertura Mínima:** Mantener un mínimo del 70% de cobertura en la lógica de negocio del backend (en especial el cálculo del tiempo estimado de llegada) y utilitarios críticos de la app móvil y el panel web.
* **Tipos de Tests Obligatorios:**
  * Tests unitarios para controladores de Express (mockeando las respuestas de la base de datos).
  * Tests de integración para verificar el flujo completo de los endpoints principales de la API, incluido el endpoint que recibe posiciones de los dispositivos GPS.
* **CI/CD:** El diseño del proyecto debe permitir la integración de un pipeline básico que ejecute los linters y pruebas automáticas antes de permitir un despliegue.

---

## 🚫 Lo que NO quieres (Decisiones Descartadas)
* **No usar Sequelize, Prisma u otros ORMs:** Toda interacción con MySQL debe ser SQL crudo (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) escrito directamente en la capa de modelos o repositorios del backend.
* **No concatenar variables en strings SQL:** Para evitar ataques de **Inyección SQL**, queda estrictamente prohibido armar consultas usando templates de texto (ej. `` `SELECT * FROM users WHERE id = ${id}` ``). Se deben utilizar obligatoriamente consultas preparadas con marcadores de posición (ej. `db.execute('SELECT * FROM users WHERE id = ?', [id])`).
* **No usar Bootstrap ni estilos en línea:** Todo el apartado estético se debe resolver mediante utilidades de Tailwind CSS (web) y NativeWind (móvil). No mezclar frameworks de diseño.
* **No usar Next.js:** El panel web requiere React puro (Single Page Application con Vite + React Router) acoplado a un servidor Express independiente. No sugerir arquitecturas SSR de Next.js.
* **No usar Flutter ni desarrollo nativo separado (Kotlin/Swift):** La app móvil se desarrolla únicamente con React Native y Expo, con un solo código para Android y iOS.
* **No usar el celular del chofer como GPS:** La ubicación de los camiones proviene únicamente del dispositivo GPS instalado en cada camión.
* **No usar Redux si no es estrictamente necesario:** Para el manejo de estados globales, preferir el uso nativo de React Context o una librería ligera como Zustand si la complejidad escala.

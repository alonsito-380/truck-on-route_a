# Feature Specification: Monitoreo en tiempo real de camiones de recolección

**Feature Branch**: `001-garbage-truck-tracking`

**Created**: 2026-10-21

**Status**: Draft

**Input**: User description: "Construir un sistema de monitoreo en tiempo real de camiones de recolección de basura, compuesto por una app móvil para ciudadanos y choferes, y un panel web para administradores. Cada camión tiene instalado un dispositivo GPS que envía su ubicación al sistema, y los ciudadanos pueden ver en un mapa por dónde va el camión y en cuánto tiempo llegará a su colonia y a su domicilio." (descripción completa en `spec-input (1).md`)

## Clarifications

### Session 2026-10-21

- Q: ¿Puede una ruta tener más de un camión asignado al mismo tiempo? → A: No; un solo camión y
  un solo chofer por ruta a la vez; para sustituir un camión, el administrador cambia la
  asignación.
- Q: ¿Cómo se ubica el domicilio del ciudadano para calcular el tiempo de llegada a su
  domicilio? → A: El domicilio se guarda como un punto en el mapa (detectado o colocado por el
  ciudadano); el tiempo al domicilio se calcula hasta ese punto siguiendo el recorrido.
- Q: ¿El ciudadano puede eliminar su cuenta y sus datos personales desde la app? → A: Sí, desde
  Configuración (con confirmación de contraseña); se borran sus datos personales y foto, y sus
  registros quedan anónimos.
- Q: ¿Cuánto tiempo se conservan las posiciones que envían los GPS de los camiones antes de
  borrarlas? → A: 30 días; luego se borran.
- Q: ¿A qué hora debe llegarle al chofer el recordatorio de la noche anterior a su turno? → A: A
  las 20:00 del día anterior, igual para todos los choferes.

### Session 2026-10-22

- Q: Si el horario semanal de un chofer y la asignación vigente de una ruta no coinciden, ¿cuál
  determina su estado, su camión y su ruta de hoy? → A: La asignación vigente es la única fuente
  de verdad para el estado "Activo", el camión que ven los ciudadanos y la ruta del chofer; el
  horario semanal solo sirve para mostrar horarios y programar recordatorios. Si la ruta asignada
  no opera hoy, el chofer ve "Activo" con el mensaje "Hoy no hay recolección en tu ruta" y su
  próximo turno.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver el camión en el mapa y su tiempo de llegada (Priority: P1)

Un ciudadano abre la app y ve en un mapa centrado en su colonia el camión asignado a la ruta de
su colonia moviéndose en tiempo real, el recorrido de la ruta del día y el tiempo estimado de
llegada a su colonia y a su domicilio.

**Why this priority**: Es el propósito central del sistema; sin esto ninguna otra función aporta
valor al ciudadano.

**Independent Test**: Con un camión registrado, su dispositivo GPS enviando posiciones, una ruta
con colonias y una asignación activa, un ciudadano de una de esas colonias ve el camión moverse
y el tiempo estimado actualizarse sin recargar la pantalla.

**Acceptance Scenarios**:

1. **Given** un ciudadano que concede el permiso de ubicación, **When** abre la app, **Then** el
   mapa se centra en la colonia donde se encuentra.
2. **Given** un ciudadano que rechaza el permiso de ubicación, **When** abre la app, **Then** ve
   un mensaje que explica para qué se usa la ubicación y el mapa se centra en la colonia de su
   domicilio registrado.
3. **Given** una colonia con camión asignado, **When** el dispositivo GPS envía una nueva
   posición, **Then** el camión se mueve en el mapa y el tiempo estimado se recalcula sin
   recargar la pantalla.
4. **Given** una colonia sin camión asignado, **When** el ciudadano abre el mapa, **Then** ve el
   mensaje "Aún no hay un camión asignado a tu colonia" y no se muestran recorrido ni tiempo
   estimado.
5. **Given** un ciudadano viendo una colonia sin camión, **When** el administrador asigna un
   camión a la ruta de esa colonia, **Then** el ciudadano empieza a ver el camión sin cerrar ni
   reiniciar la app.
6. **Given** un camión que aún no llega a la colonia, **When** se muestra el tiempo estimado,
   **Then** aparece como "Aproximadamente X minutos" para la colonia y para el domicilio.
7. **Given** un camión que ya pasó hoy por la colonia, **When** el ciudadano consulta el tiempo,
   **Then** ve "El camión ya pasó por tu colonia hoy a las HH:MM".
8. **Given** un camión que no envía posición desde hace más de 5 minutos, **When** el ciudadano
   ve el mapa, **Then** el camión aparece como "Sin señal" con su última ubicación conocida,
   hace cuánto se recibió y un aviso de que el tiempo estimado puede no ser exacto.
9. **Given** una colonia sin recolección hoy, **When** el ciudadano abre el mapa, **Then** ve el
   próximo día y horario de paso.
10. **Given** un ciudadano en el mapa, **When** busca otra colonia en la barra de búsqueda,
    **Then** ve el camión y los tiempos estimados de esa colonia.

---

### User Story 2 - Gestión de camiones, rutas y asignaciones (Priority: P1)

El administrador, desde el panel web, registra camiones con su dispositivo GPS, choferes,
colonias con su zona en el mapa y rutas con sus colonias en orden, días y horario; configura los
horarios semanales y asigna un camión y un chofer a cada ruta.

**Why this priority**: Sin camiones, colonias, rutas y asignaciones no hay nada que mostrar a
ciudadanos ni choferes; es requisito para la historia 1.

**Independent Test**: Un administrador crea un camión, un chofer, dos colonias, una ruta y una
asignación, y verifica que el chofer pasa a "Activo" y que el camión aparece en el monitoreo.

**Acceptance Scenarios**:

1. **Given** un administrador en el panel, **When** da de alta un camión con número económico,
   placas, identificador del dispositivo GPS y estado, **Then** el camión queda registrado y su
   dispositivo GPS queda autorizado para enviar posiciones.
2. **Given** un administrador, **When** crea una cuenta de chofer, **Then** el chofer puede
   iniciar sesión en la app con esa cuenta.
3. **Given** un administrador, **When** registra una colonia con nombre y zona en el mapa,
   **Then** la colonia puede incluirse en rutas y buscarse en la app.
4. **Given** un administrador, **When** crea una ruta con colonias en orden, días y horario,
   **Then** el calendario de esas colonias muestra esos días y horarios.
5. **Given** una ruta, **When** el administrador le asigna camión y chofer, **Then** el chofer
   pasa a "Activo" y los ciudadanos de sus colonias empiezan a ver el camión.
6. **Given** una ruta asignada, **When** el administrador quita la asignación, **Then** el chofer
   pasa a "Inactivo" y el camión deja de mostrarse en esas colonias.
7. **Given** el panel de monitoreo, **When** el administrador lo abre, **Then** ve todos los
   camiones en tiempo real con su estado (en ruta, sin señal, fuera de servicio).
8. **Given** cualquier acción del administrador, **When** se completa, **Then** queda registrada
   con usuario, acción y fecha/hora.

---

### User Story 3 - Recepción de posiciones desde el GPS del camión (Priority: P1)

El dispositivo GPS de cada camión envía su posición al sistema cada 10 a 30 segundos; el sistema
solo acepta posiciones de dispositivos registrados y guarda la última posición de cada camión.

**Why this priority**: Es la única fuente de ubicación de los camiones; sin ella no hay
seguimiento en tiempo real.

**Independent Test**: Un dispositivo registrado envía posiciones y se guarda la última con fecha
y hora; un dispositivo no registrado envía posiciones y son rechazadas.

**Acceptance Scenarios**:

1. **Given** un dispositivo registrado, **When** envía una posición, **Then** el sistema la
   guarda como última posición conocida del camión con su fecha y hora.
2. **Given** un dispositivo no registrado o con credencial inválida, **When** envía una
   posición, **Then** el sistema la rechaza y no la guarda.
3. **Given** un camión que deja de enviar posición, **When** pasan más de 5 minutos, **Then** el
   camión se muestra como "Sin señal" en la app y en el panel.

---

### User Story 4 - Registro, inicio de sesión y acceso por rol (Priority: P2)

Un ciudadano se registra con nombre, teléfono, correo y contraseña, acepta el aviso de
privacidad, inicia sesión y su sesión se mantiene abierta hasta que la cierre. Choferes y
administradores usan cuentas creadas por un administrador. Cada usuario ve solo las pantallas de
su rol.

**Why this priority**: Necesario para personalizar la colonia, el domicilio y las notificaciones,
pero el mapa puede probarse antes con cuentas de prueba.

**Independent Test**: Un ciudadano se registra, cierra la app, la vuelve a abrir y sigue con
sesión; un chofer inicia sesión y solo ve la sección del chofer.

**Acceptance Scenarios**:

1. **Given** una persona nueva, **When** se registra con nombre, teléfono, correo y contraseña y
   acepta el aviso de privacidad, **Then** se crea su cuenta de ciudadano.
2. **Given** una persona en el registro, **When** no acepta el aviso de privacidad, **Then** no
   se crea la cuenta.
3. **Given** un ciudadano registrado, **When** olvida su contraseña y la solicita, **Then**
   recibe por correo un medio para restablecerla.
4. **Given** un usuario con sesión iniciada, **When** cierra y vuelve a abrir la app, **Then**
   sigue con sesión hasta que la cierre manualmente.
5. **Given** el registro de la app, **When** alguien intenta crear una cuenta de chofer o
   administrador, **Then** no es posible; solo un administrador puede crear esas cuentas.
6. **Given** un usuario con sesión, **When** navega la app, **Then** solo ve las pantallas de su
   rol.

---

### User Story 5 - Sección del chofer (Priority: P2)

El chofer ve si está "Activo" o "Inactivo", el camión y la ruta del día (colonias en orden,
horario y recorrido en el mapa), la fecha y hora de su asignación y su horario semanal, incluso
sin conexión a internet, y recibe recordatorios de su turno.

**Why this priority**: Ayuda a la operación, pero el seguimiento del camión funciona sin ella
porque la ubicación viene del GPS.

**Independent Test**: Se asigna una ruta a un chofer, el chofer ve su estado "Activo", su camión
y su ruta; luego se desconecta de internet y sigue consultando su ruta y su horario.

**Acceptance Scenarios**:

1. **Given** un chofer sin ruta, **When** abre la app, **Then** ve "Inactivo" y el mensaje "No
   tienes ruta asignada".
2. **Given** un chofer con la app abierta, **When** el administrador le asigna o le quita la
   ruta, **Then** su estado cambia automáticamente.
3. **Given** un chofer activo, **When** abre su pantalla principal, **Then** ve su camión, las
   colonias de la ruta de hoy en orden, el horario, el recorrido en el mapa y la fecha y hora de
   la asignación.
4. **Given** un chofer, **When** abre "Mi horario semanal", **Then** ve los días que trabaja, la
   hora de inicio de cada turno y la ruta de cada día.
5. **Given** un chofer con recordatorios activos, **When** llega la noche anterior a un turno y
   una hora antes de iniciarlo, **Then** recibe un recordatorio en cada momento, aunque no tenga
   internet en ese momento.
6. **Given** un cambio de horario o de ruta, **When** el chofer recupera conexión, **Then** su
   horario, su ruta y sus recordatorios se actualizan.
7. **Given** un chofer que inició sesión, **When** pierde la conexión, **Then** puede consultar
   la ruta del día y el horario semanal guardados en su celular.
8. **Given** un chofer, **When** desactiva los recordatorios, **Then** deja de recibirlos.
9. **Given** un chofer con una ruta asignada que no opera hoy, **When** abre su pantalla
   principal, **Then** ve "Activo", el mensaje "Hoy no hay recolección en tu ruta" y su próximo
   turno.

---

### User Story 6 - Notificaciones de llegada al ciudadano (Priority: P2)

El ciudadano recibe un aviso cuando el camión está a unos 10 minutos de la colonia de su
domicilio y otro cuando entra a su colonia, una sola vez por día cada uno.

**Why this priority**: Aporta mucho valor (no tener que vigilar el mapa), pero depende de la
historia 1.

**Independent Test**: Con notificaciones activas, se simula el avance de un camión hacia la
colonia del ciudadano y se verifica que llegan exactamente dos avisos ese día.

**Acceptance Scenarios**:

1. **Given** notificaciones activas, **When** el tiempo estimado a la colonia del domicilio llega
   a aproximadamente 10 minutos, **Then** el ciudadano recibe un aviso.
2. **Given** notificaciones activas, **When** el camión entra a la zona de la colonia del
   domicilio, **Then** el ciudadano recibe un aviso.
3. **Given** que un aviso ya se envió hoy, **When** la condición vuelve a cumplirse ese mismo
   día, **Then** no se envía de nuevo.
4. **Given** un ciudadano con notificaciones desactivadas, **When** se cumple cualquier
   condición, **Then** no recibe avisos.

---

### User Story 7 - Calendario de recolección (Priority: P3)

El ciudadano consulta qué días y en qué horario aproximado pasa el camión por su colonia o por
cualquier otra colonia que busque.

**Why this priority**: Información útil y de bajo costo, pero complementaria al mapa.

**Independent Test**: Con una ruta configurada, el ciudadano ve los días y horarios de su
colonia; el administrador cambia el horario y el calendario muestra el nuevo.

**Acceptance Scenarios**:

1. **Given** una colonia en una ruta, **When** el ciudadano abre el calendario, **Then** ve los
   días de la semana y el horario aproximado de paso.
2. **Given** el calendario, **When** el ciudadano busca otra colonia, **Then** ve el calendario de
   esa colonia.
3. **Given** un cambio de días u horarios de la ruta por el administrador, **When** el ciudadano
   consulta el calendario, **Then** ve los días y horarios nuevos.

---

### User Story 8 - Perfil, configuración y ayuda (Priority: P3)

El ciudadano ve y edita su perfil (foto, nombre, teléfono, correo y dirección), cambia su
contraseña, activa o desactiva notificaciones, elige el tema, administra sus sesiones abiertas y
consulta preguntas frecuentes y datos de contacto que el administrador edita desde el panel.

**Why this priority**: Mejora la experiencia, pero no es necesaria para el seguimiento del
camión.

**Independent Test**: Un ciudadano cambia su foto, su dirección y el tema; cierra la sesión de
otro dispositivo; el administrador edita una pregunta frecuente y el ciudadano la ve.

**Acceptance Scenarios**:

1. **Given** un ciudadano, **When** abre su perfil, **Then** ve foto, nombre, teléfono, correo y
   dirección.
2. **Given** un ciudadano, **When** sube o cambia su foto, **Then** la nueva foto aparece en su
   perfil.
3. **Given** un ciudadano con ubicación concedida, **When** se detectan su dirección y su
   colonia, **Then** puede corregirlas manualmente.
4. **Given** un ciudadano, **When** cambia su contraseña, **Then** el sistema le pide la
   contraseña actual y solo la cambia si es correcta.
5. **Given** un ciudadano, **When** elige tema claro, oscuro o del sistema, **Then** la app usa
   ese tema.
6. **Given** un ciudadano con sesiones en otros dispositivos, **When** cierra una de ellas,
   **Then** ese dispositivo pierde la sesión.
7. **Given** que el administrador edita preguntas frecuentes o datos de contacto, **When** el
   ciudadano abre Ayuda y soporte, **Then** ve el contenido actualizado.
8. **Given** un ciudadano en Mi cuenta, **When** elige eliminar su cuenta y confirma con su
   contraseña, **Then** se borran sus datos personales y su foto, se cierran todas sus sesiones y
   ya no puede iniciar sesión con esa cuenta.

---

### User Story 9 - Gestión de usuarios (Priority: P3)

El administrador consulta usuarios, desactiva cuentas y asigna roles.

**Why this priority**: Necesario para la operación continua, pero no para el primer uso.

**Independent Test**: El administrador desactiva una cuenta de ciudadano y esa persona ya no
puede iniciar sesión.

**Acceptance Scenarios**:

1. **Given** un administrador, **When** consulta la lista de usuarios, **Then** ve los usuarios
   con su rol y estado.
2. **Given** una cuenta activa, **When** el administrador la desactiva, **Then** el usuario ya no
   puede iniciar sesión y sus sesiones abiertas se cierran.
3. **Given** un usuario, **When** el administrador le asigna un rol, **Then** el usuario ve solo
   las pantallas de su nuevo rol.

---

### Edge Cases

- Un camión cambia a "en mantenimiento" o "fuera de servicio" con una ruta asignada: deja de
  mostrarse como en ruta y el panel lo indica.
- Un dispositivo GPS envía posiciones con fecha anterior a la última guardada: no reemplazan la
  última posición conocida.
- Un dispositivo GPS envía una posición mientras su camión está dado de baja: se rechaza.
- El ciudadano no concede ubicación y no tiene colonia en su domicilio: se le pide elegir su
  colonia.
- El domicilio del ciudadano no pertenece a ninguna colonia registrada: se muestra el mensaje de
  colonia sin camión asignado y se le permite corregir la dirección.
- Una colonia pertenece a más de una ruta el mismo día: se muestran el camión y el tiempo
  estimado de la ruta que pasará primero.
- El camión pasa por la colonia sin haberse enviado el aviso de 10 minutos (por ejemplo, tras un
  periodo "Sin señal"): se envía solo el aviso de entrada a la colonia.
- Un chofer recibe una ruta nueva para hoy después de la hora de su recordatorio: el recordatorio
  ya pasado no se envía.
- El horario semanal de un chofer indica una ruta o un camión distintos a los de la asignación
  vigente: el estado del chofer, su ruta de hoy y el camión que ven los ciudadanos siguen la
  asignación vigente; el horario semanal solo cambia lo que se muestra en "Mi horario semanal" y
  los recordatorios.
- El chofer cierra sesión: se borran su ruta y su horario guardados en el celular y se cancelan
  sus recordatorios.
- El ciudadano cambia el domicilio a otra colonia el mismo día: los avisos de llegada se aplican
  a la nueva colonia.
- Una persona que eliminó su cuenta se registra de nuevo con el mismo correo: se crea una cuenta
  nueva sin datos de la anterior.

## Requirements *(mandatory)*

### Functional Requirements

**Cuentas y acceso**

- **FR-001**: El sistema DEBE permitir que un ciudadano se registre con nombre, teléfono, correo
  electrónico y contraseña.
- **FR-002**: El sistema DEBE mostrar el aviso de privacidad en el registro y exigir su
  aceptación antes de crear la cuenta.
- **FR-003**: El sistema DEBE permitir iniciar sesión con correo y contraseña.
- **FR-004**: El sistema DEBE permitir recuperar la contraseña por correo electrónico.
- **FR-005**: La sesión en la app DEBE mantenerse abierta hasta que el usuario la cierre o se
  cierre desde otro dispositivo o por desactivación de la cuenta.
- **FR-006**: Solo un administrador DEBE poder crear cuentas de chofer y de administrador.
- **FR-007**: El sistema DEBE manejar tres roles (ciudadano, chofer y administrador) y mostrar a
  cada usuario solo las pantallas y acciones de su rol.
- **FR-008**: El administrador DEBE poder consultar usuarios, desactivar cuentas y asignar roles.

**Ubicación de los camiones**

- **FR-009**: El sistema DEBE recibir posiciones solo de dispositivos GPS registrados por el
  administrador; cada dispositivo DEBE identificarse con un identificador único y una credencial
  propia.
- **FR-010**: El sistema DEBE rechazar posiciones de dispositivos no registrados, con credencial
  inválida o asociados a un camión dado de baja.
- **FR-011**: El sistema DEBE guardar la última posición conocida de cada camión con su fecha y
  hora.
- **FR-057**: El sistema DEBE conservar las posiciones recibidas de los camiones durante 30 días y
  borrar automáticamente las que tengan más de 30 días; la última posición conocida de cada
  camión DEBE conservarse siempre. Estas posiciones se usan solo para la operación (tiempo
  estimado, velocidad promedio, "ya pasó") y no se ofrecen como historial de recorridos.
- **FR-012**: El sistema DEBE marcar como "Sin señal" un camión que no envía posición por más de
  5 minutos, mostrando su última ubicación y hace cuánto se recibió.
- **FR-013**: La ubicación de los camiones DEBE provenir únicamente del dispositivo GPS del
  camión, nunca del celular del chofer.

**Mapa del ciudadano**

- **FR-014**: La app DEBE pedir permiso de ubicación al abrirse, solo mientras está en uso, y
  explicar para qué se usa.
- **FR-015**: El mapa DEBE centrarse en la colonia donde está el ciudadano si concede el permiso,
  o en la colonia de su domicilio registrado si lo rechaza.
- **FR-016**: Si la colonia tiene camión asignado, el mapa DEBE mostrar el camión moviéndose en
  tiempo real sin recargar la pantalla y el recorrido de la ruta del día.
- **FR-017**: Si la colonia no tiene camión asignado, la app DEBE mostrar "Aún no hay un camión
  asignado a tu colonia" sin recorrido ni tiempo estimado.
- **FR-018**: Cuando el administrador asigna o quita un camión, la app DEBE reflejarlo sin que el
  ciudadano cierre ni reinicie la app.
- **FR-019**: Si hoy no hay recolección en la colonia, la app DEBE mostrar el próximo día y
  horario de paso.
- **FR-020**: La app DEBE ofrecer búsqueda de colonias para consultar el camión, los tiempos y el
  calendario de otra colonia.
- **FR-021**: La ubicación del ciudadano DEBE usarse solo para centrar el mapa y detectar su
  colonia; el sistema NO DEBE guardar un historial de ubicaciones de ciudadanos.

**Tiempo estimado de llegada**

- **FR-022**: El sistema DEBE calcular el tiempo estimado de llegada a la colonia y al domicilio
  a partir de la posición actual del camión, el orden de las colonias en la ruta y la velocidad
  promedio del recorrido. El tiempo al domicilio DEBE calcularse hasta el punto del domicilio en
  el mapa siguiendo el recorrido de la ruta.
- **FR-023**: El tiempo estimado DEBE recalcularse con cada nueva posición del camión.
- **FR-024**: El tiempo estimado DEBE mostrarse como "Aproximadamente X minutos".
- **FR-025**: Si el camión ya pasó por la colonia ese día, la app DEBE mostrar "El camión ya pasó
  por tu colonia hoy a las HH:MM".
- **FR-026**: Si el camión está "Sin señal", la app DEBE indicar que el tiempo estimado puede no
  ser exacto.

**Notificaciones del ciudadano**

- **FR-027**: El sistema DEBE avisar al ciudadano cuando el camión esté a aproximadamente
  10 minutos de la colonia de su domicilio.
- **FR-028**: El sistema DEBE avisar al ciudadano cuando el camión entre a la colonia de su
  domicilio.
- **FR-029**: Cada tipo de aviso DEBE enviarse como máximo una vez por día por ciudadano.
- **FR-030**: El ciudadano DEBE poder activar o desactivar las notificaciones desde
  Mi cuenta (sección Preferencias).

**Calendario**

- **FR-031**: La app DEBE mostrar los días de la semana y el horario aproximado de recolección de
  la colonia del ciudadano y de cualquier colonia buscada.
- **FR-032**: El calendario DEBE reflejar los días y horarios configurados por el administrador
  y actualizarse cuando cambien.

**Perfil, configuración y ayuda**

- **FR-033**: El perfil DEBE mostrar foto, nombre, teléfono, correo y dirección, y permitir subir
  o cambiar la foto.
- **FR-034**: La app DEBE detectar la dirección, la colonia y el punto del domicilio en el mapa a
  partir de la ubicación, y permitir al ciudadano corregirlas manualmente, incluido mover el punto
  del domicilio en el mapa.
- **FR-035**: El ciudadano DEBE poder editar su perfil y cambiar su contraseña indicando la
  contraseña actual.
- **FR-036**: El ciudadano DEBE poder elegir tema claro, oscuro o el del sistema.
- **FR-037**: El ciudadano DEBE poder ver sus sesiones abiertas en otros dispositivos y cerrarlas.
- **FR-056**: El ciudadano DEBE poder eliminar su cuenta desde Mi cuenta confirmando con su
  contraseña; el sistema DEBE borrar su nombre, teléfono, correo, foto, domicilio y preferencias,
  cerrar todas sus sesiones y dejar anónimos los registros que lo referencien (por ejemplo,
  avisos enviados), conservando los registros de auditoría sin datos personales.
- **FR-038**: La app DEBE mostrar preguntas frecuentes y datos de contacto (teléfono y correo) del
  servicio de limpia, editables por el administrador desde el panel web.
- **FR-039**: Los textos que ve el usuario en la app y el panel DEBEN estar en español.

**Sección del chofer**

- **FR-040**: El chofer DEBE ver su estado "Activo" cuando tiene una asignación vigente (FR-052)
  e "Inactivo" con el mensaje "No tienes ruta asignada" cuando no la tiene; el estado DEBE
  depender solo de la asignación vigente, no del horario semanal, y DEBE cambiar
  automáticamente al asignar o quitar la ruta.
- **FR-041**: El chofer activo DEBE ver el camión y la ruta de su asignación vigente: si la ruta
  opera hoy, las colonias en orden, el horario, el recorrido en el mapa y la fecha y hora de la
  asignación; si la ruta no opera hoy, el mensaje "Hoy no hay recolección en tu ruta" y su
  próximo turno.
- **FR-042**: El chofer DEBE ver su horario semanal: días que trabaja, hora de inicio de cada
  turno y ruta de cada día.
- **FR-043**: El chofer DEBE recibir un recordatorio a las 20:00 del día anterior a cada turno,
  igual para todos los choferes (por ejemplo, "Mañana inicias a las 6:00 en la Ruta 3"), y otro
  una hora antes de iniciarlo.
- **FR-044**: Los recordatorios DEBEN programarse en el celular para llegar aunque no haya
  internet en ese momento, y reprogramarse cuando cambie el horario y el chofer tenga conexión.
- **FR-045**: El chofer DEBE poder activar o desactivar los recordatorios.
- **FR-046**: La ruta del día y el horario semanal DEBEN guardarse en el celular al iniciar
  sesión para consultarlos sin conexión, y actualizarse cuando el chofer tenga conexión.

**Panel del administrador**

- **FR-047**: El administrador DEBE poder dar de alta, editar y dar de baja camiones con número
  económico, placas, identificador del dispositivo GPS y estado (activo, en mantenimiento o
  fuera de servicio).
- **FR-048**: El administrador DEBE poder crear, editar y desactivar cuentas de choferes; la
  relación entre chofer y camión se establece con la asignación de ruta (FR-052).
- **FR-049**: El administrador DEBE poder registrar colonias con su nombre y su zona en el mapa.
- **FR-050**: El administrador DEBE poder crear rutas indicando sus colonias, el orden, los días y
  el horario.
- **FR-051**: El administrador DEBE poder configurar el horario semanal de cada chofer: días de
  trabajo, hora de inicio del turno y ruta y camión de cada día; estos días y horarios DEBEN ser
  los mismos que ven los ciudadanos en el calendario. El horario semanal solo se usa para
  mostrar el horario al chofer (FR-042) y programar sus recordatorios (FR-043); NO DEBE
  determinar el estado del chofer, su ruta de hoy ni el camión que ven los ciudadanos, que
  dependen solo de la asignación vigente (FR-052).
- **FR-052**: El administrador DEBE poder asignar y quitar un camión y un chofer a cada ruta, con
  los efectos sobre el estado del chofer y la visibilidad del camión descritos en FR-018 y
  FR-040. Una ruta DEBE tener como máximo un camión y un chofer asignados a la vez; para
  sustituir el camión, el administrador cambia la asignación y los ciudadanos pasan a ver el
  camión nuevo.
- **FR-053**: El panel DEBE mostrar un mapa con todos los camiones en tiempo real y su estado (en
  ruta, sin señal, fuera de servicio).
- **FR-054**: Toda acción del administrador DEBE quedar registrada con usuario, acción y
  fecha/hora.

**Fuera de alcance**

- **FR-055**: Esta versión NO DEBE incluir reporte de incidencias, chat en vivo, historial de
  recorridos ni estadísticas, pagos, calificaciones del servicio, otros servicios municipales,
  notificaciones por SMS o WhatsApp, inicio de sesión con redes sociales ni app móvil para el
  administrador.

### Key Entities *(include if feature involves data)*

- **Usuario**: Persona con cuenta; nombre, teléfono, correo, foto, rol (ciudadano, chofer,
  administrador), estado (activa o desactivada) y preferencias (notificaciones, recordatorios,
  tema).
- **Domicilio**: Dirección del ciudadano, la colonia a la que pertenece y un punto en el mapa;
  detectados o corregidos manualmente por el ciudadano.
- **Sesión**: Sesión abierta de un usuario en un dispositivo; puede cerrarse desde otro
  dispositivo.
- **Camión**: Número económico, placas y estado (activo, en mantenimiento, fuera de servicio);
  su chofer se determina por la asignación vigente.
- **Dispositivo GPS**: Identificador único y credencial propia; pertenece a un camión.
- **Posición**: Ubicación de un camión con fecha y hora; la más reciente es la última posición
  conocida.
- **Colonia**: Nombre y zona en el mapa.
- **Ruta**: Colonias en orden, días de la semana, horario y recorrido.
- **Asignación**: Relación de una ruta con un camión y un chofer, con fecha y hora de asignación;
  cada ruta tiene como máximo una asignación vigente. La asignación vigente es la única fuente de
  verdad del estado del chofer, su ruta y el camión que ven los ciudadanos.
- **Horario semanal**: Para cada chofer y día, si trabaja, la hora de inicio del turno y la ruta y
  camión que le tocan; solo sirve para mostrar horarios y programar recordatorios.
- **Aviso enviado**: Registro de que un ciudadano recibió un tipo de aviso en una fecha, para no
  repetirlo ese día.
- **Pregunta frecuente / Datos de contacto**: Contenido de Ayuda y soporte editable por el
  administrador.
- **Registro de auditoría**: Usuario, acción y fecha/hora de cada acción del administrador.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En el 95% de los casos, una nueva posición del camión se ve en el mapa del
  ciudadano y del panel en menos de 5 segundos desde que el dispositivo la envía.
- **SC-002**: Un ciudadano ve el camión de su colonia y su tiempo estimado en menos de 5 segundos
  desde que abre la app con conexión.
- **SC-003**: En el 80% de los casos, el camión llega a la colonia dentro de ±5 minutos del tiempo
  estimado mostrado cuando faltaban 10 minutos.
- **SC-004**: El 100% de los avisos de llegada se envía como máximo una vez por día por ciudadano
  y tipo de aviso.
- **SC-005**: Al asignar o quitar una ruta, el ciudadano y el chofer ven el cambio en menos de
  10 segundos sin reiniciar la app.
- **SC-006**: Un camión que deja de enviar posición aparece como "Sin señal" a más tardar
  6 minutos después de su última posición.
- **SC-007**: El 100% de las posiciones enviadas por dispositivos no registrados es rechazado.
- **SC-008**: El chofer puede consultar su ruta y su horario semanal sin conexión en el 100% de
  los casos tras haber iniciado sesión, y recibe sus dos recordatorios por turno.
- **SC-009**: Un ciudadano nuevo completa el registro en menos de 3 minutos.
- **SC-010**: El 100% de las acciones del administrador queda registrada con usuario, acción y
  fecha/hora.

## Assumptions

- El tiempo a la colonia se mide hasta la entrada del camión a la zona de la colonia.
- "Entrar a la colonia" significa que la posición del camión cae dentro de la zona de la colonia
  registrada por el administrador.
- El camión "ya pasó" por una colonia cuando hoy registró posiciones dentro de su zona y luego
  avanzó a una colonia posterior de la ruta.
- La velocidad promedio del recorrido se obtiene de las posiciones del camión durante el
  recorrido del día; si aún no hay suficientes, se usa un valor predeterminado configurado.
- Toda la operación usa una sola zona horaria (la del municipio).
- El enlace de recuperación de contraseña caduca tras un tiempo limitado (por ejemplo, 1 hora).
- Los dispositivos GPS tienen conexión de datos propia y pueden enviar posiciones directamente al
  sistema.
- El servicio de mapas que se use permite mostrar el recorrido y las zonas de las colonias.
- Aunque se conservan 30 días de posiciones (FR-057), ningún usuario puede consultarlas como
  historial de recorridos ni estadísticas.

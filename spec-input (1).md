/speckit.specify Construir un sistema de monitoreo en tiempo real de camiones de recolección de basura, compuesto por una app móvil para ciudadanos y choferes, y un panel web para administradores. Cada camión tiene instalado un dispositivo GPS que envía su ubicación al sistema, y los ciudadanos pueden ver en un mapa por dónde va el camión y en cuánto tiempo llegará a su colonia y a su domicilio.

## Roles del sistema
- **Ciudadano:** usa la app móvil para ver los camiones en el mapa, consultar tiempos de llegada y recibir notificaciones.
- **Chofer:** usa la app móvil para consultar el camión y la ruta que le tocan. No envía su ubicación.
- **Administrador:** usa el panel web para gestionar camiones, choferes, colonias, rutas y usuarios.

## Features principales

### Registro e inicio de sesión (app móvil)
- El ciudadano se registra con nombre, teléfono, correo electrónico y contraseña
- Inicio de sesión con correo y contraseña
- Recuperación de contraseña por correo electrónico
- La sesión se mantiene abierta hasta que el usuario la cierre
- Las cuentas de chofer y administrador solo las crea un administrador (no hay autorregistro para esos roles)
- Después de iniciar sesión, cada usuario ve únicamente las pantallas de su rol

### Ubicación de los camiones (dispositivo GPS)
- Cada camión tiene un dispositivo GPS instalado con conexión propia; no depende del celular del chofer
- El dispositivo envía la posición del camión de forma periódica (aproximadamente cada 10 a 30 segundos)
- Solo los dispositivos GPS registrados por el administrador pueden enviar posiciones; cada dispositivo tiene un identificador único
- El sistema guarda la última posición conocida de cada camión con su fecha y hora
- Si un camión deja de enviar posición por más de 5 minutos, se muestra como "Sin señal", con su última ubicación conocida y hace cuánto tiempo se recibió

### Pantalla de inicio: mapa en tiempo real (ciudadano)
- Al abrir la app se solicita permiso de ubicación
  - Si lo concede, el mapa se centra en su colonia
  - Si lo rechaza, se muestra un mensaje explicando para qué se usa y el mapa se centra en la colonia de su domicilio registrado
- El seguimiento de su colonia se activa cuando el administrador asigna un camión a la ruta que pasa por ella:
  - **Con camión asignado:** se muestra en el mapa el camión moviéndose en tiempo real sin recargar la pantalla
  - **Sin camión asignado:** se muestra el mensaje "Aún no hay un camión asignado a tu colonia" y no se muestra recorrido ni tiempo estimado
- En cuanto el administrador asigna el camión, el ciudadano empieza a verlo sin tener que cerrar ni reiniciar la app
- Se dibuja en el mapa el recorrido de la ruta del día
- Se muestra el tiempo estimado de llegada del camión a su colonia y a su domicilio
- Si hoy no hay recolección en su colonia, se muestra el próximo día y horario de paso
- Barra de búsqueda de colonias para consultar el camión y los tiempos de otra colonia

### Calendario de recolección (ciudadano)
- El ciudadano ve qué días de la semana pasa el camión por su colonia y en qué horario aproximado
- Puede consultar también el calendario de cualquier colonia desde la barra de búsqueda
- Si el administrador cambia los días u horarios de una ruta, el calendario se actualiza

### Tiempo estimado de llegada
- Se calcula con la posición actual del camión, el orden de las colonias en la ruta y la velocidad promedio del recorrido
- Se recalcula cada vez que llega una nueva posición del camión
- Se muestra como "Aproximadamente X minutos"
- Si el camión ya pasó por la colonia ese día, se muestra "El camión ya pasó por tu colonia hoy a las HH:MM"
- Si el camión está "Sin señal", se indica que el tiempo estimado puede no ser exacto

### Notificaciones (ciudadano)
- Aviso cuando el camión esté a aproximadamente 10 minutos de la colonia de su domicilio
- Aviso cuando el camión entre a la colonia de su domicilio
- Cada aviso se envía una sola vez por día
- El ciudadano puede activar o desactivar las notificaciones desde Configuración

### Perfil (ciudadano)
- Muestra foto de perfil, nombre, teléfono, correo y dirección
- El ciudadano puede subir o cambiar su foto de perfil
- La dirección y la colonia se detectan a partir de su ubicación y el ciudadano puede corregirlas manualmente

### Configuración (ciudadano)
- Editar información del perfil
- Cambiar contraseña (pidiendo la contraseña actual)
- Activar o desactivar notificaciones
- Cambiar el tema: claro, oscuro o el del sistema
- Ver las sesiones abiertas en otros dispositivos y cerrarlas

### Ayuda y soporte (ciudadano)
- Sección de preguntas frecuentes
- Datos de contacto del servicio de limpia (teléfono y correo)
- El contenido de esta sección lo administra el administrador desde el panel web

### Sección del chofer (app móvil)
- El chofer inicia sesión con la cuenta que le creó el administrador
- En su pantalla principal ve su estado:
  - **Activo:** cuando el administrador le asigna una ruta
  - **Inactivo:** cuando no tiene ninguna ruta asignada; se muestra el mensaje "No tienes ruta asignada"
- El estado cambia automáticamente en cuanto el administrador asigna o quita la ruta
- Cuando está activo, ve el camión que tiene asignado
- Cuando está activo, ve la ruta que le toca hoy: colonias en orden, horario y recorrido en el mapa
- Ve la fecha y hora en que el administrador le asignó la ruta
- **Mi horario semanal:** ve qué días trabaja en la semana, la hora de inicio de su turno y la ruta de cada día, para poder organizarse desde su casa antes de salir
- Si el administrador cambia su horario o su ruta, el cambio se refleja en su horario semanal
- **Recordatorios de turno:** el chofer recibe dos notificaciones para que no se le olvide su turno:
  - La noche anterior (por ejemplo: "Mañana inicias a las 6:00 en la Ruta 3")
  - Una hora antes de iniciar su turno
- Los recordatorios se programan en el celular con el horario guardado, para que lleguen aunque el chofer no tenga internet en ese momento
- Si el horario cambia, los recordatorios se reprograman la próxima vez que el chofer tenga conexión
- El chofer puede activar o desactivar los recordatorios
- La ruta del día y el horario semanal se guardan en el celular al iniciar sesión, para poder consultarlos sin conexión a internet
- Si cambia la asignación de ruta, se actualiza la próxima vez que el chofer tenga conexión

### Panel web del administrador
- **Camiones:** dar de alta, editar y dar de baja camiones (número económico, placas, identificador del dispositivo GPS y estado: activo, en mantenimiento o fuera de servicio)
- **Choferes:** crear, editar y desactivar cuentas de choferes, y asignar un chofer a cada camión
- **Colonias:** registrar colonias con su nombre y su zona en el mapa
- **Rutas:** crear rutas indicando las colonias que recorre, en qué orden, en qué días y en qué horario
- **Horarios semanales:** configurar para toda la semana qué días trabaja cada chofer, a qué hora inicia su turno y qué ruta y camión le tocan cada día; estos mismos días y horarios son los que ven los ciudadanos en el calendario de su colonia
- **Asignaciones:** asignar un camión y un chofer a cada ruta; al asignar, el chofer pasa a "Activo" y los ciudadanos de las colonias de esa ruta empiezan a ver el camión; al quitar la asignación, el chofer pasa a "Inactivo" y el camión deja de mostrarse en esas colonias
- **Monitoreo:** mapa con todos los camiones en tiempo real, mostrando su estado (en ruta, sin señal, fuera de servicio)
- **Usuarios:** consultar usuarios, desactivar cuentas y asignar roles
- **Ayuda y soporte:** editar las preguntas frecuentes y los datos de contacto que ven los ciudadanos
- Todas las acciones del administrador quedan registradas con usuario, acción y fecha/hora

## Lo que NO se va a construir
- No habrá reporte de incidencias en esta versión (se evaluará para una versión futura con límites contra reportes falsos)
- No habrá chat en vivo con soporte
- No habrá historial de recorridos pasados ni estadísticas
- El chofer no enviará su ubicación desde su celular; la ubicación solo viene del dispositivo GPS del camión
- No habrá pagos, calificaciones del servicio ni otros servicios municipales
- No habrá notificaciones por SMS ni WhatsApp
- No habrá inicio de sesión con Google, Facebook u otras redes sociales
- No habrá app móvil para el administrador; su gestión es solo desde el panel web

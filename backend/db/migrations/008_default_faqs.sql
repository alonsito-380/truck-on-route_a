-- Default frequently asked questions for the app's Ayuda screen, so a new installation (Railway)
-- does not show it empty. Only inserted when there are none yet; the admin edits them later in
-- the panel (Ayuda).
INSERT INTO faqs (question, answer, position, is_published)
SELECT question, answer, position, 1
FROM (
  SELECT 1 AS position,
         '¿Qué días pasa el camión por mi colonia?' AS question,
         'Abre la pestaña Calendario: verás el mes con un punto verde en los días de recolección de tu colonia y la hora aproximada. Las horas pueden variar unos minutos según el tráfico.' AS answer
  UNION ALL SELECT 2,
         '¿Por qué no veo el camión en el mapa?',
         'El camión aparece cuando tiene una ruta asignada y su GPS está enviando la ubicación. Si hoy no hay recolección en tu colonia, o el camión todavía no sale, verás el horario en lugar del camión.'
  UNION ALL SELECT 3,
         '¿Qué significa "Sin señal"?',
         'El GPS del camión no ha enviado su ubicación en los últimos minutos (por ejemplo, en una zona sin cobertura). En cuanto vuelva la señal, el camión se mueve otra vez en el mapa. Mientras tanto, el tiempo de llegada puede no ser exacto.'
  UNION ALL SELECT 4,
         '¿Cada cuánto se actualiza la ubicación del camión?',
         'Cada pocos segundos, mientras el GPS del camión tenga señal. No necesitas recargar la pantalla: el mapa y el tiempo de llegada se actualizan solos.'
  UNION ALL SELECT 5,
         '¿Cómo activo los avisos de llegada?',
         'En Mi cuenta → Notificaciones activa "Avisos de llegada del camión". Te avisamos cuando el camión esté a unos 10 minutos y cuando entre a tu colonia. En el Calendario también puedes activar recordatorios la noche anterior.'
  UNION ALL SELECT 6,
         '¿Qué hago si el camión no pasó?',
         'Revisa en el Calendario si hoy era día de recolección. Si sí lo era y el camión no pasó, comunícate con el servicio de limpia desde el botón "Contactar soporte" de esta pantalla para que lo reporten.'
  UNION ALL SELECT 7,
         '¿Cómo cambio mi colonia o mi domicilio?',
         'En Mi cuenta → Mi colonia. Si diste permiso de ubicación, la app te sugiere la colonia donde estás para guardarla con un toque; también puedes buscarla por nombre.'
  UNION ALL SELECT 8,
         '¿La app guarda mi ubicación?',
         'No. Tu ubicación solo se usa en tu teléfono para detectar en qué colonia estás y mostrar tu punto en el mapa. En el servidor solo se guarda la colonia que eliges.'
  UNION ALL SELECT 9,
         '¿Qué datos personales guardan y cómo los borro?',
         'Tu nombre, correo, teléfono y colonia, para darte el servicio. Puedes leer el aviso de privacidad, descargar tus datos o eliminar tu cuenta en Mi cuenta → Privacidad.'
  UNION ALL SELECT 10,
         '¿Olvidé mi contraseña, qué hago?',
         'En la pantalla de inicio de sesión toca "¿Olvidaste tu contraseña?" y escribe tu correo: te enviaremos un enlace para crear una nueva.'
) AS defaults
WHERE NOT EXISTS (SELECT 1 FROM faqs);

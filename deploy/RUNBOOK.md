# Runbook de producción

Procedimientos para operar Truck On Route en un servidor propio. Las decisiones y el porqué
están en [deployment.md](../specs/001-garbage-truck-tracking/deployment.md); aquí solo van los
pasos. Haz todo primero en **staging** y después en **producción**.

En los ejemplos, `example.mx` es el dominio del municipio y `/opt/recoleccion` la carpeta de la
aplicación en la VM.

> **Versión final (cierre, 2026-11-30).** La opción recomendada para publicar con el plan
> gratuito es **Railway** (MySQL + backend + panel): sigue [docs/railway.md](../docs/railway.md).
> Este runbook describe la alternativa con servidor propio (VM + Caddy) y sigue siendo válido.
> En cualquiera de las dos:
>
> - Las migraciones se aplican solas al arrancar el backend en Railway
>   (`scripts/start-prod.js`); en la VM, `scripts/remote-deploy.sh` corre `npm run db:migrate` antes de `up -d`
>   (§6). Nunca se corre el seed en producción.
> - Google Maps: `MAP_PROVIDER`, `GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_MAP_ID`
>   ([docs/google-maps.md](../docs/google-maps.md)).
> - Aviso de privacidad: `PRIVACY_RESPONSIBLE_NAME`, `PRIVACY_RESPONSIBLE_ADDRESS`,
>   `PRIVACY_CONTACT_EMAIL` ([docs/aviso-de-privacidad.md](../docs/aviso-de-privacidad.md)).
> - GPS: [docs/conectar-gps.md](../docs/conectar-gps.md) (JSON nativo y OsmAnd/Traccar).
> - Seguridad: [docs/seguridad.md](../docs/seguridad.md).

## Contenido de esta carpeta

| Archivo | Para qué |
|---|---|
| `docker-compose.prod.yml` | Servicios `backend` y `caddy` en la VM |
| `Caddyfile`, `web.Dockerfile` | Imagen de Caddy con HTTPS y el panel (que incluye la página pública `/privacidad`) |
| `.env.production.example` | Variables del backend (copiar a `/opt/recoleccion/.env.production`) |
| `backup.env.example` | Variables del respaldo (copiar a `/opt/recoleccion/backup.env`) |
| `scripts/remote-deploy.sh`, `scripts/ci-ssh-deploy.sh` | Despliegue desde GitHub Actions |
| `scripts/backup-db.sh`, `scripts/restore-db.sh` | Respaldo diario y restauración |
| `scripts/smoke.sh` | Prueba rápida después de cada despliegue |
| `systemd/backup-db.service`, `systemd/backup-db.timer` | Respaldo a las 02:30 |

## 1. Provisionar la VM

1. Crear una VM Ubuntu Server LTS (2 vCPU / 4 GB / 50 GB) en la misma región que la BD.
2. Como root, crear el usuario `deploy` con llave SSH y sin contraseña:
   ```bash
   adduser --disabled-password --gecos "" deploy
   mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/
   chown -R deploy:deploy /home/deploy/.ssh && chmod 700 /home/deploy/.ssh
   ```
3. En `/etc/ssh/sshd_config`: `PermitRootLogin no`, `PasswordAuthentication no`. Reiniciar `ssh`.
4. Firewall (solo 22, 80 y 443; limita el 22 a las IPs de administración si se puede):
   ```bash
   ufw default deny incoming && ufw default allow outgoing
   ufw allow from <ip-admin> to any port 22 proto tcp   # o: ufw allow 22/tcp
   ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp
   ufw enable
   ```
   Repite la regla en el firewall del proveedor si tiene uno.
5. Actualizaciones automáticas y zona horaria UTC:
   ```bash
   apt install -y unattended-upgrades && dpkg-reconfigure -plow unattended-upgrades
   timedatectl set-timezone UTC
   ```
6. Docker Engine con el plugin de Compose (guía oficial de Docker para Ubuntu) y
   `usermod -aG docker deploy`.
7. Herramientas del respaldo: `apt install -y mysql-client age rclone curl`.
8. Carpetas:
   ```bash
   mkdir -p /opt/recoleccion/{scripts,secrets}
   chown -R deploy:deploy /opt/recoleccion && chmod 700 /opt/recoleccion/secrets
   ```

## 2. Base de datos administrada

1. Crear MySQL **8.4** en la misma región, con acceso solo desde la VM (*trusted sources* o red
   privada). Nunca abierto a Internet.
2. Parámetros del clúster: `time_zone = '+00:00'`, `sql_require_primary_key = ON`,
   juego de caracteres `utf8mb4`.
3. Descargar el certificado CA del proveedor a `/opt/recoleccion/secrets/db-ca.crt`
   (`chmod 644`; no es secreto, pero sí obligatorio).
4. Crear la BD y los tres usuarios con contraseñas de `openssl rand -base64 48`:
   ```sql
   CREATE DATABASE recoleccion CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

   CREATE USER 'app_user'@'%' IDENTIFIED BY '…' REQUIRE SSL;
   GRANT SELECT, INSERT, UPDATE, DELETE ON recoleccion.* TO 'app_user'@'%';

   CREATE USER 'migrator'@'%' IDENTIFIED BY '…' REQUIRE SSL;
   GRANT ALL PRIVILEGES ON recoleccion.* TO 'migrator'@'%';

   CREATE USER 'backup_user'@'%' IDENTIFIED BY '…' REQUIRE SSL;
   GRANT SELECT, LOCK TABLES, SHOW VIEW, TRIGGER, EVENT ON recoleccion.* TO 'backup_user'@'%';
   GRANT PROCESS ON *.* TO 'backup_user'@'%';
   ```
   Si el proveedor permite limitar el host, cambia `'%'` por la IP privada de la VM.
5. Verificar que los respaldos automáticos y el PITR estén activos y anotar su retención.

## 3. DNS y correo

| Registro | Valor |
|---|---|
| `A` / `AAAA` `api` | IP de la VM |
| `A` / `AAAA` `panel` | IP de la VM |
| `CAA` `@` | `0 issue "letsencrypt.org"` |
| SPF `TXT @` | `v=spf1 include:spf.brevo.com ~all` (si ya hay SPF, agrega el `include`) |
| DKIM | los `TXT`/`CNAME` que entrega Brevo al autenticar el dominio |
| DMARC `TXT _dmarc` | `v=DMARC1; p=quarantine; rua=mailto:dmarc@example.mx` |

Para staging usa `api.staging` y `panel.staging`. Espera a que el DNS resuelva antes del primer
arranque: Caddy pide los certificados en cuanto inicia.

## 4. Almacenamiento (Cloudflare R2)

1. Crear dos buckets: `recoleccion-fotos` y `recoleccion-respaldos`.
2. En `recoleccion-respaldos`, regla de ciclo de vida: borrar objetos a los **35 días**.
3. Crear dos tokens de API, cada uno limitado a su bucket:
   - fotos (lectura y escritura) → `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` del backend;
   - respaldos (solo escritura y lectura de objetos) → `rclone config` como usuario `deploy`,
     con el nombre de remoto que pongas en `RCLONE_REMOTE`.

## 5. Push en la app (Expo, FCM y APNs)

1. `cd mobile && npx eas-cli login && npx eas-cli init` (agrega el `projectId` a `app.json`).
2. Credenciales de push con `npx eas-cli credentials`:
   - **Android**: subir la llave JSON de la cuenta de servicio de **FCM v1** (Firebase →
     Configuración del proyecto → Cuentas de servicio).
   - **iOS**: dejar que EAS genere o suba la **llave APNs** (`.p8`) de la cuenta de Apple
     Developer.
3. En expo.dev → Access tokens, crear un token de robot y activar *Enhanced push security*.
   Ponerlo en `EXPO_ACCESS_TOKEN` del backend.
4. En `.env.production` cambiar `PUSH_DRIVER=expo` (en desarrollo es `socket`; ver research R10).
5. Builds: `npx eas-cli build --profile preview` (apunta a staging) y
   `npx eas-cli build --profile production` + `npx eas-cli submit`. Ajusta los dominios de
   `mobile/eas.json` antes del primer build.

## 6. Primer despliegue

1. En la VM, como `deploy`:
   ```bash
   cp .env.production.example /opt/recoleccion/.env.production   # copiado desde el repo
   chmod 600 /opt/recoleccion/.env.production
   ```
   Llenar todos los valores (secretos con `openssl rand -base64 48`). El backend **no arranca** si
   falta alguno.
2. En GitHub → Settings → Environments, crear `staging` y `production`:
   - secretos: `SSH_HOST`, `SSH_USER` (`deploy`), `SSH_KEY` (llave privada solo para despliegue),
     `SSH_KNOWN_HOSTS` (salida de `ssh-keyscan <host>` verificada a mano), `SMOKE_EMAIL`,
     `SMOKE_PASSWORD`; en staging además `SMOKE_GPS_DEVICE` y `SMOKE_GPS_KEY`;
   - variables: `API_URL` y `PANEL_URL`;
   - en `production`, *Required reviewers* con las personas que aprueban.
3. Hacer *merge* a `main`. `deploy.yml` corre CI, publica las imágenes con el SHA, despliega a
   staging (migración + `up -d`) y corre `smoke.sh`.
4. Crear el primer administrador y la cuenta técnica del smoke test. El script pide en la
   terminal lo que falte; la contraseña no se muestra y se pide dos veces (guárdala en el gestor
   de contraseñas):
   ```bash
   cd /opt/recoleccion
   docker compose -f docker-compose.prod.yml exec backend npm run create-admin -- --email ana@example.mx --name "Ana López"
   docker compose -f docker-compose.prod.yml exec backend npm run create-admin -- --email smoke@example.mx --name "Cuenta técnica"
   ```
   Sin terminal interactiva (por ejemplo en un script), pasa la contraseña en la variable
   `ADMIN_PASSWORD` (`exec -e ADMIN_PASSWORD=...`); nunca la escribas en un archivo.
   **No** corras `db:seed` ni `demo:reset` fuera de local: cargan datos y llaves de demostración.
5. Revisar `https://api.example.mx/readyz` (debe responder `200` con `db` y `jobs` en `ok`).
6. Configurar el monitor externo (UptimeRobot o Better Stack): `/healthz` cada minuto y un
   *heartbeat* diario cuya URL va en `HEARTBEAT_URL` de `backup.env`.
7. Aprobar el job `production` en GitHub Actions.

## 7. Respaldos

Instalación (una vez por VM):

```bash
cp backup.env.example /opt/recoleccion/backup.env && chmod 600 /opt/recoleccion/backup.env
# llenar valores; AGE_RECIPIENT es la llave pública de: age-keygen -o respaldo.key
sudo cp systemd/backup-db.service systemd/backup-db.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now backup-db.timer
sudo systemctl start backup-db.service && journalctl -u backup-db.service -n 20
```

La llave privada de `age` (`respaldo.key`) se guarda **solo** en el gestor de contraseñas del
equipo junto con `.env.production`; bórrala de la VM después de generarla.

## 8. Rollback

Las migraciones son *expand/contract*, así que la imagen anterior funciona con el esquema nuevo.

- **Desde GitHub**: Actions → Deploy → *Run workflow* con el SHA anterior en `sha`. Se salta CI y
  build, despliega esa imagen a staging, corre el smoke test y pide aprobación para producción.
- **De emergencia en la VM**:
  ```bash
  cd /opt/recoleccion && cp .env.previous .env
  docker compose -f docker-compose.prod.yml up -d
  ```
  Luego corre el workflow con ese mismo SHA para que GitHub y la VM coincidan.

## 9. Restauración y simulacro trimestral

1. En staging, detener el backend: `docker compose -f docker-compose.prod.yml stop backend`.
2. Copiar la llave privada de `age` a un archivo temporal (`chmod 600`).
3. Restaurar con el usuario `migrator`:
   ```bash
   MYSQL_RESTORE_USER=migrator MYSQL_RESTORE_PASSWORD='…' \
     /opt/recoleccion/scripts/restore-db.sh latest /tmp/respaldo.key recoleccion
   shred -u /tmp/respaldo.key
   ```
4. `docker compose -f docker-compose.prod.yml up -d` y `smoke.sh` contra staging.
5. Anotar el resultado abajo. En producción, antes de restaurar, evalúa primero el PITR del
   proveedor (pierde minutos, no un día).

| Fecha | Entorno | Respaldo | Duración | Resultado | Responsable |
|---|---|---|---|---|---|
| | | | | | |

## 10. Rotación de secretos

| Secreto | Cada cuánto | Cómo |
|---|---|---|
| `JWT_ACCESS_SECRET` | 6 meses o ante sospecha de fuga | Mover el valor actual a `JWT_ACCESS_SECRET_PREVIOUS`, poner uno nuevo en `JWT_ACCESS_SECRET` y `up -d`. Después de 15 min (la vida de un token) vaciar `JWT_ACCESS_SECRET_PREVIOUS` y `up -d` otra vez |
| Contraseñas de BD | 1 año o si alguien sale del equipo | Cambiar en el proveedor y en `.env.production` / `backup.env`; `up -d` |
| SMTP (Brevo), R2, `EXPO_ACCESS_TOKEN` | 1 año o si alguien sale del equipo | Crear la credencial nueva, actualizar, `up -d` y revocar la anterior |
| Llave SSH de despliegue | 1 año | Agregar la nueva a `authorized_keys`, actualizar `SSH_KEY`, quitar la anterior |
| Llave de cada GPS | Ante robo o cambio de equipo | Desde el panel (`rotateKey`) |
| `GPS_KEY_PEPPER` | **Nunca** | Cambiarlo invalida todas las llaves de los dispositivos |

Después de cualquier cambio en `.env.production`:
`docker compose -f docker-compose.prod.yml up -d` (recrea solo lo que cambió) y `smoke.sh`.

## 11. Alertas mínimas

- API caída: el monitor externo sobre `/healthz`.
- Respaldo fallido: falta el *heartbeat* diario o llega el correo de `backup-db.sh`.
- Disco de la VM o de la BD arriba de 80 %: alertas del proveedor.
- Más del 20 % de camiones asignados en "Sin señal" en horario de servicio: revisar el panel de
  Monitoreo y `docker compose logs backend`.

## 12. Verificación después de cada despliegue (versión final)

1. `GET /healthz` → `{"status":"ok","db":"ok"}`.
2. `GET /api/v1/config/public` → `mapProvider` es `google` si hay llave (o `maplibre`).
3. Panel: entra, el **Inicio** muestra las tarjetas de indicadores y el mapa.
4. `/privacidad` muestra el aviso con los datos reales del responsable (sin «pendiente de
   configurar»).
5. GPS: `curl "https://<backend>/api/v1/gps/osmand/<LLAVE>?id=<ID>&lat=20.1767&lon=-98.0525"` →
   `OK` y el camión se mueve en el panel ([docs/conectar-gps.md](../docs/conectar-gps.md) §4).

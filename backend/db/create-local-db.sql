-- Local development setup for MySQL 8.4 (no Docker).
-- Run once as root:  mysql -u root -p < backend/db/create-local-db.sql
-- Replace __APP_USER_PASSWORD__ with the same value as DB_PASSWORD in backend/.env
-- (never commit the real password).

CREATE DATABASE IF NOT EXISTS `recoleccion`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE DATABASE IF NOT EXISTS `recoleccion_test`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'app_user'@'localhost' IDENTIFIED BY '__APP_USER_PASSWORD__';

GRANT ALL PRIVILEGES ON `recoleccion`.* TO 'app_user'@'localhost';
GRANT ALL PRIVILEGES ON `recoleccion_test`.* TO 'app_user'@'localhost';
FLUSH PRIVILEGES;

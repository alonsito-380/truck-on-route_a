CREATE TABLE colonia_visits (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_date DATE NOT NULL,
  truck_id BIGINT UNSIGNED NOT NULL,
  route_id BIGINT UNSIGNED NOT NULL,
  colonia_id BIGINT UNSIGNED NOT NULL,
  entered_at DATETIME(3) NOT NULL,
  left_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_colonia_visits_day (service_date, route_id, colonia_id),
  KEY ix_colonia_visits_colonia (colonia_id, service_date),
  CONSTRAINT fk_colonia_visits_truck FOREIGN KEY (truck_id) REFERENCES trucks (id),
  CONSTRAINT fk_colonia_visits_route FOREIGN KEY (route_id) REFERENCES routes (id) ON DELETE CASCADE,
  CONSTRAINT fk_colonia_visits_colonia FOREIGN KEY (colonia_id) REFERENCES colonias (id)
);

-- After an account deletion the row keeps only the numeric user_id, with no personal data.
CREATE TABLE notification_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  colonia_id BIGINT UNSIGNED NOT NULL,
  type ENUM('eta_10min', 'entered_colonia') NOT NULL,
  service_date DATE NOT NULL,
  sent_at DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_notification_logs_once (user_id, type, service_date),
  CONSTRAINT fk_notification_logs_colonia FOREIGN KEY (colonia_id) REFERENCES colonias (id)
);

CREATE TABLE faqs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  question VARCHAR(255) NOT NULL,
  answer TEXT NOT NULL,
  position SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_faqs_position (is_published, position)
);

CREATE TABLE contact_info (
  id TINYINT UNSIGNED NOT NULL DEFAULT 1,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(254) NOT NULL,
  office_hours VARCHAR(120) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT ck_contact_info_single_row CHECK (id = 1)
);

CREATE TABLE app_settings (
  setting_key VARCHAR(60) NOT NULL,
  setting_value TEXT NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (setting_key)
);

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40) NULL,
  entity_id BIGINT UNSIGNED NULL,
  details JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_audit_logs_created (created_at),
  KEY ix_audit_logs_user (user_id, created_at)
);

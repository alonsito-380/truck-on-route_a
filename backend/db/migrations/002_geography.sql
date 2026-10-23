-- The utf8mb4_0900_ai_ci collation makes LIKE on name_search accent- and case-insensitive.
CREATE TABLE colonias (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  name_search VARCHAR(120) GENERATED ALWAYS AS (LOWER(name)) STORED,
  zone POLYGON NOT NULL SRID 4326,
  centroid POINT NOT NULL SRID 4326,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_colonias_name (name),
  KEY ix_colonias_name_search (name_search),
  SPATIAL KEY sx_colonias_zone (zone)
);

CREATE TABLE routes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  path LINESTRING NOT NULL SRID 4326,
  path_length_m INT UNSIGNED NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_routes_name (name)
);

CREATE TABLE route_colonias (
  route_id BIGINT UNSIGNED NOT NULL,
  colonia_id BIGINT UNSIGNED NOT NULL,
  position SMALLINT UNSIGNED NOT NULL,
  entry_progress_m INT UNSIGNED NOT NULL,
  exit_progress_m INT UNSIGNED NOT NULL,
  PRIMARY KEY (route_id, colonia_id),
  UNIQUE KEY uq_route_colonias_position (route_id, position),
  KEY ix_route_colonias_colonia (colonia_id),
  CONSTRAINT fk_route_colonias_route FOREIGN KEY (route_id) REFERENCES routes (id) ON DELETE CASCADE,
  CONSTRAINT fk_route_colonias_colonia FOREIGN KEY (colonia_id) REFERENCES colonias (id)
);

CREATE TABLE route_schedules (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  route_id BIGINT UNSIGNED NOT NULL,
  weekday TINYINT UNSIGNED NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_route_schedules_day (route_id, weekday),
  CONSTRAINT ck_route_schedules_weekday CHECK (weekday BETWEEN 1 AND 7),
  CONSTRAINT ck_route_schedules_times CHECK (end_time > start_time),
  CONSTRAINT fk_route_schedules_route FOREIGN KEY (route_id) REFERENCES routes (id) ON DELETE CASCADE
);

CREATE TABLE addresses (
  user_id BIGINT UNSIGNED NOT NULL,
  address_text VARCHAR(255) NOT NULL,
  colonia_id BIGINT UNSIGNED NULL,
  location POINT NOT NULL SRID 4326,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id),
  KEY ix_addresses_colonia (colonia_id),
  CONSTRAINT fk_addresses_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_addresses_colonia FOREIGN KEY (colonia_id) REFERENCES colonias (id) ON DELETE SET NULL
);

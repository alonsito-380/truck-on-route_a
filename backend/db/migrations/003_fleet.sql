CREATE TABLE trucks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  economic_number VARCHAR(20) NOT NULL,
  plates VARCHAR(15) NOT NULL,
  status ENUM('active', 'maintenance', 'out_of_service', 'retired') NOT NULL DEFAULT 'active',
  last_lat DECIMAL(9, 6) NULL,
  last_lng DECIMAL(9, 6) NULL,
  last_recorded_at DATETIME(3) NULL,
  last_received_at DATETIME(3) NULL,
  last_speed_kmh DECIMAL(5, 1) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_trucks_economic_number (economic_number),
  UNIQUE KEY uq_trucks_plates (plates)
);

CREATE TABLE gps_devices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  truck_id BIGINT UNSIGNED NOT NULL,
  device_uid VARCHAR(64) NOT NULL,
  key_hash CHAR(64) NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  key_rotated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_seen_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_gps_devices_truck (truck_id),
  UNIQUE KEY uq_gps_devices_uid (device_uid),
  CONSTRAINT fk_gps_devices_truck FOREIGN KEY (truck_id) REFERENCES trucks (id)
);

CREATE TABLE truck_positions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  truck_id BIGINT UNSIGNED NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  received_at DATETIME(3) NOT NULL,
  lat DECIMAL(9, 6) NOT NULL,
  lng DECIMAL(9, 6) NOT NULL,
  speed_kmh DECIMAL(5, 1) NULL,
  heading SMALLINT UNSIGNED NULL,
  route_id BIGINT UNSIGNED NULL,
  progress_m INT UNSIGNED NULL,
  PRIMARY KEY (id),
  KEY ix_truck_positions_truck_time (truck_id, recorded_at),
  KEY ix_truck_positions_time (recorded_at),
  CONSTRAINT fk_truck_positions_truck FOREIGN KEY (truck_id) REFERENCES trucks (id)
);

-- The generated columns become NULL once an assignment is closed, so the UNIQUE keys allow at
-- most one current assignment per route and per truck.
CREATE TABLE route_assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  route_id BIGINT UNSIGNED NOT NULL,
  truck_id BIGINT UNSIGNED NOT NULL,
  driver_id BIGINT UNSIGNED NOT NULL,
  assigned_at DATETIME(3) NOT NULL,
  assigned_by BIGINT UNSIGNED NULL,
  unassigned_at DATETIME(3) NULL,
  active_route_id BIGINT UNSIGNED GENERATED ALWAYS AS (IF(unassigned_at IS NULL, route_id, NULL)) STORED,
  active_truck_id BIGINT UNSIGNED GENERATED ALWAYS AS (IF(unassigned_at IS NULL, truck_id, NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_route_assignments_active_route (active_route_id),
  UNIQUE KEY uq_route_assignments_active_truck (active_truck_id),
  KEY ix_route_assignments_driver (driver_id, unassigned_at),
  CONSTRAINT fk_route_assignments_route FOREIGN KEY (route_id) REFERENCES routes (id),
  CONSTRAINT fk_route_assignments_truck FOREIGN KEY (truck_id) REFERENCES trucks (id),
  CONSTRAINT fk_route_assignments_driver FOREIGN KEY (driver_id) REFERENCES users (id),
  CONSTRAINT fk_route_assignments_admin FOREIGN KEY (assigned_by) REFERENCES users (id)
);

CREATE TABLE driver_shifts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  driver_id BIGINT UNSIGNED NOT NULL,
  route_schedule_id BIGINT UNSIGNED NOT NULL,
  truck_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_driver_shifts_schedule (route_schedule_id),
  KEY ix_driver_shifts_driver (driver_id),
  CONSTRAINT fk_driver_shifts_driver FOREIGN KEY (driver_id) REFERENCES users (id),
  CONSTRAINT fk_driver_shifts_schedule FOREIGN KEY (route_schedule_id) REFERENCES route_schedules (id) ON DELETE CASCADE,
  CONSTRAINT fk_driver_shifts_truck FOREIGN KEY (truck_id) REFERENCES trucks (id)
);

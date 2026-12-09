-- "Iniciar ruta" / "Terminar ruta" of the driver: at most one run per assignment and day.
CREATE TABLE route_runs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  assignment_id BIGINT UNSIGNED NOT NULL,
  driver_id BIGINT UNSIGNED NOT NULL,
  truck_id BIGINT UNSIGNED NOT NULL,
  route_id BIGINT UNSIGNED NOT NULL,
  service_date DATE NOT NULL,
  started_at DATETIME(3) NOT NULL,
  finished_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_route_runs_day (assignment_id, service_date),
  KEY ix_route_runs_truck (truck_id, service_date),
  CONSTRAINT fk_route_runs_assignment FOREIGN KEY (assignment_id) REFERENCES route_assignments (id),
  CONSTRAINT fk_route_runs_driver FOREIGN KEY (driver_id) REFERENCES users (id),
  CONSTRAINT fk_route_runs_truck FOREIGN KEY (truck_id) REFERENCES trucks (id),
  CONSTRAINT fk_route_runs_route FOREIGN KEY (route_id) REFERENCES routes (id)
);

-- "Reportar un problema" of the driver; the panel shows the open ones until an admin
-- marks them as attended.
CREATE TABLE driver_reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  driver_id BIGINT UNSIGNED NOT NULL,
  truck_id BIGINT UNSIGNED NULL,
  route_id BIGINT UNSIGNED NULL,
  kind ENUM('breakdown', 'road_closed', 'other') NOT NULL,
  comment VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  resolved_at DATETIME(3) NULL,
  resolved_by BIGINT UNSIGNED NULL,
  PRIMARY KEY (id),
  KEY ix_driver_reports_open (resolved_at, created_at),
  KEY ix_driver_reports_truck (truck_id, resolved_at),
  CONSTRAINT fk_driver_reports_driver FOREIGN KEY (driver_id) REFERENCES users (id),
  CONSTRAINT fk_driver_reports_truck FOREIGN KEY (truck_id) REFERENCES trucks (id),
  CONSTRAINT fk_driver_reports_route FOREIGN KEY (route_id) REFERENCES routes (id),
  CONSTRAINT fk_driver_reports_admin FOREIGN KEY (resolved_by) REFERENCES users (id)
);

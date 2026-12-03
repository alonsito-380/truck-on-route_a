-- Answers from OpenStreetMap Nominatim, kept so the same colonia is never searched twice
-- (Nominatim usage policy: at most 1 request per second and cache the results).
CREATE TABLE geocode_cache (
  query_key VARCHAR(255) NOT NULL,
  results JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (query_key)
);

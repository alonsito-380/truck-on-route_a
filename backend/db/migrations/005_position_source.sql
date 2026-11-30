-- Where each position came from: the truck's GPS device or the driver's phone (backup when the
-- device is silent). Existing rows came from devices.
ALTER TABLE truck_positions
  ADD COLUMN source ENUM('device', 'phone') NOT NULL DEFAULT 'device' AFTER heading;

// Fixed thresholds from the spec. Editable operational values live in app_settings.
export const NO_SIGNAL_THRESHOLD_MS = 5 * 60 * 1000;
export const SIGNAL_CHECK_INTERVAL_MS = 30000;
export const ETA_NOTIFY_SECONDS = 600;
export const POSITION_RETENTION_DAYS = 30;
export const DRIVER_REMINDER_EVENING_TIME = '20:00';
export const DRIVER_REMINDER_BEFORE_MINUTES = 60;
export const GPS_MAX_BATCH = 50;
export const BCRYPT_ROUNDS = 12;
export const DEFAULT_AVG_SPEED_KMH = 10;
// New LFPDPPP notice (integral + simplified); users who accepted 2026-10 are asked again.
export const PRIVACY_NOTICE_VERSION = '2026-12';
export const MIN_APP_VERSION = '0.1.0';
export const PASSWORD_RESET_MINUTES = 60;
export const PASSWORD_RESET_MAX_ATTEMPTS = 5;

import { env } from './env.js';

// Private LAN ranges, so the app in Expo Go (or Expo web) can reach the API in development.
const LAN_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

/** Shared by Express (cors) and Socket.IO. Requests without Origin (native apps) are allowed. */
export const corsOptions = {
  credentials: true,
  origin(origin, callback) {
    const allowed =
      !origin ||
      origin === env.ADMIN_WEB_ORIGIN ||
      (env.NODE_ENV !== 'production' && LAN_ORIGIN.test(origin));
    callback(null, allowed);
  },
};

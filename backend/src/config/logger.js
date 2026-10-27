import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'password',
      '*.password',
      '*.currentPassword',
      '*.newPassword',
      'token',
      '*.token',
      'refreshToken',
      '*.refreshToken',
      'deviceKey',
      '*.deviceKey',
      'req.headers["x-device-key"]',
      'req.headers.authorization',
      'req.headers.cookie',
    ],
    censor: '[oculto]',
  },
});

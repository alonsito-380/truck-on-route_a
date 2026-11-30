import { describe, expect, it, vi } from 'vitest';
import { railwayDbEnv } from '../../../src/config/env.js';

describe('railwayDbEnv', () => {
  it('uses the MYSQL* variables that Railway provides', () => {
    expect(
      railwayDbEnv({
        MYSQLHOST: 'mysql.railway.internal',
        MYSQLPORT: '3306',
        MYSQLUSER: 'root',
        MYSQLPASSWORD: 'p',
        MYSQLDATABASE: 'railway',
      }),
    ).toEqual({
      DB_HOST: 'mysql.railway.internal',
      DB_PORT: '3306',
      DB_USER: 'root',
      DB_PASSWORD: 'p',
      DB_NAME: 'railway',
    });
  });

  it('falls back to MYSQL_URL and decodes it', () => {
    expect(railwayDbEnv({ MYSQL_URL: 'mysql://root:p%40ss@db.example:6543/railway' })).toEqual({
      DB_HOST: 'db.example',
      DB_PORT: '6543',
      DB_USER: 'root',
      DB_PASSWORD: 'p@ss',
      DB_NAME: 'railway',
    });
  });

  it('leaves the DB_* variables alone when no Railway variable exists', () => {
    expect(railwayDbEnv({ DB_HOST: '127.0.0.1' })).toEqual({});
  });
});

describe('origin rules', () => {
  it('accepts the panel origin and native apps, rejects other sites on writes', async () => {
    const { isAllowedOrigin, rejectForeignOrigin } = await import('../../../src/config/cors.js');
    expect(isAllowedOrigin(undefined)).toBe(true);
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true);
    expect(isAllowedOrigin('https://evil.example')).toBe(false);

    const next = vi.fn();
    rejectForeignOrigin({ method: 'GET', headers: { origin: 'https://evil.example' } }, {}, next);
    expect(next).toHaveBeenCalledWith();

    next.mockClear();
    rejectForeignOrigin({ method: 'POST', headers: { origin: 'https://evil.example' } }, {}, next);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
});

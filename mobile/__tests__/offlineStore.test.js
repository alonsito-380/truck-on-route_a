import * as offlineStore from '../services/offlineStore';

// In-memory stand-in for the driver_cache table.
jest.mock('expo-sqlite', () => {
  const rows = new Map();
  const db = {
    execAsync: jest.fn(async () => {}),
    runAsync: jest.fn(async (sql, ...params) => {
      if (sql.startsWith('DELETE')) rows.clear();
      else rows.set(params[0], { json: params[1], updated_at: params[2] });
    }),
    getFirstAsync: jest.fn(async (sql, key) => rows.get(key) ?? null),
  };
  return { openDatabaseAsync: jest.fn(async () => db) };
});

describe('offlineStore', () => {
  it('saves, loads and clears the bundle', async () => {
    expect(await offlineStore.load()).toBeNull();
    const bundle = { status: { status: 'active' }, routes: [] };
    await offlineStore.save(bundle);
    const saved = await offlineStore.load();
    expect(saved.bundle).toEqual(bundle);
    expect(Date.parse(saved.updatedAt)).not.toBeNaN();
    await offlineStore.clear();
    expect(await offlineStore.load()).toBeNull();
  });
});

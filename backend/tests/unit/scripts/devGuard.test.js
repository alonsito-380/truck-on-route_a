import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/demoSeedModel.js', () => ({ countRealAccounts: vi.fn() }));

const demoSeedModel = await import('../../../src/models/demoSeedModel.js');
const { assertDevDatabase } = await import('../../../scripts/lib/devGuard.js');

describe('assertDevDatabase', () => {
  beforeEach(() => vi.resetAllMocks());

  it('lets the script run on a database with only demo accounts', async () => {
    demoSeedModel.countRealAccounts.mockResolvedValue(0);
    await expect(assertDevDatabase('npm run simulate')).resolves.toBeUndefined();
    expect(demoSeedModel.countRealAccounts).toHaveBeenCalledWith('demo.local');
  });

  it('refuses when the database has real accounts', async () => {
    demoSeedModel.countRealAccounts.mockResolvedValue(2);
    await expect(assertDevDatabase('npm run db:seed')).rejects.toThrow(
      /solo para desarrollo.*2 cuenta\(s\) reales/s,
    );
  });

  it('skips the account check with --allow-real-data', async () => {
    demoSeedModel.countRealAccounts.mockResolvedValue(2);
    await expect(
      assertDevDatabase('npm run simulate', { allowRealData: true }),
    ).resolves.toBeUndefined();
    expect(demoSeedModel.countRealAccounts).not.toHaveBeenCalled();
  });
});

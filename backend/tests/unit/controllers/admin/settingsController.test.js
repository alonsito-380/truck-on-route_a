import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/config/db.js', () => ({
  withTransaction: vi.fn(async (fn) => fn('conn')),
}));
vi.mock('../../../../src/models/settingsModel.js', () => ({ set: vi.fn() }));
vi.mock('../../../../src/services/audit/auditService.js', () => ({ record: vi.fn() }));
vi.mock('../../../../src/services/settings/appSettings.js', () => ({
  getDefaultSpeedKmh: vi.fn(async () => 10),
  clearSettingsCache: vi.fn(),
}));
vi.mock('../../../../src/services/settings/privacyNotice.js', () => ({
  getPrivacyNotice: vi.fn(async () => ({ version: '2026-10', text: 'Aviso' })),
}));

const settingsModel = await import('../../../../src/models/settingsModel.js');
const { record } = await import('../../../../src/services/audit/auditService.js');
const { clearSettingsCache } = await import('../../../../src/services/settings/appSettings.js');
const controller = await import('../../../../src/controllers/admin/settingsController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
  return res;
}

const admin = { id: 1, role: 'admin' };

describe('settingsController', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the speed and the privacy notice', async () => {
    const res = mockRes();
    await controller.get({}, res);
    expect(res.json).toHaveBeenCalledWith({
      defaultAvgSpeedKmh: 10,
      privacyNoticeVersion: '2026-10',
      privacyNoticeText: 'Aviso',
    });
  });

  it('saves the speed, clears the cache and audits it', async () => {
    const res = mockRes();
    await controller.update({ user: admin, valid: { body: { defaultAvgSpeedKmh: 15 } } }, res);
    expect(settingsModel.set).toHaveBeenCalledWith('default_avg_speed_kmh', 15, 'conn');
    expect(record.mock.calls[0][1]).toEqual({
      userId: 1,
      action: 'settings.update',
      entityType: 'settings',
      details: { fields: ['defaultAvgSpeedKmh'], defaultAvgSpeedKmh: 15 },
    });
    expect(clearSettingsCache).toHaveBeenCalled();
  });

  it('saves a new notice and audits its version but not its text', async () => {
    const res = mockRes();
    const body = { privacyNoticeVersion: '2026-11', privacyNoticeText: 'Texto nuevo del aviso' };
    await controller.update({ user: admin, valid: { body } }, res);
    expect(settingsModel.set).toHaveBeenCalledWith('privacy_notice_version', '2026-11', 'conn');
    expect(settingsModel.set).toHaveBeenCalledWith(
      'privacy_notice_text',
      'Texto nuevo del aviso',
      'conn',
    );
    const { details } = record.mock.calls[0][1];
    expect(details.privacyNoticeVersion).toBe('2026-11');
    expect(JSON.stringify(details)).not.toContain('Texto nuevo');
  });
});

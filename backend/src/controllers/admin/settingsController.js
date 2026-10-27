import { withTransaction } from '../../config/db.js';
import * as settingsModel from '../../models/settingsModel.js';
import { record } from '../../services/audit/auditService.js';
import { clearSettingsCache, getDefaultSpeedKmh } from '../../services/settings/appSettings.js';
import { getPrivacyNotice } from '../../services/settings/privacyNotice.js';

const KEYS = {
  defaultAvgSpeedKmh: 'default_avg_speed_kmh',
  privacyNoticeVersion: 'privacy_notice_version',
  privacyNoticeText: 'privacy_notice_text',
};

async function currentSettings() {
  const [defaultAvgSpeedKmh, notice] = await Promise.all([
    getDefaultSpeedKmh(),
    getPrivacyNotice(),
  ]);
  return {
    defaultAvgSpeedKmh,
    privacyNoticeVersion: notice.version,
    privacyNoticeText: notice.text,
  };
}

export async function get(_req, res) {
  return res.json(await currentSettings());
}

/**
 * Saves the operational settings. A new privacy notice version makes the sign-up ask for the
 * new one; the audit records which settings changed and the new version, never the text.
 */
export async function update(req, res) {
  const changes = req.valid.body;
  await withTransaction(async (conn) => {
    for (const [field, value] of Object.entries(changes)) {
      await settingsModel.set(KEYS[field], value, conn);
    }
    await record(conn, {
      userId: req.user.id,
      action: 'settings.update',
      entityType: 'settings',
      details: {
        fields: Object.keys(changes),
        ...(changes.defaultAvgSpeedKmh !== undefined && {
          defaultAvgSpeedKmh: changes.defaultAvgSpeedKmh,
        }),
        ...(changes.privacyNoticeVersion !== undefined && {
          privacyNoticeVersion: changes.privacyNoticeVersion,
        }),
      },
    });
  });
  clearSettingsCache();
  return res.json(await currentSettings());
}

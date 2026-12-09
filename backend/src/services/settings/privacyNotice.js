import { env } from '../../config/env.js';
import { POSITION_RETENTION_DAYS, PRIVACY_NOTICE_VERSION } from '../../config/constants.js';
import * as settingsModel from '../../models/settingsModel.js';
import { integralNotice, responsibleFrom, simplifiedNotice } from './privacyNoticeText.js';

// Date of the current default notice (PRIVACY_NOTICE_VERSION).
const UPDATED_AT = '9 de diciembre de 2026';

/**
 * Current notice: { version, text (simplified), integral, responsible, updatedAt }. The admin
 * may replace the simplified text and version from Configuración (app_settings); the integral
 * notice always comes from privacyNoticeText.js with the controller from the environment.
 */
export async function getPrivacyNotice() {
  const [storedVersion, storedText] = await Promise.all([
    settingsModel.get('privacy_notice_version'),
    settingsModel.get('privacy_notice_text'),
  ]);
  const version = storedVersion ?? PRIVACY_NOTICE_VERSION;
  const responsible = responsibleFrom(env);
  const options = {
    responsible,
    version,
    retentionDays: POSITION_RETENTION_DAYS,
    updatedAt: UPDATED_AT,
    cityName: env.CITY_NAME,
  };
  return {
    version,
    text: storedText ?? simplifiedNotice(options),
    integral: integralNotice(options),
    responsible,
    updatedAt: UPDATED_AT,
  };
}

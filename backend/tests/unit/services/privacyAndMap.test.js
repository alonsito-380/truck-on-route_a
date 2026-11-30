import { describe, expect, it } from 'vitest';
import { mapProvider } from '../../../src/services/settings/mapView.js';
import {
  integralNotice,
  responsibleFrom,
  simplifiedNotice,
} from '../../../src/services/settings/privacyNoticeText.js';

describe('mapProvider', () => {
  it('uses Google Maps only with a key, MapLibre otherwise', () => {
    expect(mapProvider({ provider: 'google', key: 'abc' })).toEqual({
      mapProvider: 'google',
      googleMapsApiKey: 'abc',
      googleMapsMapId: 'DEMO_MAP_ID',
    });
    expect(mapProvider({ provider: 'google', key: undefined }).mapProvider).toBe('maplibre');
    expect(mapProvider({ provider: 'maplibre', key: 'abc' })).toEqual({
      mapProvider: 'maplibre',
      googleMapsApiKey: null,
      googleMapsMapId: null,
    });
  });
});

describe('privacy notice', () => {
  it('marks the controller as pending until the variables are set', () => {
    const pending = responsibleFrom({});
    expect(pending.configured).toBe(false);
    expect(pending.name).toMatch(/pendiente/);
    const set = responsibleFrom({
      PRIVACY_RESPONSIBLE_NAME: 'Responsable',
      PRIVACY_RESPONSIBLE_ADDRESS: 'Calle 1, Huauchinango',
      PRIVACY_CONTACT_EMAIL: 'privacidad@example.mx',
    });
    expect(set.configured).toBe(true);
  });

  it('covers the sections the law requires', () => {
    const options = {
      responsible: responsibleFrom({ PRIVACY_CONTACT_EMAIL: 'privacidad@example.mx' }),
      version: 'v',
      retentionDays: 30,
      updatedAt: 'hoy',
    };
    const integral = integralNotice(options);
    for (const section of [
      'Identidad y domicilio del responsable',
      'Finalidades',
      'ARCO',
      'Revocación del consentimiento',
      'Limitación del uso',
      'Google Maps',
      'Tecnologías de rastreo',
      'Cambios al aviso',
      '30 días',
      'Sujetos Obligados',
    ]) {
      expect(integral).toContain(section);
    }
    expect(simplifiedNotice(options)).toContain('privacidad@example.mx');
  });
});

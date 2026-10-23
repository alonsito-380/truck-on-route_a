import {
  formatAgo,
  formatEta,
  formatLongDate,
  formatNextService,
  formatPassed,
  formatTime,
} from '../services/etaFormat';

describe('etaFormat', () => {
  it('says "Aproximadamente 1 minuto" for up to a minute', () => {
    expect(formatEta(1)).toBe('Aproximadamente 1 minuto');
    expect(formatEta(60)).toBe('Aproximadamente 1 minuto');
  });

  it('says "Aproximadamente X minutos", rounding up', () => {
    expect(formatEta(61)).toBe('Aproximadamente 2 minutos');
    expect(formatEta(540)).toBe('Aproximadamente 9 minutos');
  });

  it('uses Mexico City time for "ya pasó a las HH:MM"', () => {
    // 14:05 UTC = 08:05 in Mexico City (UTC−6).
    expect(formatPassed('2026-10-23T14:05:00Z')).toBe(
      'El camión ya pasó por tu colonia hoy a las 08:05',
    );
    expect(formatTime('2026-10-23T03:30:00Z')).toBe('21:30');
  });

  it('omits the time when it is unknown', () => {
    expect(formatPassed(null)).toBe('El camión ya pasó por tu colonia hoy');
  });

  it('says how long ago the last signal arrived', () => {
    const now = new Date('2026-10-23T15:00:00Z');
    expect(formatAgo('2026-10-23T14:59:30Z', now)).toBe('hace menos de 1 min');
    expect(formatAgo('2026-10-23T14:54:00Z', now)).toBe('hace 6 min');
    expect(formatAgo('2026-10-23T13:30:00Z', now)).toBe('hace 1 hora');
  });

  it('describes the next collection day', () => {
    expect(formatLongDate('2026-10-24')).toBe('sábado 24 de octubre');
    expect(formatNextService({ date: '2026-10-24', approxTime: '07:15' })).toBe(
      'Hoy no pasa el camión. El próximo paso es el sábado 24 de octubre, aproximadamente a las 07:15.',
    );
  });
});

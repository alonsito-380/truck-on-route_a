import { fireEvent, render, screen } from '@testing-library/react-native';
import { MonthCalendar, longDate, nextCollection } from '../components/MonthCalendar';
import { EtaCard } from '../components/EtaCard';
import { BRANDING_DEFAULTS, brandingFrom } from '../services/branding';
import { buildCollectionReminders, formatAmPm } from '../services/collectionReminders';

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View }, FadeInDown: { duration: () => undefined } };
});

describe('branding from /config/public', () => {
  it('uses the defaults when the server does not send them', () => {
    expect(brandingFrom(undefined)).toEqual(BRANDING_DEFAULTS);
    expect(brandingFrom({ mapView: {} })).toEqual(BRANDING_DEFAULTS);
  });

  it('takes the city, slogan and photo from the configuration', () => {
    expect(
      brandingFrom({
        cityName: 'Zacatlán',
        appTagline: 'Limpia y verde',
        cityBackgroundUrl: 'https://cdn.ejemplo.mx/plaza.jpg',
      }),
    ).toEqual({
      cityName: 'Zacatlán',
      appTagline: 'Limpia y verde',
      cityBackgroundUrl: 'https://cdn.ejemplo.mx/plaza.jpg',
    });
  });

  it('keeps an empty slogan empty (hidden) and ignores a URL that is not http', () => {
    const branding = brandingFrom({ appTagline: '', cityBackgroundUrl: 'javascript:alert(1)' });
    expect(branding.appTagline).toBe('');
    expect(branding.cityBackgroundUrl).toBeNull();
  });
});

describe('collection reminders', () => {
  it('writes times as a.m./p.m.', () => {
    expect(formatAmPm('08:00')).toBe('8:00 a.m.');
    expect(formatAmPm('13:30:00')).toBe('1:30 p.m.');
    expect(formatAmPm('00:15')).toBe('12:15 a.m.');
    expect(formatAmPm(undefined)).toBe('');
  });

  it('reminds at 20:00 the evening before each collection day', () => {
    // Monday 5 October 2026, noon; collection on Wednesdays (ISO 3).
    const now = new Date(2026, 9, 5, 12, 0);
    const reminders = buildCollectionReminders(
      [{ weekday: 3, approxTime: '08:00' }, { weekday: 4 }],
      'Centro',
      now,
    );
    expect(reminders).toHaveLength(2);
    expect(reminders[0].date).toEqual(new Date(2026, 9, 6, 20, 0));
    expect(reminders[0].body).toBe(
      'Mañana pasa por Centro aprox. a las 8:00 a.m. Saca tu basura a tiempo.',
    );
    expect(
      buildCollectionReminders([{ weekday: 3, approxTime: '08:00' }], 'Centro', now, false),
    ).toEqual([]);
  });
});

describe('MonthCalendar', () => {
  const props = {
    month: new Date(2026, 9, 1),
    collectionDays: new Set([3]),
    today: new Date(2026, 9, 5),
    selected: new Date(2026, 9, 5),
    onChangeMonth: jest.fn(),
  };

  it('says which days have collection and lets the user pick a day', async () => {
    const onSelect = jest.fn();
    await render(<MonthCalendar {...props} onSelect={onSelect} />);
    expect(screen.getByText('Octubre 2026')).toBeOnTheScreen();
    const wednesday = screen.getByLabelText('Miércoles, 7 de octubre, día de recolección');
    expect(screen.getByLabelText('Hoy, Lunes, 5 de octubre, sin recolección')).toBeSelected();
    await fireEvent.press(wednesday);
    expect(onSelect).toHaveBeenCalledWith(new Date(2026, 9, 7));
    await fireEvent.press(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(props.onChangeMonth).toHaveBeenCalledWith(1);
  });

  it('finds the next collection day', () => {
    const next = nextCollection(new Date(2026, 9, 8), new Set([3]));
    expect(longDate(next)).toBe('Miércoles, 14 de octubre');
    expect(nextCollection(new Date(2026, 9, 8), new Set())).toBeNull();
  });
});

describe('EtaCard of the map', () => {
  it('shows "Llegará en aprox." with the minutes and the details on tap', async () => {
    await render(
      <EtaCard
        coloniaName="Centro"
        live={{
          state: 'tracking',
          truck: { displayStatus: 'on_route', economicNumber: 'R-01' },
          eta: { colonia: { status: 'approaching', etaSeconds: 14 * 60 + 5 } },
        }}
      />,
    );
    expect(screen.getByText('Llegará en aprox.')).toBeOnTheScreen();
    expect(screen.getByText('15 min')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Aproximadamente 15 minutos' }));
    expect(screen.getByText('Aproximadamente 15 minutos para llegar a Centro')).toBeOnTheScreen();
    expect(screen.getByText(/Camión R-01/)).toBeOnTheScreen();
  });
});

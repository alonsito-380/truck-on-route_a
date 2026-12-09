import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ErrorBoundary, ErrorScreen } from '../components/ErrorScreen';
import { EtaCard } from '../components/EtaCard';
import { MonthCalendar } from '../components/MonthCalendar';
import {
  formatAgo,
  formatDateTime,
  formatEta,
  formatLongDate,
  formatNextService,
  formatPassed,
  formatTime,
  weekdayName,
} from '../services/etaFormat';
import { shortTime } from '../services/reminders';

// Reanimated's native part is not in Jest; the entering animation is not what is tested here.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View }, FadeInDown: { duration: () => undefined } };
});

describe('Error Boundary screen', () => {
  it('shows "Algo salió mal" with a Reintentar button that retries', async () => {
    const retry = jest.fn();
    await render(<ErrorBoundary error={new Error('boom')} retry={retry} />);
    expect(screen.getByText('Algo salió mal')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('does not fail without a retry function', async () => {
    await render(<ErrorScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByText('Algo salió mal')).toBeOnTheScreen();
  });

  it('is exported by the root layout and every section layout', () => {
    // Read as text: the root layout imports global.css, which Jest cannot load.
    const { readFileSync } = require('node:fs');
    const path = require('node:path');
    const layouts = [
      '_layout.jsx',
      '(auth)/_layout.jsx',
      '(citizen)/_layout.jsx',
      '(citizen)/(tabs)/_layout.jsx',
      '(driver)/_layout.jsx',
      'admin.jsx',
    ];
    for (const file of layouts) {
      const source = readFileSync(path.join(__dirname, '..', 'app', file), 'utf8');
      expect(source).toMatch(/export \{ ErrorBoundary \} from '[./]+\/components\/ErrorScreen';/);
    }
  });
});

describe('text helpers with missing data', () => {
  it('never throw and never print undefined or NaN', () => {
    const texts = [
      formatTime(undefined),
      formatTime('no es fecha'),
      formatEta(undefined),
      formatPassed(null),
      formatAgo(undefined),
      formatLongDate(undefined),
      formatNextService({}),
      formatDateTime(null),
      weekdayName(undefined),
      shortTime(null),
    ];
    for (const text of texts) {
      expect(typeof text).toBe('string');
      expect(text).not.toMatch(/undefined|NaN|Invalid/);
    }
    expect(formatEta(undefined)).toBe('Aproximadamente 1 minuto');
    expect(shortTime(undefined)).toBe('--:--');
  });
});

describe('screens with empty data', () => {
  it('MonthCalendar works without collection days', async () => {
    await render(
      <>
        <MonthCalendar
          month={new Date(2026, 9, 1)}
          collectionDays={new Set()}
          today={new Date(2026, 9, 10)}
          selected={new Date(2026, 9, 10)}
          onSelect={() => {}}
          onChangeMonth={() => {}}
        />
        <Text>fin</Text>
      </>,
    );
    expect(screen.getByText('Octubre 2026')).toBeOnTheScreen();
    expect(screen.getByText('fin')).toBeOnTheScreen();
  });

  it('EtaCard shows a tracking colonia even without truck or ETA data', async () => {
    await render(<EtaCard live={{ state: 'tracking' }} coloniaName="Centro" />);
    expect(screen.getByText('Centro')).toBeOnTheScreen();
    expect(screen.queryByText(/undefined/)).toBeNull();
  });

  it('EtaCard handles a scheduled day without time and a day without next service', async () => {
    await render(
      <EtaCard
        live={{ state: 'tracking', truck: {}, eta: { colonia: { status: 'scheduled' } } }}
        coloniaName="Centro"
      />,
    );
    expect(screen.getByText('Hoy pasa el camión')).toBeOnTheScreen();
    await render(<EtaCard live={{ state: 'no_service_today' }} coloniaName="Centro" />);
    expect(
      screen.getByText('Por ahora no hay recolección programada para esta colonia.'),
    ).toBeOnTheScreen();
  });
});

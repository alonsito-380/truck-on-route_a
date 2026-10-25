import { render, screen } from '@testing-library/react-native';
import { WeekCalendar } from '../components/WeekCalendar';

const days = [1, 2, 3, 4, 5, 6, 7].map((weekday) =>
  weekday % 2 === 1
    ? { weekday, approxTime: '07:15', routeName: 'Ruta 3' }
    : { weekday, approxTime: null, routeName: null },
);

describe('WeekCalendar', () => {
  it('lists Monday to Sunday with the time or "Sin recolección"', async () => {
    await render(<WeekCalendar days={days} today={2} />);
    expect(screen.getByText('Lunes')).toBeOnTheScreen();
    expect(screen.getByText('Domingo')).toBeOnTheScreen();
    expect(screen.getAllByText('≈ 7:15')).toHaveLength(4);
    expect(screen.getAllByText('Sin recolección')).toHaveLength(3);
  });

  it('marks today with the "Hoy" label, not only with color', async () => {
    await render(<WeekCalendar days={days} today={2} />);
    expect(screen.getByText('Hoy')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hoy, Martes: Sin recolección')).toBeOnTheScreen();
    expect(screen.getByLabelText('Lunes: Aproximadamente a las 7:15, Ruta 3')).toBeOnTheScreen();
  });
});

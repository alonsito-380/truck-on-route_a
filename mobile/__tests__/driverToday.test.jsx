import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { RouteRunCard } from '../components/driver/RouteRunCard';
import { ReportProblemModal } from '../components/driver/ReportProblemModal';
import { api } from '../services/api';

jest.mock('../services/api', () => ({ api: { post: jest.fn(async () => ({})) } }));

beforeEach(() => api.post.mockClear());

// Generous waits: on a busy machine (other suites in parallel) 1 s was sometimes not enough.
const slow = { timeout: 5000 };
jest.setTimeout(20000);

describe('RouteRunCard', () => {
  it('starts the route of today and reloads the data', async () => {
    const onChanged = jest.fn();
    await render(<RouteRunCard run={null} serviceToday offline={false} onChanged={onChanged} />);
    expect(screen.getByText('Aún no inicias la ruta de hoy')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar ruta' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/driver/me/route/start'), slow);
    // onChanged runs after the request resolves: wait for it instead of assuming the timing.
    await waitFor(() => expect(onChanged).toHaveBeenCalled(), slow);
  });

  it('offers "Terminar ruta" once started and nothing after finishing', async () => {
    const { rerender } = await render(
      <RouteRunCard run={{ startedAt: '2026-12-09T12:05:00Z' }} serviceToday offline={false} />,
    );
    expect(screen.getByRole('button', { name: 'Terminar ruta' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Iniciar ruta' })).toBeNull();
    await rerender(
      <RouteRunCard
        run={{ startedAt: '2026-12-09T12:05:00Z', finishedAt: '2026-12-09T15:00:00Z' }}
        serviceToday
        offline={false}
      />,
    );
    expect(screen.getByText(/Ruta terminada a las/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Terminar ruta' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Reportar un problema' })).toBeOnTheScreen();
  });
});

describe('ReportProblemModal', () => {
  it('asks for a comment for "Otro" and sends the report to the panel', async () => {
    const onSent = jest.fn();
    await render(<ReportProblemModal visible onClose={() => {}} onSent={onSent} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar reporte' }));
    expect(screen.getByText('Elige qué pasó')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Otro' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar reporte' }));
    expect(screen.getByText('Cuéntanos qué pasó')).toBeOnTheScreen();
    expect(api.post).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('radio', { name: 'Calle cerrada' }));
    await fireEvent.changeText(screen.getByLabelText('Comentario'), ' Obras en Hidalgo ');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar reporte' }));
    expect(api.post).toHaveBeenCalledWith('/driver/me/reports', {
      kind: 'road_closed',
      comment: 'Obras en Hidalgo',
    });
    await waitFor(() => expect(onSent).toHaveBeenCalled(), slow);
  });
});

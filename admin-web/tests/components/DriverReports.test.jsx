import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const handlers = {};
vi.mock('../../src/services/socket', () => ({
  getSocket: () => ({
    on: (event, fn) => {
      handlers[event] = fn;
    },
    off: () => {},
  }),
}));
const api = { get: vi.fn(), post: vi.fn(async () => ({})) };
vi.mock('../../src/services/api', () => ({ api }));

const { DriverReports } = await import('../../src/components/reports/DriverReports');

afterEach(cleanup);

const report = {
  id: 7,
  kind: 'breakdown',
  comment: 'Llanta ponchada',
  createdAt: new Date().toISOString(),
  driver: { id: 2, fullName: 'Juan Pérez' },
  truck: { id: 1, economicNumber: 'R-01' },
  route: { id: 3, name: 'Ruta 3' },
};

function renderReports() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DriverReports />
    </QueryClientProvider>,
  );
}

describe('DriverReports', () => {
  it('shows the open reports of the drivers and marks one as attended', async () => {
    api.get.mockResolvedValue({ items: [report] });
    renderReports();
    expect(await screen.findByText('Un chofer reportó un problema')).toBeTruthy();
    expect(screen.getByText('Camión descompuesto · Camión R-01')).toBeTruthy();
    expect(screen.getByText('“Llanta ponchada”')).toBeTruthy();
    expect(typeof handlers['report:new']).toBe('function');
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como atendido' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/admin/reports/7/resolve'));
  });

  it('shows nothing when there are no open reports', async () => {
    api.get.mockResolvedValue({ items: [] });
    const { container } = renderReports();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/admin/reports'));
    expect(container.textContent).toBe('');
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const api = {
  get: vi.fn(async (path) => {
    if (path.startsWith('/admin/drivers?')) return { items: [{ id: 2, fullName: 'Juan Pérez' }] };
    if (path.startsWith('/admin/routes')) {
      return {
        items: [
          {
            id: 3,
            name: 'Ruta 3',
            schedules: [{ id: 30, weekday: 7, startTime: '07:00' }],
            assignment: null,
          },
        ],
      };
    }
    if (path.startsWith('/admin/trucks')) return { items: [{ id: 1, economicNumber: 'R-01' }] };
    if (path.endsWith('/shifts')) return { shifts: [] };
    return {};
  }),
  put: vi.fn(),
};
vi.mock('../../src/services/api', () => ({ api }));

const { default: SchedulesPage } = await import('../../src/pages/SchedulesPage');

afterEach(cleanup);

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SchedulesPage />
    </QueryClientProvider>,
  );
}

describe('SchedulesPage', () => {
  it('fits the seven days in a fixed table with equal columns (no horizontal scroll)', async () => {
    renderPage();
    const table = await screen.findByRole('table');
    expect(table.className.split(' ')).toEqual(expect.arrayContaining(['w-full', 'table-fixed']));
    expect(table.parentElement.className).not.toMatch(/overflow-x-auto/);
    const header = within(table)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(header).toHaveLength(8);
    expect(header.at(-1)).toMatch(/Dom/);
    // Guardar sits under the driver's name in the first column.
    const row = within(table).getByRole('rowheader');
    expect(within(row).getByText('Juan Pérez')).toBeTruthy();
    expect(within(row).getByRole('button', { name: /Guardar/ })).toBeTruthy();
  });

  it('shows a card per driver with the days in a list for phones', async () => {
    renderPage();
    const cards = await screen.findByRole('list', { name: 'Horario semanal por chofer' });
    expect(cards.className).toMatch(/lg:hidden/);
    expect(within(cards).getByText('Juan Pérez')).toBeTruthy();
    expect(within(cards).getAllByLabelText(/Ruta de Juan Pérez el/)).toHaveLength(7);
  });
});

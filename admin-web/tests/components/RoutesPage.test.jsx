import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

let routeItems = [];
const api = {
  get: vi.fn(async (path) => (path.startsWith('/admin/routes') ? { items: routeItems } : [])),
};
vi.mock('../../src/services/api', () => ({ api }));
// The form holds the map; here only which route it opened matters.
vi.mock('../../src/components/routes/RouteForm', () => ({
  RouteForm: ({ route }) => <p>Formulario de {route ? route.name : 'nueva ruta'}</p>,
}));
vi.mock('../../src/components/routes/AssignmentPanel', () => ({ AssignmentPanel: () => null }));

const { default: RoutesPage } = await import('../../src/pages/RoutesPage');
const { sketchPoints } = await import('../../src/components/routes/routePath');

afterEach(cleanup);

const route = (id, name, extra = {}) => ({
  id,
  name,
  colonias: [{ id: 1 }],
  schedules: [{ weekday: 1 }],
  path: {
    type: 'LineString',
    coordinates: [
      [-98.06, 20.17],
      [-98.05, 20.18],
      [-98.04, 20.175],
    ],
  },
  assignment: null,
  ...extra,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RoutesPage />
    </QueryClientProvider>,
  );
}

describe('RoutesPage', () => {
  it('opens the first route on entry and shows a sketch and the assigned truck and driver', async () => {
    routeItems = [
      route(3, 'Ruta 3', {
        assignment: {
          id: 9,
          truck: { economicNumber: 'R-01' },
          driver: { fullName: 'Juan Pérez' },
        },
      }),
      route(4, 'Ruta 4', { path: null }),
    ];
    renderPage();
    expect(await screen.findByText('Formulario de Ruta 3')).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Rutas' });
    const [first, second] = within(list).getAllByRole('button');
    expect(first.getAttribute('aria-current')).toBe('true');
    expect(within(first).getByRole('img', { name: 'Recorrido de Ruta 3' })).toBeTruthy();
    expect(within(first).getByText('Camión R-01')).toBeTruthy();
    expect(within(first).getByText('Juan Pérez')).toBeTruthy();
    expect(within(second).getByText('Sin recorrido')).toBeTruthy();
  });

  it('without routes shows the soft green empty state', async () => {
    routeItems = [];
    renderPage();
    const title = await screen.findByText('Aún no hay rutas');
    expect(title.parentElement.className).toMatch(/bg-primary-container/);
    expect(screen.getAllByRole('button', { name: 'Nueva ruta' }).length).toBeGreaterThan(0);
  });

  it('fits a path into the sketch box keeping it inside the margins', () => {
    const points = sketchPoints(route(1, 'x').path);
    expect(points).toHaveLength(3);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(120);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(44);
    }
    expect(sketchPoints(null)).toBeNull();
  });
});

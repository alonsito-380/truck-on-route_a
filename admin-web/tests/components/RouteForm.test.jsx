import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/components/map/RouteEditor', () => ({
  RouteEditor: ({ value, showTools }) => (
    <div data-testid="path">
      {value ? `puntos:${value.coordinates.length}` : 'sin recorrido'}
      {showTools ? ' herramientas' : ''}
    </div>
  ),
}));
vi.mock('../../src/services/api', () => ({ api: { post: vi.fn() } }));

const { api } = await import('../../src/services/api');
const { RouteForm } = await import('../../src/components/routes/RouteForm');

const colonias = [
  { id: 1, name: 'Centro', zone: null },
  { id: 2, name: '5 de Octubre', zone: null },
];
const path = {
  type: 'LineString',
  coordinates: [
    [-98.06, 20.17],
    [-98.055, 20.175],
    [-98.05, 20.18],
  ],
};

function renderForm(onSubmit = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RouteForm colonias={colonias} onSubmit={onSubmit} />
    </QueryClientProvider>,
  );
  return onSubmit;
}

function add(name) {
  const select = screen.getByLabelText('Agregar colonia');
  const option = [...select.options].find((o) => o.textContent === name);
  fireEvent.change(select, { target: { value: option.value } });
  fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));
}

describe('RouteForm (automatic route)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.post.mockResolvedValue({ path, pathLengthM: 1500, source: 'osrm', warnings: [] });
  });
  afterEach(cleanup);

  it('generates the path along the streets when colonias are added, in their order', async () => {
    const onSubmit = renderForm();
    fireEvent.change(screen.getByLabelText('Nombre de la ruta'), { target: { value: 'Ruta 1' } });
    add('Centro');
    add('5 de Octubre');
    await waitFor(() =>
      expect(api.post).toHaveBeenLastCalledWith('/admin/routes/generatePath', {
        coloniaIds: [1, 2],
      }),
    );
    await screen.findByText('puntos:3');
    expect(screen.getByRole('button', { name: /Volver a generar/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Guardar ruta/ }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        path,
        colonias: [
          { coloniaId: 1, position: 1 },
          { coloniaId: 2, position: 2 },
        ],
      }),
    );
  });

  it('reordering generates the path again in the new order', async () => {
    renderForm();
    add('Centro');
    add('5 de Octubre');
    await screen.findByText('puntos:3');
    fireEvent.click(screen.getByRole('button', { name: 'Bajar Centro' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenLastCalledWith('/admin/routes/generatePath', {
        coloniaIds: [2, 1],
      }),
    );
  });

  it('warns when OSRM did not answer and the centers were joined in straight lines', async () => {
    api.post.mockResolvedValue({
      path,
      source: 'straight',
      warnings: [{ code: 'ROUTER_UNAVAILABLE' }],
    });
    renderForm();
    add('Centro');
    await screen.findByText(/OSRM\) no respondió/);
    expect(screen.getByText('puntos:3')).toBeTruthy();
  });

  it('drawing the path by hand stays as an advanced option', () => {
    renderForm();
    expect(screen.getByTestId('path').textContent).toBe('sin recorrido');
    fireEvent.click(screen.getByRole('button', { name: /Avanzado: dibujar recorrido/ }));
    expect(screen.getByTestId('path').textContent).toMatch('herramientas');
  });
});

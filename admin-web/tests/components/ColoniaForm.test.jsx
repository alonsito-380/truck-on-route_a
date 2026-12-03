import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real map needs WebGL; this stand-in shows the zone it receives and lets a test click.
const editor = vi.hoisted(() => ({ props: null }));
vi.mock('../../src/components/map/ZoneEditor', () => ({
  ZoneEditor: (props) => {
    editor.props = props;
    return (
      <div data-testid="zone">
        {props.value ? `zona:${props.value.coordinates[0].length}` : 'sin zona'}
        {props.showTools ? ' herramientas' : ''}
      </div>
    );
  },
}));
vi.mock('../../src/services/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

const { api } = await import('../../src/services/api');
const { ColoniaForm } = await import('../../src/components/colonias/ColoniaForm');

const outline = {
  type: 'Polygon',
  coordinates: [
    [
      [-98.055, 20.175],
      [-98.051, 20.175],
      [-98.051, 20.179],
      [-98.055, 20.175],
    ],
  ],
};
const polygonResult = {
  id: 'way/1',
  label: '5 de Octubre, Huauchinango',
  type: 'area',
  kind: 'polygon',
  center: { type: 'Point', coordinates: [-98.053, 20.177] },
  zone: outline,
  radiusM: null,
};
const pointResult = {
  id: 'node/2',
  label: '5 de Octubre (punto)',
  type: 'area',
  kind: 'point',
  center: { type: 'Point', coordinates: [-98.05, 20.18] },
  zone: null,
  radiusM: 300,
};

function renderForm(props = {}) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ColoniaForm otherZones={[]} onSaved={vi.fn()} onDeleted={vi.fn()} {...props} />
    </QueryClientProvider>,
  );
}

async function searchFor(name) {
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: /Buscar en el mapa/ }));
  await waitFor(() => expect(api.get).toHaveBeenCalled());
}

describe('ColoniaForm (colonia by name)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.post.mockResolvedValue({ id: 5 });
  });
  afterEach(cleanup);

  it('searches the name and shows the outline before saving', async () => {
    api.get.mockResolvedValue({ results: [polygonResult] });
    renderForm();
    await searchFor('5 de Octubre');
    expect(api.get).toHaveBeenCalledWith('/admin/colonias/lookup?name=5%20de%20Octubre');
    await screen.findByText('zona:4');
    expect(screen.getByText('Encontramos esta zona')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Guardar colonia/ }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/admin/colonias', {
        name: '5 de Octubre',
        zone: outline,
      }),
    );
  });

  it('with several results lets the admin choose, and a point becomes a circle', async () => {
    api.get.mockResolvedValue({ results: [polygonResult, pointResult] });
    renderForm();
    await searchFor('5 de Octubre');
    await screen.findByText(/Encontramos 2 lugares/);
    expect(screen.getByText('sin zona')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Guardar colonia/ }).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/5 de Octubre \(punto\)/));
    await screen.findByText('zona:33');
    const slider = screen.getByRole('slider');
    expect(slider.value).toBe('300');
    const before = editor.props.value.coordinates[0][0][0];
    fireEvent.change(slider, { target: { value: '600' } });
    expect(screen.getByText('600 m')).toBeTruthy();
    expect(editor.props.value.coordinates[0][0][0]).toBeGreaterThan(before);
  });

  it('does not use a street with the same name until the admin picks it', async () => {
    api.get.mockResolvedValue({
      results: [{ ...pointResult, type: 'street', label: 'Calle 5 de Octubre' }],
    });
    renderForm();
    await searchFor('5 de Octubre');
    await screen.findByText('Es una calle: círculo en ese punto');
    expect(screen.getByText('sin zona')).toBeTruthy();
  });

  it('with no results asks for a click on the map as the center', async () => {
    api.get.mockResolvedValue({ results: [] });
    renderForm();
    await searchFor('Colonia Nueva');
    await screen.findByText(/No encontramos esa colonia en OpenStreetMap/);
    editor.props.onMapClick([-98.05, 20.18]);
    await screen.findByText('zona:33');
    expect(screen.getByRole('slider')).toBeTruthy();
  });

  it('drawing by hand stays as an advanced option', async () => {
    renderForm();
    expect(screen.getByTestId('zone').textContent).not.toMatch('herramientas');
    fireEvent.click(screen.getByRole('button', { name: /Avanzado: dibujar zona/ }));
    expect(screen.getByTestId('zone').textContent).toMatch('herramientas');
  });
});

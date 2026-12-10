import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageHeader } from '../../src/components/ui/PageHeader';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { initials, properName } from '../../src/utils/format';

let colonias = [];
vi.mock('../../src/services/api', () => ({ api: { get: vi.fn(async () => colonias) } }));
vi.mock('../../src/components/colonias/ColoniaForm', () => ({
  ColoniaForm: ({ colonia }) => <p>Mapa de {colonia ? colonia.name : 'nueva colonia'}</p>,
}));
const { default: ColoniasPage } = await import('../../src/pages/ColoniasPage');

afterEach(cleanup);

describe('names', () => {
  it.each([
    ['SERGIO MANUEL GARCIA', 'Sergio Manuel Garcia'],
    ['maría de la luz pérez', 'María de la Luz Pérez'],
    ['  ana   lópez ', 'Ana López'],
  ])('%s → %s', (input, expected) => {
    expect(properName(input)).toBe(expected);
  });

  it('takes two initials, skipping connectors', () => {
    expect(initials('María de la Luz')).toBe('ML');
    expect(initials('')).toBe('');
  });
});

describe('PageHeader', () => {
  it('shows the title, the description and the indicators', () => {
    render(
      <PageHeader
        id="x-title"
        title="Camiones"
        description="Flota"
        stats={[
          { label: 'Camiones', value: 5 },
          { label: 'En ruta', value: 2 },
        ]}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Camiones' }).id).toBe('x-title');
    const stats = screen.getByRole('list', { name: 'Resumen de Camiones' });
    expect(within(stats).getByText('2')).toBeTruthy();
    expect(within(stats).getByText('En ruta')).toBeTruthy();
  });
});

describe('EmptyState', () => {
  it('uses a soft green background by default', () => {
    render(<EmptyState title="Nada aún" />);
    expect(screen.getByText('Nada aún').parentElement.className).toMatch(/bg-primary-container/);
  });
});

describe('ColoniasPage', () => {
  function renderPage() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <ColoniasPage />
      </QueryClientProvider>,
    );
  }

  it('opens the first colonia with its map and counts the ones with a route', async () => {
    colonias = [
      { id: 1, name: 'Centro', routeCount: 2 },
      { id: 2, name: 'La Loma', routeCount: 0 },
    ];
    renderPage();
    expect(await screen.findByText('Mapa de Centro')).toBeTruthy();
    const stats = screen.getByRole('list', { name: 'Resumen de Colonias' });
    expect(within(stats).getByText('Con ruta').previousSibling.textContent).toBe('1');
  });
});

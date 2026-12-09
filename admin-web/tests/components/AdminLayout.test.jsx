import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/hooks/useSession', () => ({
  useSession: () => ({ user: { fullName: 'Ana' }, signOut: vi.fn() }),
}));
vi.mock('../../src/hooks/usePublicConfig', () => ({
  usePublicConfig: () => ({ data: { cityName: 'Zacatlán' } }),
}));
vi.mock('../../src/assets/logo-mark.svg', () => ({ default: 'logo.svg' }));

const { AdminLayout } = await import('../../src/components/layout/AdminLayout');

afterEach(cleanup);

describe('AdminLayout', () => {
  // jsdom does not compute layout; the class is what keeps the weekly schedule table
  // (≈1300 px) from widening the whole page at 1366 px.
  it('lets the content column shrink so wide tables scroll inside their box', () => {
    render(
      <MemoryRouter>
        <AdminLayout />
      </MemoryRouter>,
    );
    const column = screen.getByRole('main').parentElement;
    expect(column.className.split(' ')).toEqual(expect.arrayContaining(['flex-1', 'min-w-0']));
  });

  it('shows the city name from the configuration, not a fixed one', () => {
    render(
      <MemoryRouter>
        <AdminLayout />
      </MemoryRouter>,
    );
    expect(screen.getAllByText('Zacatlán').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Huauchinango/)).toBeNull();
  });
});

import { render, screen } from '@testing-library/react-native';
import MapScreen from '../app/(citizen)/(tabs)/index';
import { useCurrentColonia } from '../hooks/useCurrentColonia';
import { useSessionStore } from '../hooks/useSessionStore';

// The map and the network live outside Jest; these mocks keep only the screen's own logic.
jest.mock('@react-native-community/netinfo', () => ({ useNetInfo: () => ({ isConnected: true }) }));
jest.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: undefined }) }));
jest.mock('../components/TruckMap', () => ({ TruckMap: () => null }));
jest.mock('../components/EtaCard', () => ({
  EtaCard: ({ coloniaName }) => {
    const { Text } = require('react-native');
    return <Text>{coloniaName}</Text>;
  },
}));
jest.mock('../components/ColoniaSearch', () => ({ ColoniaSearch: () => null }));
jest.mock('../hooks/useColoniaLive', () => ({
  useColoniaLive: () => ({ live: null, zone: null, isLoading: false, error: null }),
}));
jest.mock('../hooks/useTimers', () => ({ useNow: () => new Date() }));
jest.mock('../hooks/useCurrentColonia', () => ({ useCurrentColonia: jest.fn() }));
jest.mock('../hooks/useSessionStore', () => ({ useSessionStore: jest.fn() }));

const location = (overrides) => ({
  colonia: null,
  permission: 'denied',
  locating: false,
  needsChoice: true,
  ...overrides,
});

function signedInAs(user) {
  useSessionStore.mockImplementation((selector) => selector({ user }));
}

describe('MapScreen', () => {
  it('asks to pick a colonia when the citizen has no home and no colonia', async () => {
    signedInAs({ fullName: 'Ciudadana Demo', role: 'citizen' });
    useCurrentColonia.mockReturnValue(location());
    await render(<MapScreen />);
    expect(screen.getByText('Elige una colonia')).toBeOnTheScreen();
    expect(screen.getByText(/Busca tu colonia arriba para ver el camión/)).toBeOnTheScreen();
  });

  it('shows a searched colonia without a home address', async () => {
    signedInAs({ fullName: 'Ciudadana Demo', role: 'citizen', address: null });
    useCurrentColonia.mockReturnValue(
      location({ colonia: { id: 3, name: 'La Loma', source: 'search' }, needsChoice: false }),
    );
    await render(<MapScreen />);
    expect(screen.getByText('La Loma')).toBeOnTheScreen();
  });
});

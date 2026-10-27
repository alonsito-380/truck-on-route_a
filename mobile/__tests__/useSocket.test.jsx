import { act, renderHook } from '@testing-library/react-native';
import { SocketProvider, useSocket } from '../hooks/useSocket';
import { createSocket } from '../services/socket';

const mockHandlers = {};
const mockSocket = {
  on: jest.fn((event, fn) => {
    mockHandlers[event] = fn;
  }),
  off: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
};
jest.mock('../services/socket', () => ({ createSocket: jest.fn(() => mockSocket) }));
let mockSession = { status: 'signedIn', user: { id: 1 } };
jest.mock('../hooks/useSessionStore', () => ({
  useSessionStore: (selector) => selector(mockSession),
}));

const wrapper = ({ children }) => <SocketProvider>{children}</SocketProvider>;

describe('SocketProvider', () => {
  beforeEach(() => jest.clearAllMocks());

  it('connects while signed in and reports the connection state', async () => {
    mockSession = { status: 'signedIn', user: { id: 1 } };
    const { result, unmount } = await renderHook(useSocket, { wrapper });
    expect(createSocket).toHaveBeenCalledTimes(1);
    expect(mockSocket.connect).toHaveBeenCalled();
    expect(result.current).toEqual({ socket: mockSocket, connected: false });

    await act(async () => mockHandlers.connect());
    expect(result.current.connected).toBe(true);
    await act(async () => mockHandlers.disconnect());
    expect(result.current.connected).toBe(false);

    await unmount();
    expect(mockSocket.disconnect).toHaveBeenCalled();
  });

  it('does not open a socket when signed out', async () => {
    mockSession = { status: 'signedOut', user: null };
    const { result } = await renderHook(useSocket, { wrapper });
    expect(createSocket).not.toHaveBeenCalled();
    expect(result.current).toEqual({ socket: null, connected: false });
  });
});

import { renderHook, waitFor } from '@testing-library/react-native';
import { REVOKED_MESSAGE, useSessionRevoked } from '../hooks/useSessionRevoked';
import { useSessionStore } from '../hooks/useSessionStore';
import { getSessionId } from '../services/authStorage';

jest.mock('../services/authStorage', () => ({ getSessionId: jest.fn(async () => 'LOCAL') }));
const mockExpire = jest.fn(async () => {});
jest.mock('../hooks/useSessionStore', () => ({
  useSessionStore: { getState: () => ({ expire: mockExpire }) },
}));
const mockHandlers = {};
const mockSocket = {
  on: jest.fn((event, handler) => {
    mockHandlers[event] = handler;
  }),
  off: jest.fn(),
};
jest.mock('../hooks/useSocket', () => ({ useSocket: () => ({ socket: mockSocket }) }));

describe('useSessionRevoked', () => {
  beforeEach(() => jest.clearAllMocks());

  it('signs out with a message when this session is closed elsewhere', async () => {
    await renderHook(useSessionRevoked);
    await mockHandlers['session:revoked']({ sessionId: 'LOCAL' });
    await waitFor(() => expect(mockExpire).toHaveBeenCalledWith(REVOKED_MESSAGE));
    expect(REVOKED_MESSAGE).toBe('Tu sesión se cerró desde otro dispositivo');
    expect(useSessionStore.getState().expire).toBe(mockExpire);
  });

  it('ignores other sessions of the same user', async () => {
    await renderHook(useSessionRevoked);
    await mockHandlers['session:revoked']({ sessionId: 'OTHER' });
    expect(getSessionId).toHaveBeenCalled();
    expect(mockExpire).not.toHaveBeenCalled();
  });
});

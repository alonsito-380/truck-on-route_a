import { io } from 'socket.io-client';
import { api, refreshTokens } from '../services/api';
import { getPublicConfig } from '../services/config';
import { createSocket } from '../services/socket';

const mockHandlers = {};
const mockSocket = {
  on: jest.fn((event, fn) => {
    mockHandlers[event] = fn;
  }),
  connect: jest.fn(),
};
jest.mock('socket.io-client', () => ({ io: jest.fn(() => mockSocket) }));
jest.mock('../services/api', () => ({
  API_URL: 'http://api.test',
  api: { get: jest.fn() },
  refreshTokens: jest.fn(),
}));
jest.mock('../services/authStorage', () => ({ getAccessToken: jest.fn(async () => 'TOKEN') }));

describe('createSocket', () => {
  beforeEach(() => jest.clearAllMocks());

  it('authenticates the handshake with the access token', async () => {
    createSocket();
    const [url, options] = io.mock.calls[0];
    expect(url).toBe('http://api.test');
    expect(options).toMatchObject({ path: '/socket.io', autoConnect: false });
    const auth = await new Promise((resolve) => options.auth(resolve));
    expect(auth).toEqual({ token: 'TOKEN' });
  });

  it('refreshes the tokens and reconnects when the token expired', async () => {
    createSocket();
    refreshTokens.mockResolvedValue(true);
    await mockHandlers.connect_error(new Error('UNAUTHENTICATED'));
    expect(mockSocket.connect).toHaveBeenCalled();
  });

  it('does nothing for other errors or when the refresh fails', async () => {
    createSocket();
    await mockHandlers.connect_error(new Error('websocket error'));
    expect(refreshTokens).not.toHaveBeenCalled();

    refreshTokens.mockRejectedValue(new Error('offline'));
    await mockHandlers.connect_error(new Error('UNAUTHENTICATED'));
    expect(mockSocket.connect).not.toHaveBeenCalled();
  });
});

describe('getPublicConfig', () => {
  it('fetches once and retries after a failure', async () => {
    api.get.mockRejectedValueOnce(new Error('offline'));
    await expect(getPublicConfig()).rejects.toThrow('offline');

    api.get.mockResolvedValue({ privacyNoticeVersion: '1.0' });
    expect(await getPublicConfig()).toEqual({ privacyNoticeVersion: '1.0' });
    await getPublicConfig();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.get).toHaveBeenCalledWith('/config/public', { auth: false });
  });
});

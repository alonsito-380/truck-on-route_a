import { beforeEach, describe, expect, it, vi } from 'vitest';

const handlers = {};
const fakeSocket = {
  connected: false,
  active: false,
  on: vi.fn((event, fn) => {
    handlers[event] = fn;
  }),
  connect: vi.fn(),
  disconnect: vi.fn(),
};

vi.mock('socket.io-client', () => ({ io: vi.fn(() => fakeSocket) }));
vi.mock('../../src/services/api', () => ({ refreshSession: vi.fn() }));

const { io } = await import('socket.io-client');
const { refreshSession } = await import('../../src/services/api');
const { closeSocket, createSocket, getSocket } = await import('../../src/services/socket');

describe('socket', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    closeSocket();
    vi.clearAllMocks();
  });

  it('connects to the same origin with the session cookie', () => {
    createSocket();
    expect(io).toHaveBeenCalledWith('/', {
      path: '/socket.io',
      withCredentials: true,
      autoConnect: false,
    });
  });

  it('refreshes the session and reconnects when the handshake is unauthenticated', async () => {
    createSocket();
    refreshSession.mockResolvedValue(true);
    await handlers.connect_error(new Error('UNAUTHENTICATED'));
    expect(refreshSession).toHaveBeenCalled();
    expect(fakeSocket.connect).toHaveBeenCalled();
  });

  it('ignores other connection errors and failed refreshes', async () => {
    createSocket();
    await handlers.connect_error(new Error('xhr poll error'));
    expect(refreshSession).not.toHaveBeenCalled();

    refreshSession.mockRejectedValue(new Error('offline'));
    await handlers.connect_error(new Error('UNAUTHENTICATED'));
    refreshSession.mockResolvedValue(false);
    await handlers.connect_error(new Error('UNAUTHENTICATED'));
    expect(fakeSocket.connect).not.toHaveBeenCalled();
  });

  it('shares one socket until it is closed', () => {
    const first = getSocket();
    expect(getSocket()).toBe(first);
    expect(io).toHaveBeenCalledTimes(1);
    expect(fakeSocket.connect).toHaveBeenCalled();

    closeSocket();
    expect(fakeSocket.disconnect).toHaveBeenCalled();
    getSocket();
    expect(io).toHaveBeenCalledTimes(2);
  });
});

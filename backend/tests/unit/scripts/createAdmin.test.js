import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/config/db.js', () => ({ closePool: vi.fn() }));
vi.mock('../../../src/models/userModel.js', () => ({ findByEmail: vi.fn(), insert: vi.fn() }));

const userModel = await import('../../../src/models/userModel.js');
const { createAdmin } = await import('../../../scripts/create-admin.js');

const valid = { email: 'ana@example.mx', name: ' Ana López ', password: 'segura123' };

describe('createAdmin', () => {
  beforeEach(() => vi.resetAllMocks());

  it('inserts an active admin with a hashed password', async () => {
    userModel.findByEmail.mockResolvedValue(null);
    userModel.insert.mockResolvedValue(5);

    expect(await createAdmin(valid)).toBe(5);
    const user = userModel.insert.mock.calls[0][0];
    expect(user).toMatchObject({ role: 'admin', fullName: 'Ana López', email: valid.email });
    expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('rejects an email that already has an account', async () => {
    userModel.findByEmail.mockResolvedValue({ id: 1 });
    await expect(createAdmin(valid)).rejects.toThrow('Ya existe');
    expect(userModel.insert).not.toHaveBeenCalled();
  });

  it('rejects a weak password and a missing name', async () => {
    await expect(createAdmin({ ...valid, password: 'corta' })).rejects.toThrow('contraseña');
    await expect(createAdmin({ ...valid, name: '' })).rejects.toThrow('nombre');
  });
});

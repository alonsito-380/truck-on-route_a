import { describe, expect, it, vi } from 'vitest';
import { s3Driver } from '../../../src/services/photoStorage/s3Driver.js';

function fakeClient(send) {
  return { send: vi.fn(send) };
}

describe('s3Driver', () => {
  it('saves a webp under photos/<userId>/ and returns the key', async () => {
    const client = fakeClient(async () => ({}));
    const driver = s3Driver({ bucket: 'fotos', client });
    const key = await driver.save(7, Buffer.from('img'));

    expect(key).toMatch(/^photos\/7\/[0-9a-f-]{36}\.webp$/);
    const command = client.send.mock.calls[0][0];
    expect(command.input).toMatchObject({ Bucket: 'fotos', Key: key, ContentType: 'image/webp' });
  });

  it('reads an object back as a Buffer', async () => {
    const client = fakeClient(async () => ({
      Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) },
    }));
    const driver = s3Driver({ bucket: 'fotos', client });
    const buffer = await driver.read('photos/7/123e4567-e89b-12d3-a456-426614174000.webp');
    expect([...buffer]).toEqual([1, 2, 3]);
  });

  it('returns null when the object does not exist', async () => {
    const client = fakeClient(async () => {
      throw Object.assign(new Error('missing'), { name: 'NoSuchKey' });
    });
    const driver = s3Driver({ bucket: 'fotos', client });
    expect(await driver.read('photos/7/123e4567-e89b-12d3-a456-426614174000.webp')).toBeNull();
  });

  it('refuses keys outside photos/', async () => {
    const client = fakeClient(async () => ({}));
    const driver = s3Driver({ bucket: 'fotos', client });
    await expect(driver.remove('../secrets.txt')).rejects.toThrow('invalid photo path');
    expect(client.send).not.toHaveBeenCalled();
  });

  it('ignores remove without a key', async () => {
    const client = fakeClient(async () => ({}));
    await s3Driver({ bucket: 'fotos', client }).remove(null);
    expect(client.send).not.toHaveBeenCalled();
  });
});

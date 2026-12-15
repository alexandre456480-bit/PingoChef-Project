import { supabaseAdmin } from '../config/supabase';
import { readMenuImage } from '../services/public-menu-images';

jest.mock('../config/supabase', () => ({
  supabaseAdmin: { rpc: jest.fn(), storage: { from: jest.fn() } }
}));

const rpc = supabaseAdmin.rpc as jest.Mock;
const storage = supabaseAdmin.storage.from as jest.Mock;

test('authorizes every image read, including cached variants, and isolates tenant bytes', async () => {
  const previous = process.env;
  process.env = { ...previous, PUBLIC_MENU_STORAGE_ENABLED: 'true', PURGE_STORAGE_BUCKET: 'private-fixtures' };
  try {
    const asset = 'a'.repeat(64);
    rpc.mockResolvedValue({ data: 'tenant-one' });
    const download = jest.fn().mockResolvedValueOnce({ data: new Blob(['one']) })
      .mockResolvedValueOnce({ data: new Blob(['two']) });
    storage.mockReturnValue({ download });

    expect((await readMenuImage('menu-one', asset, 640))?.toString()).toBe('one');
    expect((await readMenuImage('menu-one', asset, 640))?.toString()).toBe('one');
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(download).toHaveBeenCalledTimes(1);
    expect(download).toHaveBeenCalledWith(`tenant-one/menu-images-v1/${asset}/640.webp`);

    rpc.mockResolvedValueOnce({ data: null });
    expect(await readMenuImage('menu-one', asset, 640)).toBeNull();
    rpc.mockResolvedValueOnce({ error: new Error('database unavailable') });
    await expect(readMenuImage('menu-one', asset, 640)).rejects.toThrow('PUBLIC_MENU_IMAGE_GATE_UNAVAILABLE');
    expect(download).toHaveBeenCalledTimes(1);

    rpc.mockResolvedValueOnce({ data: 'tenant-two' });
    expect((await readMenuImage('menu-two', asset, 640))?.toString()).toBe('two');
    expect(download).toHaveBeenCalledWith(`tenant-two/menu-images-v1/${asset}/640.webp`);
  } finally {
    process.env = previous;
  }
});

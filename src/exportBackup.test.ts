import { afterEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { exportBackup } from './exportBackup';
import { LichessAuth } from './lichessAuth';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn(() => true) } }));
vi.mock('@capacitor/filesystem', () => ({ Filesystem: { writeFile: vi.fn() }, Directory: { Cache: 'CACHE' }, Encoding: { UTF8: 'utf8' } }));
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }));
afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

describe('Android-Sicherung und Buchverbindung', () => {
  it('teilt eine native Sicherung als Datei mit dem unveränderten JSON-Inhalt', async () => {
    vi.mocked(Filesystem.writeFile).mockResolvedValue({ uri: 'file:///cache/backup.json' });
    await exportBackup({ openings: [{ name: 'Wiener Partie' }] });
    expect(Filesystem.writeFile).toHaveBeenCalledWith(expect.objectContaining({ directory: 'CACHE', data: JSON.stringify({ openings: [{ name: 'Wiener Partie' }] }, null, 2) }));
    expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ files: ['file:///cache/backup.json'] }));
  });
  it('meldet Schreibfehler statt eine nicht existierende Sicherung zu teilen', async () => {
    vi.mocked(Filesystem.writeFile).mockRejectedValue(Error('Disk full'));
    await expect(exportBackup({})).rejects.toThrow('Disk full');
    expect(Share.share).not.toHaveBeenCalled();
  });
  it('verlässt die Android-App nicht für einen noch nicht unterstützten OAuth-Rückweg', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    const request = vi.fn(), auth = new LichessAuth(request);
    expect(await auth.authorize('https://localhost', { path: [], cursor: 0, filters: { color: 'w', timeClass: 'all', rated: 'all', from: '', to: '' } })).toBeNull();
    expect(auth.getSnapshot().error).toContain('Android-Testversion');
    expect(request).not.toHaveBeenCalled();
  });
});

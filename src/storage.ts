import { openDB } from 'idb';
import { emptyLibrary, validateLibrary, type Library } from './tree';
const db = () => openDB('chess-trainer', 1, { upgrade(db) { db.createObjectStore('library'); } });
export async function loadLibrary(): Promise<Library> {
  const value = await (await db()).get('library', 'current');
  if (value === undefined) return emptyLibrary();
  const checked = validateLibrary(value);
  if (value.version === 1) {
    const connection = await db();
    const tx = connection.transaction('library', 'readwrite');
    if (await tx.store.get('before-tree-migration') === undefined) await tx.store.put(value, 'before-tree-migration');
    await tx.store.put(checked, 'current');
    await tx.done;
  }
  return checked;
}
export async function saveLibrary(value: Library) {
  const checked = validateLibrary(value);
  await (await db()).put('library', checked, 'current');
}

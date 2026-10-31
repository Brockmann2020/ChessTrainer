import { openDB } from 'idb';
import { username, type Archive } from './explorer';
const db=()=>openDB('chess-trainer-games',1,{upgrade(db){db.createObjectStore('archives');}});
export async function loadArchives(account:string):Promise<Archive[]>{
  const user=username(account);
  const entries=await(await db()).getAll('archives',IDBKeyRange.bound(`${user}:`,`${user}:\uffff`));
  if(entries.some(entry=>entry?.username!==user||!/^\d{4}-\d{2}$/.test(entry.month)||!Array.isArray(entry.games)||!Number.isFinite(entry.fetchedAt)))throw Error('Der lokale Partienspeicher ist beschädigt.');
  return entries;
}
export async function saveArchive(archive:Archive){
  await(await db()).put('archives',archive,`${username(archive.username)}:${archive.month}`);
}

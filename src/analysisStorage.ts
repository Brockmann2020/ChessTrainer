import {openDB} from 'idb';
import {positionKey} from './explorer';
import {position} from './tree';
let database:ReturnType<typeof openDB>|undefined;
const db=()=>database??=(openDB('chess-trainer-analysis',1,{upgrade(db){db.createObjectStore('cache');db.createObjectStore('learning');}}).catch(error=>{database=undefined;throw error;}));
export type Learning={attempts:number;errors:number;hints:number;last:number;engineLoss?:number};
export const learningKey=(color:string,path:string[])=>color+':'+positionKey(position(path).fen());
export async function recordLearning(color:string,path:string[],result:'correct'|'error'|'hint'){
  const connection=await db(),tx=connection.transaction('learning','readwrite'),key=learningKey(color,path);
  const value:Learning=await tx.store.get(key)??{attempts:0,errors:0,hints:0,last:0};
  if(result!=='hint')value.attempts++;if(result==='error')value.errors++;if(result==='hint')value.hints++;value.last=Date.now();
  await tx.store.put(value,key);await tx.done;
}
export async function recordFinding(key:string,loss:number){const connection=await db(),tx=connection.transaction('learning','readwrite');const value:Learning=await tx.store.get(key)??{attempts:0,errors:0,hints:0,last:0};value.engineLoss=Math.max(0,loss);await tx.store.put(value,key);await tx.done;}
export async function loadLearning():Promise<Record<string,Learning>>{const connection=await db(),tx=connection.transaction('learning');const [keys,values]=await Promise.all([tx.store.getAllKeys(),tx.store.getAll()]);return Object.fromEntries(keys.map((key,i)=>[String(key),values[i]]));}
export async function readAnalysisCache<T>(key:string):Promise<T|undefined>{const item=await(await db()).get('cache',key);return item&&Date.now()-item.time<7*86400000?item.value:undefined;}
export async function writeAnalysisCache(key:string,value:unknown){const connection=await db(),tx=connection.transaction('cache','readwrite');await tx.store.put({time:Date.now(),value},key);const keys=await tx.store.getAllKeys();if(keys.length>500){const items=await tx.store.getAll();const oldest=keys.map((k,i)=>({key:k,time:items[i].time})).sort((a,b)=>a.time-b.time);for(const item of oldest.slice(0,keys.length-500))await tx.store.delete(item.key);}await tx.done;}

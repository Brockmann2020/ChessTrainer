import { username } from './explorer';
const base='https://api.chess.com/pub/player/';
export type FetchJson=(url:string,signal:AbortSignal)=>Promise<unknown>;
async function pause(ms:number,signal:AbortSignal){
  return new Promise<void>((resolve,reject)=>{
    signal.throwIfAborted();const cancel=()=>{clearTimeout(timer);reject(new DOMException('Abgebrochen','AbortError'));};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve();},ms);signal.addEventListener('abort',cancel,{once:true});
  });
}
export const fetchJson:FetchJson=async(url,signal)=>{
  for(let attempt=0;attempt<3;attempt++){
    signal.throwIfAborted();
    const timeout=new AbortController(),forward=()=>timeout.abort();signal.addEventListener('abort',forward,{once:true});
    const timer=setTimeout(()=>timeout.abort(),30000);
    try{
      const response=await fetch(url,{signal:timeout.signal,credentials:'omit',mode:'cors'});
      if(response.status===429&&attempt<2){const seconds=Math.max(1,Math.min(30,Number(response.headers.get('Retry-After'))||2**(attempt+1)));await pause(seconds*1000,signal);continue;}
      if(!response.ok)throw Error(response.status===404?'Das Profil oder Monatsarchiv wurde nicht gefunden.':response.status===429?'Chess.com begrenzt gerade die Abrufe. Bitte später erneut versuchen.':response.status===403?'Chess.com verweigert den Abruf gerade. Bitte später erneut versuchen.':`Chess.com konnte nicht geladen werden (${response.status}).`);
      return await response.json();
    }catch(error){if(signal.aborted)throw new DOMException('Abgebrochen','AbortError');if(timeout.signal.aborted)throw Error('Chess.com antwortet zu langsam. Bitte erneut versuchen.');if(error instanceof TypeError)throw Error('Chess.com ist nicht erreichbar. Prüfe die Internetverbindung; möglicherweise blockiert der Browser den Abruf.');throw error;}
    finally{clearTimeout(timer);signal.removeEventListener('abort',forward);}
  }
  throw Error('Chess.com ist momentan nicht erreichbar.');
};
export async function availableMonths(account:string,signal:AbortSignal,fetcher:FetchJson=fetchJson){
  const user=username(account),value=await fetcher(`${base}${user}/games/archives`,signal) as {archives?:unknown};
  if(!Array.isArray(value?.archives))throw Error('Chess.com hat keine gültige Archivliste geliefert.');
  const pattern=new RegExp(`^https://api\\.chess\\.com/pub/player/${user}/games/(\\d{4})/(0[1-9]|1[0-2])$`,'i');
  const months=value.archives.map(item=>typeof item==='string'?item.match(pattern):null);
  if(months.some(month=>!month))throw Error('Chess.com hat eine ungültige Archivadresse geliefert.');
  return [...new Set(months.map(month=>`${month![1]}-${month![2]}`))].sort();
}
export async function monthlyGames(account:string,month:string,signal:AbortSignal,fetcher:FetchJson=fetchJson){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Ungültiger Archivmonat.');
  const value=await fetcher(`${base}${username(account)}/games/${month.replace('-','/')}`,signal) as {games?:unknown};
  if(!Array.isArray(value?.games))throw Error('Chess.com hat kein gültiges Monatsarchiv geliefert.');
  return value.games;
}

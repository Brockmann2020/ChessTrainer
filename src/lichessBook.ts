import { Chess, type Color } from 'chess.js';
import { positionKey, type ExplorerMove, type GameFilters, type Results } from './explorer';
import { lichessAuth } from './lichessAuth';

export type BookResults={white:number;draws:number;black:number};
export type BookNode=BookResults&{moves:(BookResults&{move:string;san:string})[]};
export type BookView=Results&{count:number;moves:ExplorerMove[]};
const speeds:Record<string,string>={all:'ultraBullet,bullet,blitz,rapid,classical,correspondence',bullet:'bullet',blitz:'blitz',rapid:'rapid',daily:'correspondence'};
export function bookUrl(fen:string,filters:Pick<GameFilters,'timeClass'|'from'|'to'>){
  if(!speeds[filters.timeClass])throw Error('Für diese Bedenkzeit bietet das Lichess-Buch keinen passenden Filter.');
  const params=new URLSearchParams({variant:'standard',fen:`${positionKey(fen)} 0 1`,speeds:speeds[filters.timeClass],ratings:'0,1000,1200,1400,1600,1800,2000,2200,2500',moves:'255',topGames:'0',recentGames:'0'});
  if(filters.from)params.set('since',filters.from);if(filters.to)params.set('until',filters.to);
  return `https://explorer.lichess.org/lichess?${params}`;
}
export function parseBook(value:unknown,fen:string):BookNode{
  function results(raw:unknown):BookResults{
    const v=raw as Record<string,unknown>;
    if(!v||!['white','draws','black'].every(key=>Number.isSafeInteger(v[key])&&(v[key] as number)>=0))throw Error('Lichess hat ungültige Ergebnisdaten geliefert.');
    const result={white:v.white as number,draws:v.draws as number,black:v.black as number};
    if(!Number.isSafeInteger(result.white+result.draws+result.black))throw Error('Lichess hat ungültige Partiezahlen geliefert.');
    return result;
  }
  const total=results(value),raw=(value as {moves?:unknown}).moves;
  if(!Array.isArray(raw))throw Error('Lichess hat keine gültigen Fortsetzungen geliefert.');
  const legal=new Map(new Chess(fen).moves({verbose:true}).map(move=>[move.lan,move.san])),seen=new Set<string>();
  const moves=raw.map(item=>{
    if(!item||typeof item.uci!=='string'||!legal.has(item.uci)||seen.has(item.uci))throw Error('Lichess hat eine ungültige Fortsetzung geliefert.');
    seen.add(item.uci);return {...results(item),move:item.uci,san:legal.get(item.uci)!};
  });
  return {...total,moves};
}
export function bookPerspective(node:BookNode,color:Color):BookView{
  const orient=(results:BookResults)=>({win:color==='w'?results.white:results.black,draw:results.draws,loss:color==='w'?results.black:results.white,count:results.white+results.draws+results.black});
  return {...orient(node),moves:node.moves.map(move=>({...orient(move),move:move.move,san:move.san})).sort((a,b)=>b.count-a.count||a.san.localeCompare(b.san))};
}
export class LichessBookClient{
  private cache=new Map<string,{value:BookNode;time:number}>();
  private queue:Promise<unknown>=Promise.resolve();
  private blockedUntil=0;
  constructor(private request:typeof fetch=(input,init)=>fetch(input,init),private token:()=>string|null=()=>lichessAuth.token()){}
  read(url:string,fen:string,signal:AbortSignal):Promise<BookNode>{
    const task=this.queue.then(async()=>{
      signal.throwIfAborted();
      const destination=new URL(url);
      if(destination.origin!=='https://explorer.lichess.org'||destination.pathname!=='/lichess')throw Error('Ungültige Lichess-Buchadresse.');
      const token=this.token();if(!token)throw Error('Bitte zuerst mit Lichess verbinden.');
      const cached=this.cache.get(url);if(cached&&Date.now()-cached.time<12*60*60*1000)return cached.value;
      if(Date.now()<this.blockedUntil)throw Error('Lichess begrenzt gerade die Abrufe. Bitte eine Minute warten und erneut versuchen.');
      const timeout=new AbortController(),forward=()=>timeout.abort();signal.addEventListener('abort',forward,{once:true});
      const timer=setTimeout(()=>timeout.abort(),20000);
      try{
        const response=await this.request(url,{signal:timeout.signal,credentials:'omit',mode:'cors',redirect:'error',headers:{Authorization:`Bearer ${token}`}});
        if(response.status===401||response.status===403){lichessAuth.disconnect('Lichess hat die Verbindung nicht akzeptiert. Bitte erneut verbinden.');throw Error('Bitte erneut mit Lichess verbinden.');}
        if(response.status===429){this.blockedUntil=Date.now()+Math.max(60000,(Number(response.headers.get('Retry-After'))||0)*1000);throw Error('Lichess begrenzt gerade die Abrufe. Bitte eine Minute warten und erneut versuchen.');}
        if(!response.ok)throw Error(`Das Lichess-Buch ist gerade nicht verfügbar (${response.status}).`);
        const value=parseBook(await response.json(),fen);signal.throwIfAborted();
        this.cache.set(url,{value,time:Date.now()});if(this.cache.size>200)this.cache.delete(this.cache.keys().next().value!);
        return value;
      }catch(error){
        if(signal.aborted)throw new DOMException('Abgebrochen','AbortError');
        if(timeout.signal.aborted)throw Error('Lichess antwortet zu langsam. Bitte erneut versuchen.');
        if(error instanceof TypeError)throw Error('Das Lichess-Buch ist nicht erreichbar. Prüfe die Internetverbindung.');
        throw error;
      }finally{clearTimeout(timer);signal.removeEventListener('abort',forward);}
    });
    this.queue=task.catch(()=>{});return task;
  }
}
// One queue and cooldown across view changes; no parallel book requests or retry storms.
export const lichessBook=new LichessBookClient();

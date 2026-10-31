import { availableMonths, monthlyGames, type FetchJson } from './chesscom';
import { username, type Archive, type Game } from './explorer';
export type ImportProgress={month:string;done:number;total:number;cached:number};
export async function importGames(account:string,limit:number,refresh:boolean,signal:AbortSignal,io:{
  read:(account:string)=>Promise<Archive[]>;write:(archive:Archive)=>Promise<void>;
  parse:(raw:unknown[],account:string)=>Promise<{games:Game[];skipped:number}>;
  progress:(value:ImportProgress)=>void;fetcher?:FetchJson;
}){
  const user=username(account),months=await availableMonths(user,signal,io.fetcher);
  const chosen=limit?months.slice(-limit):months;
  const cached=new Map((await io.read(user)).map(archive=>[archive.month,archive]));let done=0,reused=0;
  // Serial requests respect Chess.com's PubAPI guidance. Persist each completed month for resumability.
  for(const month of [...chosen].reverse()){
    signal.throwIfAborted();io.progress({month,done,total:chosen.length,cached:reused});
    const existing=cached.get(month);
    if(!refresh&&existing&&Date.now()-existing.fetchedAt<12*60*60*1000)reused++;
    else{
      const raw=await monthlyGames(user,month,signal,io.fetcher),parsed=await io.parse(raw,user);signal.throwIfAborted();
      const archive:Archive={username:user,month,fetchedAt:Date.now(),...parsed};
      await io.write(archive);cached.set(month,archive);
    }
    done++;io.progress({month,done,total:chosen.length,cached:reused});
  }
  return {archives:[...cached.values()],loaded:done,cached:reused};
}

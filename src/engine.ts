import {Chess} from 'chess.js';
import {readAnalysisCache,writeAnalysisCache} from './analysisStorage';
export type EngineLine={cp:number;mate?:number;depth:number;moves:string[]};
export const searchCommand=(milliseconds:number,move?:string)=>`go movetime ${milliseconds}${move?' searchmoves '+move:''}`;
export function parseEngineLine(text:string,fen:string):{rank:number;line:EngineLine}|null{
  const score=text.match(/ score (cp|mate) (-?\d+)/),pv=text.match(/ pv (.+)$/),depth=Number(text.match(/ depth (\d+)/)?.[1]??0);
  if(!score||!pv||/\b(lowerbound|upperbound)\b/.test(text))return null;
  const chess=new Chess(fen),moves=pv[1].trim().split(/\s+/);try{for(const move of moves)chess.move(move);}catch{return null;}
  const mate=score[1]==='mate'?Number(score[2]):undefined;
  return {rank:Number(text.match(/ multipv (\d+)/)?.[1]??1),line:{cp:mate===undefined?Number(score[2]):Math.sign(mate)*100000,mate,depth,moves}};
}
export async function evaluatePosition(fen:string,milliseconds:number,signal:AbortSignal,move?:string):Promise<EngineLine[]>{
  signal.throwIfAborted();const key=`sf18-lite-v1:${milliseconds}:${fen}:${move??'all'}`;
  const cached=await readAnalysisCache<EngineLine[]>(key).catch(()=>undefined);signal.throwIfAborted();if(cached)return cached;
  const value=await new Promise<EngineLine[]>((resolve,reject)=>{
    const worker=new Worker('/engine/stockfish.js'),lines=new Map<number,EngineLine>();let started=false;
    const finish=(error?:Error)=>{clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();if(error)reject(error);else if(lines.size)resolve([...lines].sort((a,b)=>a[0]-b[0]).map(entry=>entry[1]));else reject(Error('Engine lieferte keine verwertbare Variante.'));};
    const abort=()=>finish(new DOMException('Abgebrochen','AbortError'));
    const timer=setTimeout(()=>finish(Error('Engine antwortet nicht. Bitte erneut versuchen.')),45000);
    signal.addEventListener('abort',abort,{once:true});worker.onerror=()=>finish(Error('Engine konnte nicht geladen werden.'));
    worker.onmessage=event=>{
      const text=String(event.data).trim();
      if(text==='uciok'){worker.postMessage('setoption name Hash value 16');worker.postMessage(`setoption name MultiPV value ${move?1:3}`);worker.postMessage('isready');}
      if(text==='readyok'&&!started){started=true;worker.postMessage(`position fen ${fen}`);worker.postMessage(searchCommand(milliseconds,move));}
      const parsed=parseEngineLine(text,fen);if(parsed)lines.set(parsed.rank,parsed.line);
      if(text.startsWith('bestmove '))finish();
    };
    worker.postMessage('uci');
  });
  signal.throwIfAborted();await writeAnalysisCache(key,value).catch(()=>{});return value;
}

import { Chess, DEFAULT_POSITION, type Color } from 'chess.js';
import { addPath, id, nodeAt, position, type Library, type Opening } from './tree';

export type Game = { id:string;url:string;white:string;black:string;whiteRating:number|null;blackRating:number|null;endTime:number;timeClass:string;rated:boolean;color:Color;result:'win'|'draw'|'loss';moves:string[] };
export type Archive = { username:string;month:string;fetchedAt:number;games:Game[];skipped:number };
export type Results = { win:number;draw:number;loss:number };
export type ExplorerMove = Results & { move:string;san:string;count:number };
export type ExplorerNode = Results & { count:number;moves:ExplorerMove[];matches:{id:string;ply:number}[] };
type IndexedNode = Results & { count:number;moves:Map<string,ExplorerMove>;matches:{id:string;ply:number}[] };
export const emptyNode=():ExplorerNode=>({count:0,win:0,draw:0,loss:0,moves:[],matches:[]});
export const positionKey=(fen:string)=>fen.split(' ').slice(0,4).join(' ');
export function username(value:string){
  const normalized=value.trim().toLowerCase();
  if(!/^[a-z0-9_-]{2,50}$/.test(normalized))throw Error('Bitte einen gültigen Chess.com-Benutzernamen eingeben, keine Profiladresse.');
  return normalized;
}
export function gameUrl(value:unknown){
  if(typeof value!=='string')return null;
  try{const url=new URL(value);if(url.protocol!=='https:'||!['www.chess.com','chess.com'].includes(url.hostname))return null;
    const match=url.pathname.match(/^\/(?:game\/(live|daily)|(live|daily)\/game)\/(\d+)\/?$/);
    return match?`https://www.chess.com/game/${match[1]??match[2]}/${match[3]}`:null;
  }catch{return null;}
}
/** Chess.com PGNs are parsed by chess.js; variants and nonstandard starting positions are excluded. */
export function parseGames(raw:unknown[],account:string){
  const games:Game[]=[];let skipped=0;const user=username(account),seen=new Set<string>();
  for(const value of raw){
    try{
      const v=value as Record<string,any>,url=gameUrl(v.url);
      if(!url||v.rules!=='chess'||typeof v.pgn!=='string'||v.pgn.length>500000)throw Error();
      const white=v.white,black=v.black;
      if(typeof white?.username!=='string'||typeof black?.username!=='string')throw Error();
      const color=white.username.toLowerCase()===user?'w':black.username.toLowerCase()===user?'b':null;
      if(!color||!Number.isSafeInteger(v.end_time)||v.end_time<=0||v.end_time>8640000000000)throw Error();
      const chess=new Chess();chess.loadPgn(v.pgn);
      const history=chess.history({verbose:true});
      if(!history.length||history[0].before!==DEFAULT_POSITION)throw Error();
      const result=chess.getHeaders().Result;
      const winner=result==='1-0'?'w':result==='0-1'?'b':null;
      if(!winner&&result!=='1/2-1/2')throw Error();
      if(seen.has(url))continue;seen.add(url);
      games.push({id:url,url,white:white.username,black:black.username,whiteRating:Number.isFinite(white.rating)?white.rating:null,blackRating:Number.isFinite(black.rating)?black.rating:null,endTime:v.end_time,timeClass:typeof v.time_class==='string'?v.time_class:'unknown',rated:v.rated===true,color,result:winner?(winner===color?'win':'loss'):'draw',moves:history.map(move=>move.lan)});
    }catch{skipped++;}
  }
  return {games,skipped};
}
export function uniqueGames(archives:Archive[]){
  const games=new Map<string,Game>();
  for(const archive of [...archives].sort((a,b)=>a.fetchedAt-b.fetchedAt))for(const game of archive.games)games.set(game.id,game);
  return [...games.values()].sort((a,b)=>b.endTime-a.endTime||a.id.localeCompare(b.id));
}
export type GameFilters={color:'all'|Color;timeClass:string;rated:string;from:string;to:string};
export function filterGames(games:Game[],filters:GameFilters){
  return games.filter(game=>{
    const month=new Date(game.endTime*1000).toISOString().slice(0,7);
    return (filters.color==='all'||game.color===filters.color)&&(filters.timeClass==='all'||game.timeClass===filters.timeClass)&&(filters.rated==='all'||game.rated===(filters.rated==='rated'))&&(!filters.from||month>=filters.from)&&(!filters.to||month<=filters.to);
  });
}
/** Count each game once at a position, using its first continuation there (repetitions cannot inflate percentages). */
export function buildIndex(games:Game[]){
  const index=new Map<string,IndexedNode>();
  for(const game of games){
    const chess=new Chess(),visited=new Set<string>();
    for(let ply=0;ply<=game.moves.length;ply++){
      const key=positionKey(chess.fen()),first=!visited.has(key);visited.add(key);
      let node=index.get(key);
      if(!node){node={count:0,win:0,draw:0,loss:0,moves:new Map(),matches:[]};index.set(key,node);}
      if(first){node.count++;node[game.result]++;node.matches.push({id:game.id,ply});}
      if(ply===game.moves.length)break;
      const made=chess.move(game.moves[ply]);
      if(first){let edge=node.moves.get(made.lan);if(!edge){edge={move:made.lan,san:made.san,count:0,win:0,draw:0,loss:0};node.moves.set(made.lan,edge);}edge.count++;edge[game.result]++;}
    }
  }
  return index;
}
export function queryIndex(index:ReturnType<typeof buildIndex>,fen:string):ExplorerNode{
  const node=index.get(positionKey(fen));
  return node?{...node,moves:[...node.moves.values()].sort((a,b)=>b.count-a.count||a.san.localeCompare(b.san))}:emptyNode();
}
export type VariationTarget={openingId:string}|{name:string;color:Color;trainingRoot?:string[]};
export function includeVariation(library:Library,moves:string[],target:VariationTarget,label=''){
  if(!moves.length)throw Error('Spiele zuerst eine Zugfolge am Brett.');
  position(moves);const next=structuredClone(library);
  let opening:Opening|undefined;
  if('openingId' in target)opening=next.openings.find(o=>o.id===target.openingId);
  else{
    const name=target.name.trim();if(!name||name.length>120)throw Error('Bitte einen Eröffnungsnamen mit höchstens 120 Zeichen angeben.');
    if(target.trainingRoot&&(!Array.isArray(target.trainingRoot)||target.trainingRoot.length>=moves.length||!target.trainingRoot.every((move,i)=>move===moves[i])))throw Error('Ungültiger Trainingsbeginn.');
    opening={id:id(),name,color:target.color,children:[],...(target.trainingRoot?{trainingRoot:[...target.trainingRoot]}:{})};next.openings.push(opening);
  }
  if(!opening)throw Error('Die gewählte Eröffnung wurde nicht gefunden.');
  if(opening.color==='b'&&moves.length<2)throw Error('Für eine schwarze Eröffnung muss mindestens ein schwarzer Zug enthalten sein.');
  if(label.length>120)throw Error('Der Variantenname darf höchstens 120 Zeichen haben.');
  addPath(opening,moves,undefined,true);
  const node=nodeAt(opening,moves)!;if(label.trim()&&!node.name)node.name=label.trim();
  return {library:next,openingId:opening.id};
}

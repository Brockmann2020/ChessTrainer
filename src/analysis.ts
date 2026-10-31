import {Chess,type Color} from 'chess.js';
import {positionKey,type Game,type Results} from './explorer';
import {addPath,id,nodeAt,type Library,type Opening} from './tree';
export type Catalog={revision:string;rows:{name:string;eco:string;fen:string;moves:string[]}[]};
export type ImportGroup={key:string;name:string;color:Color;count:number;paths:{moves:string[];count:number;name?:string}[]};
export type Hotspot={key:string;fen:string;color:Color;path:string[];count:number;results:Results;moves:{move:string;count:number;results:Results}[];name:string};
export type Analysis={groups:ImportGroup[];positions:Hotspot[];revision:string;games:number};
export type Batch={group:ImportGroup;name:string;targetId:string};
export function analyzeGames(games:Game[],catalog:Catalog,min:number,depth:number,share:number):Analysis {
  if(!Number.isInteger(min)||min<1||!Number.isInteger(depth)||depth<2||depth>40||!Number.isFinite(share)||share<0||share>1)throw Error('Ungültige Analysegrenzen.');
  const names=new Map(catalog.rows.map(r=>[r.fen,r]));
  const groups=new Map<string,{name:string;color:Color;games:string[][]}>(),positions=new Map<string,Hotspot>(),seenGames=new Set<string>();
  for(const game of games){
    if(seenGames.has(game.id))continue;seenGames.add(game.id);
    const c=new Chess(),visited=new Set<string>();let name='Unbenannte Eröffnung';const path:string[]=[];
    for(const move of game.moves.slice(0,depth)){
      const fen=c.fen(),key=positionKey(fen),named=names.get(key);if(named)name=named.name;
      if(c.turn()===game.color&&!visited.has(key)){
        const pk=game.color+':'+key;let node=positions.get(pk);
        if(!node){node={key:pk,fen,color:game.color,path:[...path],count:0,results:{win:0,draw:0,loss:0},moves:[],name:path.length?name:'Anfangsstellung'};positions.set(pk,node);}
        node.count++;node.results[game.result]++;
        let edge=node.moves.find(e=>e.move===move);if(!edge){edge={move,count:0,results:{win:0,draw:0,loss:0}};node.moves.push(edge);}edge.count++;edge.results[game.result]++;
      }
      visited.add(key);c.move(move);path.push(move);
      const after=names.get(positionKey(c.fen()));if(after)name=after.name;
    }
    const family=name.split(':')[0],key=game.color+':'+family;
    let group=groups.get(key);if(!group){group={name:family,color:game.color,games:[]};groups.set(key,group);}group.games.push(path);
  }
  const imports:ImportGroup[]=[];
  for(const [key,group] of groups){
    const counts=new Map<string,number>();
    for(const path of group.games)for(let n=1;n<=path.length;n++){const k=path.slice(0,n).join(' ');counts.set(k,(counts.get(k)??0)+1);}
    const branches=new Map<string,{path:string[];count:number}[]>();
    for(const [key,count] of counts){const path=key.split(' '),parent=path.slice(0,-1).join(' ');const children=branches.get(parent)??[];children.push({path,count});branches.set(parent,children);}
    const paths:ImportGroup['paths']=[];
    const walk=(prefix:string[],parentCount:number)=>{
      const children=(branches.get(prefix.join(' '))??[]).filter(child=>child.count>=min&&child.count/parentCount>=share);
      if(!children.length&&prefix.length>=(group.color==='b'?2:1)){
        const c=new Chess();for(const move of prefix)c.move(move);
        paths.push({moves:prefix,count:counts.get(prefix.join(' '))??0,name:names.get(positionKey(c.fen()))?.name});
      }
      for(const child of children)walk(child.path,child.count);
    };
    walk([],group.games.length);
    if(paths.length)imports.push({key,name:group.name,color:group.color,count:group.games.length,paths});
  }
  return {groups:imports.sort((a,b)=>b.count-a.count),positions:[...positions.values()].filter(p=>p.count>=min).sort((a,b)=>b.count-a.count).slice(0,500),revision:catalog.revision,games:seenGames.size};
}
export function mergeBatch(library:Library,batches:Batch[]):Library {
  const next=structuredClone(library);
  for(const batch of batches){
    const name=batch.name.trim();if(!name||name.length>120)throw Error('Gruppenname benötigt 1–120 Zeichen.');
    let opening:Opening|undefined;
    if(batch.targetId!=='new'){opening=next.openings.find(o=>o.id===batch.targetId);if(!opening||opening.color!==batch.group.color)throw Error('Zieleröffnung passt nicht zur Farbe.');}
    else {opening={id:id(),name,color:batch.group.color,children:[]};next.openings.push(opening);}
    for(const path of batch.group.paths){addPath(opening,path.moves,undefined,true);const node=nodeAt(opening,path.moves);if(node&&!node.name&&path.name)node.name=path.name.slice(0,120);}
  }
  return next;
}
export function rate(r:Results){const n=r.win+r.draw+r.loss;return n?r.win/n:null;}
export function points(r:Results){const n=r.win+r.draw+r.loss;return n?(r.win+r.draw/2)/n:null;}
export function repertoireMoves(openings:Opening[],color:Color,fen:string){
  const found=new Set<string>(),target=positionKey(fen);
  for(const opening of openings.filter(o=>o.color===color)){
    const chess=new Chess();
    const walk=(children:Opening['children'])=>{if(positionKey(chess.fen())===target)for(const node of children)found.add(node.move);for(const node of children){chess.move(node.move);walk(node.children);chess.undo();}};
    walk(opening.children);
  }
  return found;
}
export function wilson(wins:number,n:number){
  if(!n)return [0,1];const z=1.96,p=wins/n,d=1+z*z/n,mid=(p+z*z/(2*n))/d,half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
  return [Math.max(0,mid-half),Math.min(1,mid+half)];
}
/** Conservative simultaneous Hoeffding bounds, for binary win outcomes only. */
export function practicalAdvantage(a:Results,b:Results,min:number,delta:number,comparisons:number){
  const na=a.win+a.draw+a.loss,nb=b.win+b.draw+b.loss;
  if(na<min||nb<min)return false;
  const margin=(n:number)=>Math.sqrt(Math.log(2*Math.max(1,comparisons)/.05)/(2*n));
  return a.win/na-margin(na)-(b.win/nb+margin(nb))>=delta;
}

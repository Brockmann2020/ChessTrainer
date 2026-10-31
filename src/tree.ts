import { type Color } from 'chess.js';
import { id, position, play, validateLibrary as validateLegacy, exampleLibrary as legacyExampleLibrary } from './domain';
export { id, position, play, describe, prefix, nextMoves, finishedLines, type Line } from './domain';
export type MoveNode = { id: string; move: string; name?: string; terminal?: boolean; children: MoveNode[] };
export type Opening = { id: string; name: string; color: Color; children: MoveNode[]; trainingRoot?:string[] };
export type Library = { version: 2; openings: Opening[] };
export const emptyLibrary = (): Library => ({version:2,openings:[]});

export function copyOpening(source:Opening,name:string):Opening {
  function copyNodes(nodes:MoveNode[]):MoveNode[]{return nodes.map(node=>({...node,id:id(),children:copyNodes(node.children)}));}
  return {...source,id:id(),name,children:copyNodes(source.children),...(source.trainingRoot?{trainingRoot:[...source.trainingRoot]}:{})};
}

/** Merge a path without duplicating its common prefix or replacing other branches. */
export function addPath(opening: Opening, moves: string[], name?: string, terminal = true) {
  position(moves);
  let children = opening.children;
  let node: MoveNode | undefined;
  for (const move of moves) {
    node = children.find(n=>n.move===move);
    if (!node) { node={id:id(),move,children:[]};children.push(node); }
    children=node.children;
  }
  if(node) { if(terminal)node.terminal=true;if(name) node.name = node.name && node.name!==name ? `${node.name} / ${name}`.slice(0,120) : name; }
  return node;
}
export function nodeAt(opening:Opening, moves:string[]) {
  let children=opening.children, node:MoveNode|undefined;
  for(const move of moves){node=children.find(n=>n.move===move);if(!node)return;children=node.children;}
  return node;
}
export function treeLines(opening:Opening, under:string[]=[]) {
  const result: import('./domain').Line[]=[];
  function walk(nodes:MoveNode[],path:string[]) {
    for(const node of nodes) {
      const next=[...path,node.move];
      if((node.terminal || !node.children.length) && next.length>=(opening.color==='b'?2:1) && under.every((m,i)=>next[i]===m)) result.push({id:node.id,name:node.name??node.move,moves:next});
      walk(node.children,next);
    }
  }
  walk(opening.children,[]);return result;
}
/** Remove the selected move and its descendants while retaining shared ancestors. */
export function removeBranch(opening:Opening,path:string[]) {
  if(!path.length){opening.children=[];return true;}
  const children=path.length===1?opening.children:nodeAt(opening,path.slice(0,-1))?.children;
  const index=children?.findIndex(node=>node.move===path.at(-1));
  if(!children||index===undefined||index<0)return false;
  children.splice(index,1);return true;
}
export function migrate(value:unknown):Library {
  const legacy=validateLegacy(value);
  return {version:2,openings:legacy.repertoires.flatMap(rep=>rep.chapters.length?rep.chapters.map(c=>{
    const opening:Opening={id:c.id,name:c.name==='Meine Varianten'?rep.name:c.name,color:rep.color,children:[]};
    c.lines.forEach(line=>addPath(opening,line.moves,line.name));return opening;
  }):[{id:rep.id,name:rep.name,color:rep.color,children:[]}])};
}
export function validateLibrary(value:unknown):Library {
  if((value as {version?:unknown})?.version===1)return migrate(value);
  const ids=new Set<string>();let count=0;
  function obj(v:unknown):asserts v is Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Ungültiges Sicherungsformat.');}
  function key(v:unknown){if(typeof v!=='string'||!v||v.length>200||ids.has(v))throw Error('Ungültige oder doppelte ID.');ids.add(v);}
  function name(v:unknown){if(typeof v!=='string'||!v.trim()||v.length>120)throw Error('Ungültiger Name.');}
  function nodes(v:unknown,path:string[]) {
    if(!Array.isArray(v)||path.length>400)throw Error('Ungültiger Variantenbaum.');
    const siblingMoves=new Set();const chess=position(path);
    for(const n of v){
      obj(n);key(n.id);if(++count>100000)throw Error('Zu viele Züge.');
      if(typeof n.move!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(n.move)||siblingMoves.has(n.move))throw Error('Ungültiger oder doppelter Zug.');
      siblingMoves.add(n.move);if(n.name!==undefined)name(n.name);
      if(n.terminal!==undefined&&typeof n.terminal!=='boolean')throw Error('Ungültiges Variantenende.');
      const played=play(chess,n.move);chess.undo();if(played.lan!==n.move)throw Error('Ungültiger Zug.');
      nodes(n.children,[...path,n.move]);
    }
  }
  obj(value);if(value.version!==2||!Array.isArray(value.openings)||value.openings.length>1000)throw Error('Unbekanntes Sicherungsformat.');
  for(const opening of value.openings){obj(opening);key(opening.id);name(opening.name);if(opening.color!=='w'&&opening.color!=='b')throw Error('Ungültige Trainingsfarbe.');nodes(opening.children,[]);
    if(opening.trainingRoot!==undefined){if(!Array.isArray(opening.trainingRoot)||opening.trainingRoot.length>400||!opening.trainingRoot.every(m=>typeof m==='string'))throw Error('Ungültige Trainingsstellung.');position(opening.trainingRoot);if(opening.trainingRoot.length&&!nodeAt(opening as unknown as Opening,opening.trainingRoot))throw Error('Trainingsstellung fehlt im Variantenbaum.');}
  }
  return structuredClone(value) as Library;
}
export function exampleLibrary(){return migrate(legacyExampleLibrary());}

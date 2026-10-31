import { type Color } from 'chess.js';
import { type ExplorerNode, type Game, type Results } from './explorer';

export function winRate(results:Results):number|null{
  const total=results.win+results.draw+results.loss;
  return total?results.win/total:null;
}
/** A mixed-color sample must use a fixed color's results before comparing it with a book. */
export function personalPerspective(node:ExplorerNode,games:ReadonlyMap<string,Game>,color:Color):ExplorerNode{
  const results:Results={win:0,draw:0,loss:0};
  const moves=new Map(node.moves.map(move=>[move.move,{...move,win:0,draw:0,loss:0}]));
  for(const match of node.matches){
    const game=games.get(match.id);if(!game)continue;
    const result=game.result==='draw'?'draw':game.color===color?game.result:game.result==='win'?'loss':'win';
    results[result]++;
    const move=moves.get(game.moves[match.ply]);if(move)move[result]++;
  }
  return {...node,...results,moves:[...moves.values()]};
}

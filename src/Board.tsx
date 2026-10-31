import { useRef, useState, type PointerEvent } from 'react';
import { type Chess, type Square } from 'chess.js';
import { SoundControls } from './SoundControls';
const pieceAsset=(color:string,type:string)=>`/pieces/Chess_${type}${color==='w'?'l':'d'}t45.svg`;
const names:Record<string,string>={k:'König',q:'Dame',r:'Turm',b:'Läufer',n:'Springer',p:'Bauer'};
export function Board({chess,flipped,setFlipped,selected,setSelected,locked,path,cursor,onMove,onNavigate,training,errorSquare,hintMove,hintLevel=0,onInvalid,modeLabel}: {
  chess:Chess;flipped:boolean;setFlipped:(v:boolean)=>void;selected:Square|null;setSelected:(s:Square|null)=>void;
  locked:boolean;path:string[];cursor:number;onMove:(from:Square,to:Square,promotion?:string)=>void;onNavigate:(n:number)=>void;training:boolean;
  errorSquare?:Square|null;hintMove?:string;hintLevel?:number;onInvalid?:(from:Square,to:Square)=>void;
  modeLabel?:string;
}) {
  const drag=useRef<{from:Square;x:number;y:number;active:boolean;pointer:number}|null>(null);
  const suppressClick=useRef(false);
  const [ghost,setGhost]=useState<{x:number;y:number;type:string;color:string}|null>(null);
  const [promotion,setPromotion]=useState<{from:Square;to:Square}|null>(null);
  const legal=selected?chess.moves({square:selected,verbose:true}):[];
  function attempt(from:Square,to:Square) {
    const moves=chess.moves({square:from,verbose:true}).filter(m=>m.to===to);
    if(!moves.length){onInvalid?.(from,to);setSelected(null);return;}
    if(moves.some(m=>m.promotion))setPromotion({from,to});else onMove(from,to);
  }
  function down(event:PointerEvent<HTMLButtonElement>,square:Square) {
    if(event.button!==0||locked||promotion)return;
    const piece=chess.get(square);if(!piece||piece.color!==chess.turn())return;
    suppressClick.current=false;
    drag.current={from:square,x:event.clientX,y:event.clientY,active:false,pointer:event.pointerId};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moving(event:PointerEvent<HTMLButtonElement>) {
    const d=drag.current;if(!d||d.pointer!==event.pointerId)return;
    if(!d.active&&Math.hypot(event.clientX-d.x,event.clientY-d.y)<7)return;
    d.active=true;setSelected(d.from);const piece=chess.get(d.from)!;
    setGhost({x:event.clientX,y:event.clientY,type:piece.type,color:piece.color});
  }
  function up(event:PointerEvent<HTMLButtonElement>) {
    const d=drag.current;drag.current=null;setGhost(null);if(!d)return;
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
    if(d.active){suppressClick.current=true;const to=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-square]')?.dataset.square;
      if(to&&to!==d.from&&!locked)attempt(d.from,to as Square);else setSelected(null);
    }
  }
  const ranks=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1],files=flipped?'hgfedcba':'abcdefgh';
  const point=(square:string)=>({x:files.indexOf(square[0])*100+50,y:ranks.indexOf(Number(square[1]))*100+50});
  const arrow=hintMove&&hintLevel>=2?{from:point(hintMove.slice(0,2)),to:point(hintMove.slice(2,4))}:null;
  return <section className="board-area">
    <div className="board" aria-label="Schachbrett">{ranks.flatMap((rank,ri)=>[...files].map((file,fi)=>{
      const square=(file+rank) as Square,piece=chess.get(square),target=legal.some(m=>m.to===square),last=cursor?path[cursor-1]:'';
      return <button key={square} data-square={square} className={`square ${(file.charCodeAt(0)-97+rank)%2===1?'dark':'light'} ${selected===square?'selected':''} ${last?.slice(0,2)===square||last?.slice(2,4)===square?'last':''} ${training&&errorSquare===square?'wrong-square':''} ${training&&hintLevel>=1&&hintMove?.slice(0,2)===square?'hint-square':''}`} aria-invalid={training&&errorSquare===square||undefined} aria-label={`${square}${piece?` ${piece.color==='w'?'weißer':'schwarzer'} ${names[piece.type]}`:''}`} aria-pressed={selected===square}
      onPointerDown={e=>down(e,square)} onPointerMove={moving} onPointerUp={up} onPointerCancel={()=>{drag.current=null;setGhost(null);setSelected(null);}} onDragStart={e=>e.preventDefault()}
      onClick={()=>{if(suppressClick.current){suppressClick.current=false;return;}if(locked||promotion)return;if(selected===square){setSelected(null);return;}if(selected&&(target||(training&&piece?.color!==chess.turn()))){attempt(selected,square);return;}setSelected(piece?.color===chess.turn()?square:null);}}>
        {fi===0&&<span className="rank coord">{rank}</span>}{ri===7&&<span className="file coord">{file}</span>}{piece&&<img alt="" draggable={false} className={`piece piece-svg ${ghost&&drag.current?.from===square?'drag-origin':''}`} src={pieceAsset(piece.color,piece.type)}/>}{target&&<span className={piece?'capture':'target'}/>}</button>;
    }))}{training&&arrow&&<svg className="board-arrow" viewBox="0 0 800 800" role="img" aria-label="Zughinweis als Pfeil"><defs><marker id="hint-arrowhead" markerWidth="3.2" markerHeight="3.2" refX="2.5" refY="1.6" orient="auto"><path d="M0,0 L3.2,1.6 L0,3.2 Z" fill="#b57713"/></marker></defs><line x1={arrow.from.x} y1={arrow.from.y} x2={arrow.to.x} y2={arrow.to.y} stroke="#b57713" strokeWidth="13" strokeLinecap="round" markerEnd="url(#hint-arrowhead)" opacity=".88"/></svg>}</div>
    {ghost&&<img alt="" draggable={false} className="piece-svg drag-ghost" src={pieceAsset(ghost.color,ghost.type)} style={{left:ghost.x,top:ghost.y}}/>}
    <div className="board-toolbar"><SoundControls/><span>{modeLabel??(training?'TRAINING':'ERÖFFNUNGSEDITOR')}</span><div className="button-row"><button className="rotate-board" aria-label="Brett drehen" title="Brett drehen" onClick={()=>setFlipped(!flipped)}>↻</button><button aria-label="Anfangsstellung" disabled={training||!cursor} onClick={()=>onNavigate(0)}>⏮</button><button aria-label="Zug zurück" disabled={training||!cursor} onClick={()=>onNavigate(cursor-1)}>←</button><button aria-label="Zug vor" disabled={training||cursor===path.length} onClick={()=>onNavigate(cursor+1)}>→</button><button aria-label="Endstellung" disabled={training||cursor===path.length} onClick={()=>onNavigate(path.length)}>⏭</button></div></div>
    <p className="board-tip">{training?'Rot = Fehlversuch · Gold = Hinweis':'Figuren ziehen oder antippen · ← / → navigieren durch die aktuelle Linie'}</p>
    {promotion&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="Bauernumwandlung"><h2>Bauer wird …</h2><div className="button-row">{['q','r','b','n'].map(p=><button key={p} onClick={()=>{onMove(promotion.from,promotion.to,p);setPromotion(null);}}>{names[p]}</button>)}</div><button onClick={()=>setPromotion(null)}>Abbrechen</button></section></div>}
  </section>;
}

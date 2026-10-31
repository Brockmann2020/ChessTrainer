import { useMemo, useState } from 'react';
import { describe, position, treeLines, type Opening } from './tree';

const pieceNames:Record<string,string>={p:'p',n:'n',b:'b',r:'r',q:'q',k:'k'};
function OpeningPreview({opening}:{opening:Opening}){
  const moves=treeLines(opening)[0]?.moves.slice(0,6)??[];
  const board=position(moves).board().flat();
  if(opening.color==='b')board.reverse();
  return <div className="opening-preview" aria-hidden="true">{board.map((piece,i)=><span key={i} className={(Math.floor(i/8)+i%8)%2?'dark':'light'}>{piece&&<img alt="" loading="lazy" src={`/pieces/Chess_${pieceNames[piece.type]}${piece.color==='w'?'l':'d'}t45.svg`}/>}</span>)}</div>;
}
export function Dashboard({openings,onOpen,onTrain,onCreate,onExamples}:{openings:Opening[];onOpen:(opening:Opening)=>void;onTrain:(opening:Opening)=>void;onCreate:()=>void;onExamples:()=>void}){
  const [query,setQuery]=useState(''),[color,setColor]=useState('all');
  const entries=useMemo(()=>openings.map(opening=>({opening,lines:treeLines(opening)})),[openings]);
  const visible=entries.filter(({opening})=>(color==='all'||opening.color===color)&&opening.name.toLocaleLowerCase('de').includes(query.trim().toLocaleLowerCase('de')));
  const total=entries.reduce((sum,entry)=>sum+entry.lines.length,0);
  return <section className="dashboard" aria-label="Eröffnungsübersicht">
    <div className="dashboard-intro"><div><p className="eyebrow">DEINE SAMMLUNG</p><h2>Meine Eröffnungen</h2><p>Wähle eine Eröffnung und bring deine Varianten ans Brett.</p></div><div className="collection-counts"><span><strong>{openings.length}</strong> Eröffnungen</span><span><strong>{total}</strong> Varianten</span></div></div>
    {openings.length>0&&<div className="dashboard-filters"><label className="opening-search"><span>Eröffnung suchen</span><input type="search" placeholder="Name der Eröffnung …" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="color-filter" role="group" aria-label="Trainingsfarbe filtern">{[{value:'all',label:'Alle'},{value:'w',label:'Weiß'},{value:'b',label:'Schwarz'}].map(filter=><button key={filter.value} aria-pressed={color===filter.value} onClick={()=>setColor(filter.value)}>{filter.label}</button>)}</div></div>}
    {openings.length>0&&visible.length===0&&<p role="status" className="no-openings">Keine Eröffnung passt zu deiner Suche.</p>}
    <div className="opening-grid">{visible.map(({opening,lines})=><article className="opening-card" key={opening.id}>
      <div className="opening-card-top"><OpeningPreview opening={opening}/><div className="opening-card-meta"><span className={`color-badge ${opening.color==='w'?'white':'black'}`}><i/>{opening.color==='w'?'Mit Weiß':'Mit Schwarz'}</span><p>{lines.length} {lines.length===1?'Variante':'Varianten'}</p><span className="opening-notation">{lines[0]?describe(lines[0].moves.slice(0,6)).map((san,i)=>`${i%2===0?`${i/2+1}. `:''}${san}`).join(' '):'Dein nächster erster Zug.'}</span></div></div>
      <h3>{opening.name}</h3><div className="opening-card-actions"><button aria-label={`${opening.name} bearbeiten`} onClick={()=>onOpen(opening)}>Bearbeiten <span aria-hidden="true">↗</span></button><button className="primary" aria-label={`${opening.name} trainieren`} disabled={!lines.length} onClick={()=>onTrain(opening)}>▷ Trainieren</button></div>
    </article>)}<button className="opening-card new-opening" onClick={onCreate}><span className="new-opening-plus" aria-hidden="true">＋</span><strong>Neue Eröffnung</strong><span>Deine Ideen. Dein Zugbaum.</span></button></div>
    {!openings.length&&<div className="dashboard-empty"><p>Lege deine erste Eröffnung an oder probiere den Trainer mit einer kleinen Beispielsammlung aus.</p><button onClick={onExamples}>Beispiele laden</button></div>}
  </section>;
}

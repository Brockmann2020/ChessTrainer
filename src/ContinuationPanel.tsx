import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { type Color } from 'chess.js';
import { type ExplorerNode, type Game, type GameFilters, type Results } from './explorer';
import { bookPerspective, bookUrl, lichessBook, type BookNode } from './lichessBook';
import { personalPerspective, winRate } from './comparison';
import { lichessAuth } from './lichessAuth';

function rateText(results:Results){const rate=winRate(results);return rate===null?'—':`${(rate*100).toLocaleString('de',{maximumFractionDigits:1})}%`;}
function ComparisonBar({results,reference,other,pending=false}:{results:Results;reference?:Results;other:string;pending?:boolean}){
  const total=results.win+results.draw+results.loss,rate=reference?winRate(reference):null;
  const referenceLabel=`${other}: ${pending?'wird geladen':reference?rate===null?'keine Vergleichspartien':`${rateText(reference)} Gewinnrate, ${reference.win+reference.draw+reference.loss} Partien`:'Vergleich nicht verfügbar'}`;
  const label=`${results.win} Siege, ${results.draw} Remis, ${results.loss} Niederlagen · Gewinnrate ${rateText(results)}`;
  return <div className="comparison-result"><div className="reference-track" role="img" aria-label={referenceLabel} title={referenceLabel}><span className="reference-caption">{other} {pending?'…':reference?rateText(reference):'—'}</span>{rate!==null&&!pending&&<i className="reference-marker" style={{left:`${rate*100}%`}} aria-hidden="true"/>}</div><div className="results-bar" role="img" aria-label={label} title={label}>{total>0&&(['win','draw','loss'] as const).map(result=><span key={result} className={result} style={{width:`${results[result]/total*100}%`}}/>)}</div></div>;
}
export function ContinuationPanel({node,games,filters,fen,pending,error,onMove,onConnect}:{node:ExplorerNode;games:ReadonlyMap<string,Game>;filters:GameFilters;fen:string;pending:boolean;error:string;onMove:(move:string)=>void;onConnect:()=>void}){
  const auth=useSyncExternalStore(lichessAuth.subscribe,lichessAuth.getSnapshot);
  const [mode,setMode]=useState<'personal'|'lichess'>('personal'),[mixedColor,setMixedColor]=useState<Color>('w');
  const [book,setBook]=useState<{key:string;data:BookNode|null;error:string;loading:boolean}>({key:'',data:null,error:'',loading:true});
  const [retry,setRetry]=useState(0);
  const color=filters.color==='all'?mixedColor:filters.color;
  const query=useMemo(()=>{try{return {url:bookUrl(fen,filters),error:''};}catch(error){return {url:'',error:(error as Error).message};}},[fen,filters.timeClass,filters.from,filters.to]);
  useEffect(()=>{
    if(!query.url||!auth.connected)return;
    const controller=new AbortController();setBook({key:query.url,data:null,error:'',loading:true});
    const timer=setTimeout(()=>{lichessBook.read(query.url,fen,controller.signal).then(data=>{if(!controller.signal.aborted)setBook({key:query.url,data,error:'',loading:false});}).catch(error=>{if(!controller.signal.aborted)setBook({key:query.url,data:null,error:error.message,loading:false});});},250);
    return()=>{clearTimeout(timer);controller.abort();};
  },[query.url,fen,retry,auth.connected]);
  const currentBook=auth.connected&&book.key===query.url?book:null;
  const bookError=query.error||currentBook?.error||'';
  const bookLoading=auth.connected&&!bookError&&(!currentBook||currentBook.loading);
  const personal=useMemo(()=>personalPerspective(node,games,color),[node,games,color]);
  const bookView=currentBook?.data?bookPerspective(currentBook.data,color):null;
  const ownReady=!pending&&!error;
  const active=mode==='personal'?(ownReady?personal:null):bookView;
  const reference=mode==='personal'?bookView:ownReady?personal:null;
  const other=mode==='personal'?'Lichess':'Du';
  const activeLoading=mode==='personal'?pending:bookLoading;
  const activeError=mode==='personal'?error:bookError;
  const referenceLoading=mode==='personal'?bookLoading:pending;
  const referenceMoves=new Map(reference?.moves.map(move=>[move.move,move]));
  return <section className="panel explorer-continuations" aria-label="Fortsetzungen">
    <div className="panel-title"><h2>Fortsetzungen</h2><span className="pill">{activeLoading?'Laden …':active?`${active.count.toLocaleString('de')} Partien`:'Nicht verfügbar'}</span></div>
    <div className="continuation-modes" role="group" aria-label="Datenquelle für Fortsetzungen"><button aria-pressed={mode==='personal'} onClick={()=>setMode('personal')}>Deine Partien</button><button aria-pressed={mode==='lichess'} onClick={()=>setMode('lichess')}>Lichess-Buch</button></div>
    {!auth.connected?<div className="book-connect"><p>Lichess benötigt für das Eröffnungsbuch eine Freigabe. Melde dich direkt bei Lichess an; die Verbindung gilt bis zum Neuladen dieser App.</p><button className="primary" disabled={auth.pending} onClick={onConnect}>{auth.pending?'Lichess verbinden …':'Mit Lichess verbinden'}</button>{auth.error&&<p role="status">{auth.error}</p>}</div>:<div className="book-connected"><span>Mit Lichess verbunden</span><button onClick={()=>lichessAuth.disconnect()}>Trennen</button></div>}
    {filters.color==='all'&&<label className="comparison-color">Vergleichsfarbe<select value={mixedColor} onChange={e=>setMixedColor(e.target.value as Color)}><option value="w">Weiß</option><option value="b">Schwarz</option></select></label>}
    <p className="small muted comparison-explanation">Ergebnisse aus Sicht von <strong>{color==='w'?'Weiß':'Schwarz'}</strong>. ▲ über dem Balken = Gewinnrate {mode==='personal'?'im Lichess-Buch':'in deinen Partien'}. Siege ÷ alle Partien, Remis separat.</p>
    <p className="book-scope">Lichess: gewertete Partien aller Spielstärken; Bedenkzeit und Zeitraum wie oben. Der Wertungsfilter gilt nur für deine Partien.</p>
    {bookError&&<div className="book-error" role="status">{bookError} <button onClick={()=>setRetry(value=>value+1)}>Erneut versuchen</button></div>}
    {mode==='lichess'&&error&&<p className="small muted">Dein Vergleich ist nicht verfügbar: {error}</p>}
    {activeError?<p className="small muted">{mode==='personal'?activeError:'Deine Partien bleiben im persönlichen Modus verfügbar.'}</p>:activeLoading?<p role="status" className="small muted">{mode==='personal'?'Deine Partien werden ausgewertet …':'Lichess-Buch wird geladen …'}</p>:active&&<>
      <ComparisonBar results={active} reference={reference??undefined} other={other} pending={referenceLoading}/>
      <div className="results-legend"><span><i className="win"/>{active.win.toLocaleString('de')} Siege</span><span><i className="draw"/>{active.draw.toLocaleString('de')} Remis</span><span><i className="loss"/>{active.loss.toLocaleString('de')} Niederlagen</span></div>
      {active.moves.length?<div className="explorer-table-wrap"><table className="explorer-moves"><thead><tr><th>Zug</th><th>Partien</th><th>Anteil</th><th>Ergebnis / Vergleich</th></tr></thead><tbody>{active.moves.map(edge=><tr key={edge.move}><td><button onClick={()=>onMove(edge.move)} aria-label={`Fortsetzung ${edge.san}`}>{edge.san}</button></td><td>{edge.count.toLocaleString('de')}</td><td>{(edge.count/active.count*100).toLocaleString('de',{maximumFractionDigits:1})}%</td><td><ComparisonBar results={edge} reference={referenceMoves.get(edge.move)} other={other} pending={referenceLoading}/></td></tr>)}</tbody></table></div>:<p className="small muted">{active.count?'Die Partien dieser Quelle enden hier.':'Keine Partien dieser Quelle in dieser Stellung. Du kannst am Brett weiterspielen oder die Datenquelle wechseln.'}</p>}
    </>}
    <p className="comparison-footnote">{mode==='personal'?'Persönlich: erste Fortsetzung je Stellung und Partie; Zugumstellungen zusammengeführt.':'Lichess zeigt die Buchhäufigkeiten. Die Liste darunter enthält weiterhin deine passenden Chess.com-Partien.'} Kein Dreieck bedeutet: keine Vergleichsdaten für diesen Zug.</p>
  </section>;
}

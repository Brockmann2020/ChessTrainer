import React, { useEffect, useMemo, useRef, useState } from 'react';
import { type Color, type Square } from 'chess.js';
import { Board } from './Board';
import { ExplorerClient } from './explorerClient';
import { emptyNode, filterGames, uniqueGames, username, type Archive, type ExplorerNode, type GameFilters, type VariationTarget } from './explorer';
import { loadArchives, saveArchive } from './gameStorage';
import { importGames, type ImportProgress } from './importGames';
import { describe, play, position, type Opening } from './tree';
import { sound, moveSound } from './sound';
import { ContinuationPanel } from './ContinuationPanel';
import { lichessAuth } from './lichessAuth';
import {AnalyticsPanel} from './AnalyticsPanel';
import {type Batch} from './analysis';

function recentAccount(){try{return localStorage.getItem('chess-trainer-explorer-account')??'';}catch{return '';}}
function rememberAccount(account:string){try{localStorage.setItem('chess-trainer-explorer-account',account);}catch{/* Cache works without this preference. */}}
const timeNames:Record<string,string>={rapid:'Rapid',blitz:'Blitz',bullet:'Bullet',daily:'Daily',unknown:'Andere'};
export function GameExplorer({openings,onAdd,onOpen,onBatch,onTrain}:{openings:Opening[];onAdd:(moves:string[],target:VariationTarget,label:string)=>Promise<string>;onOpen:(openingId:string,moves:string[])=>void;onBatch:(batches:Batch[])=>Promise<void>;onTrain:(id:string,root:string[])=>void}){
  const [account,setAccount]=useState(recentAccount),[source,setSource]=useState(''),[archives,setArchives]=useState<Archive[]>([]);
  const [limit,setLimit]=useState('12'),[refresh,setRefresh]=useState(false),[loading,setLoading]=useState(false),[initialLoading,setInitialLoading]=useState(true);
  const [progress,setProgress]=useState<ImportProgress|null>(null),[message,setMessage]=useState(''),[importError,setImportError]=useState('');
  const [filters,setFilters]=useState<GameFilters>({color:'w',timeClass:'all',rated:'all',from:'',to:''});
  const [path,setPath]=useState<string[]>([]),[cursor,setCursor]=useState(0),[selected,setSelected]=useState<Square|null>(null),[flipped,setFlipped]=useState(false);
  const [node,setNode]=useState<ExplorerNode>(emptyNode),[indexing,setIndexing]=useState(false),[querying,setQuerying]=useState(false),[indexError,setIndexError]=useState('');
  const [shown,setShown]=useState(10),[targetId,setTargetId]=useState(openings.find(o=>o.color==='w')?.id??'new');
  const [newName,setNewName]=useState(''),[newColor,setNewColor]=useState<Color>('w'),[label,setLabel]=useState(''),[saving,setSaving]=useState(false),[addedId,setAddedId]=useState('');
  const client=useRef<ExplorerClient|null>(null),abort=useRef<AbortController|null>(null),mounted=useRef(true);
  const games=useMemo(()=>uniqueGames(archives),[archives]);
  const filtered=useMemo(()=>filterGames(games,filters),[games,filters]);
  const byId=useMemo(()=>new Map(games.map(game=>[game.id,game])),[games]);
  const chess=useMemo(()=>position(path.slice(0,cursor)),[path,cursor]),fen=chess.fen();
  const san=useMemo(()=>describe(path),[path]);
  const months=useMemo(()=>[...new Set(archives.map(archive=>archive.month))].sort().reverse(),[archives]);
  const skipped=archives.reduce((sum,archive)=>sum+archive.skipped,0);
  useEffect(()=>{
    mounted.current=true;client.current=new ExplorerClient();
    const restore=()=>{const resume=lichessAuth.takeResume();if(resume){setPath(resume.path);setCursor(resume.cursor);setFilters(resume.filters);setFlipped(resume.filters.color==='b');}};
    restore();const unsubscribe=lichessAuth.subscribe(restore);
    const user=recentAccount();
    if(user)loadArchives(user).then(value=>{if(mounted.current){setSource(user);setArchives(value);setMessage(value.length?'Lokal gespeicherte Partien geladen.':'Lade deine abgeschlossenen Partien von Chess.com.');}}).catch(()=>{if(mounted.current)setImportError('Der lokale Partienspeicher konnte nicht geladen werden.');}).finally(()=>{if(mounted.current)setInitialLoading(false);});
    else setInitialLoading(false);
    return()=>{mounted.current=false;unsubscribe();abort.current?.abort();client.current?.close();};
  },[]);
  useEffect(()=>{
    let active=true;setIndexing(true);setIndexError('');setNode(emptyNode());
    client.current!.index(filtered).then(()=>{if(active)setIndexing(false);}).catch(error=>{if(active){setIndexError(error.message);setIndexing(false);}});
    return()=>{active=false;};
  },[filtered]);
  useEffect(()=>{
    if(indexing||indexError)return;
    let active=true;setQuerying(true);
    client.current!.position(fen).then(value=>{if(active){setNode(value);setQuerying(false);setShown(10);}}).catch(error=>{if(active){setIndexError(error.message);setQuerying(false);}});
    return()=>{active=false;};
  },[fen,indexing,indexError]);
  const evaluating=indexing||querying;
  function navigate(value:number){setCursor(Math.max(0,Math.min(path.length,value)));setSelected(null);setAddedId('');}
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      if(event.ctrlKey||event.metaKey||event.altKey||document.querySelector('[role="dialog"]')||(event.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"]'))return;
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();navigate(cursor+(event.key==='ArrowLeft'?-1:1));}
    };window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[cursor,path.length]);
  function changeColor(color:GameFilters['color']){setFilters({...filters,color});if(color!=='all'){setFlipped(color==='b');setNewColor(color);setTargetId(openings.find(o=>o.color===color)?.id??'new');}}
  async function runImport(){
    let user:string;try{user=username(account);}catch(error){setImportError((error as Error).message);return;}
    const controller=new AbortController();abort.current=controller;setLoading(true);setImportError('');setProgress(null);setMessage('Archivliste von Chess.com laden …');
    try{
      const result=await importGames(user,Number(limit),refresh,controller.signal,{read:loadArchives,write:saveArchive,parse:(raw,user)=>client.current!.parse(raw,user),progress:value=>{if(mounted.current){setProgress(value);setMessage(`Monat ${value.month}: ${value.done} von ${value.total} Archiven verarbeitet.`);}}});
      if(!mounted.current)return;
      setSource(user);setArchives(result.archives);rememberAccount(user);setPath([]);setCursor(0);setSelected(null);setAddedId('');
      setMessage(result.loaded?`${result.loaded} ${result.loaded===1?'Monatsarchiv':'Monatsarchive'} verarbeitet, davon ${result.cached} aus dem lokalen Speicher. ${uniqueGames(result.archives).length} Partien lokal verfügbar.`:'Für dieses Profil sind noch keine abgeschlossenen Partien verfügbar.');
    }catch(error){
      if(!mounted.current)return;
      setImportError(controller.signal.aborted?'Import abgebrochen. Bereits fertig geladene Monate bleiben gespeichert.':(error as Error).message);
      try{const saved=await loadArchives(user);if(mounted.current&&saved.length){setSource(user);setArchives(saved);rememberAccount(user);}}catch{if(mounted.current)setImportError('Der lokale Partienspeicher ist nicht verfügbar.');}
    }finally{if(mounted.current)setLoading(false);}
  }
  function move(from:Square,to:Square,promotion?:string){
    try{const after=position(path.slice(0,cursor)),made=play(after,from+to+(promotion??''));void sound.play(moveSound(after,made));setPath([...path.slice(0,cursor),made.lan]);setCursor(cursor+1);setSelected(null);setAddedId('');}
    catch{setSelected(null);setMessage('Dieser Zug ist nicht legal.');}
  }
  function chooseMove(move:string){const after=position(path.slice(0,cursor)),made=play(after,move);void sound.play(moveSound(after,made));setPath([...path.slice(0,cursor),move]);setCursor(cursor+1);setSelected(null);setAddedId('');}
  async function add(){
    setSaving(true);setAddedId('');
    try{const added=await onAdd(path.slice(0,cursor),targetId==='new'?{name:newName,color:newColor}:{openingId:targetId},label);if(mounted.current){setAddedId(added);setTargetId(added);setMessage('Die sichtbare Zugfolge wurde deiner Eröffnung hinzugefügt und lokal gespeichert.');}}
    catch(error){if(mounted.current)setMessage((error as Error).message);}
    finally{if(mounted.current)setSaving(false);}
  }
  return <div className="explorer-page">
    <section className="explorer-import panel" aria-label="Chess.com-Partienimport"><div><p className="eyebrow">DEINE PARTIEN · DEINE ERÖFFNUNGEN</p><h2>Chess.com importieren</h2><p className="small muted">Öffentlicher Benutzername genügt. Keine Anmeldung nötig. Nur abgeschlossene Standardschachpartien.</p></div>
      <form onSubmit={e=>{e.preventDefault();void runImport();}}><fieldset disabled={loading||initialLoading}><label>Chess.com-Benutzername<input autoComplete="off" spellCheck={false} maxLength={50} value={account} onChange={e=>setAccount(e.target.value)} placeholder="Dein Benutzername" required/></label><label>Importumfang<select value={limit} onChange={e=>setLimit(e.target.value)}><option value="1">Letzter aktiver Monat</option><option value="3">Letzte 3 aktive Monate</option><option value="12">Letzte 12 aktive Monate</option><option value="0">Alle Monate</option></select></label><button className="primary" type="submit">Partien importieren</button><label className="refresh-import"><input type="checkbox" checked={refresh} onChange={e=>setRefresh(e.target.checked)}/>Auch gespeicherte Monate neu laden</label></fieldset></form>
      {loading&&<div className="import-progress"><progress value={progress?.done??0} max={progress?.total||1}/><button onClick={()=>abort.current?.abort()}>Import abbrechen</button></div>}{importError&&<p className="import-error" role="alert">{importError}</p>}<p className="small import-message" role="status">{initialLoading?'Lokale Partien laden …':message||'Lade deine Partien, um deine häufigsten Fortsetzungen zu entdecken.'}</p>
    </section>
    <section className="explorer-filters panel" aria-label="Partienfilter"><div className="explorer-source"><h2>{source?`${source} · ${games.length} Partien`:'Dein Partienarchiv'}</h2><span className="muted small">{archives.length?`${archives.length} ${archives.length===1?'Monat':'Monate'} lokal · Stand ${new Date(Math.max(...archives.map(a=>a.fetchedAt))).toLocaleDateString('de')}`:'Noch keine Partien importiert'}</span></div>
      <div className="explorer-filter-fields"><label>Deine Farbe<select value={filters.color} onChange={e=>changeColor(e.target.value as GameFilters['color'])}><option value="w">Mit Weiß</option><option value="b">Mit Schwarz</option><option value="all">Beide Farben</option></select></label><label>Bedenkzeit<select value={filters.timeClass} onChange={e=>setFilters({...filters,timeClass:e.target.value})}><option value="all">Alle Bedenkzeiten</option>{Object.entries(timeNames).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label><label>Wertung<select value={filters.rated} onChange={e=>setFilters({...filters,rated:e.target.value})}><option value="all">Alle Partien</option><option value="rated">Gewertet</option><option value="casual">Ungewertet</option></select></label><label>Von<select value={filters.from} onChange={e=>setFilters({...filters,from:e.target.value})}><option value="">Alle Monate</option>{months.map(month=><option key={month} value={month} disabled={!!filters.to&&month>filters.to}>{month}</option>)}</select></label><label>Bis<select value={filters.to} onChange={e=>setFilters({...filters,to:e.target.value})}><option value="">Alle Monate</option>{months.map(month=><option key={month} value={month} disabled={!!filters.from&&month<filters.from}>{month}</option>)}</select></label></div><p className="small muted">{filtered.length} Partien in der Auswahl{skipped?` · ${skipped} nicht unterstützte oder unlesbare Partien beim Import ausgelassen`:''}. Zeitraumfilter gelten für das Partieende (UTC).</p>
    </section>
    <AnalyticsPanel onTrain={onTrain} games={filtered} filters={filters} openings={openings} onBatch={onBatch} onAdd={onAdd} onOpen={onOpen} onInspect={(moves,at)=>{setPath(moves);setCursor(at);setSelected(null);requestAnimationFrame(()=>document.querySelector('.explorer-board-layout')?.scrollIntoView({behavior:'smooth',block:'start'}));}} onConnect={async()=>{const url=await lichessAuth.authorize(location.origin,{path,cursor,filters});if(url)location.assign(url);}}/>
    <div className="explorer-board-layout"><div className="explorer-board-column"><Board chess={chess} flipped={flipped} setFlipped={setFlipped} selected={selected} setSelected={setSelected} locked={false} path={path} cursor={cursor} onMove={move} onNavigate={navigate} training={false} modeLabel="PARTIENEXPLORER" onInvalid={()=>{setSelected(null);setMessage('Dieser Zug ist nicht legal.');}}/>
      <div className="explorer-current panel"><div className="panel-title"><h2>Aktuelle Zugfolge</h2><button onClick={()=>{setPath([]);setCursor(0);setSelected(null);setAddedId('');}}>Zur Anfangsstellung</button></div><div className="move-list" aria-label="Explorer-Zugfolge">{san.length?san.map((value,i)=><React.Fragment key={i}>{i%2===0&&<span className="move-number">{i/2+1}.</span>}<button className={cursor===i+1?'current-move':''} onClick={()=>navigate(i+1)}>{value}</button></React.Fragment>):<p className="small muted">Wähle rechts eine Fortsetzung oder spiele einen Zug am Brett.</p>}</div></div></div>
      <div className="explorer-details"><ContinuationPanel node={node} games={byId} filters={filters} fen={fen} pending={evaluating} error={indexError} onMove={chooseMove} onConnect={async()=>{const url=await lichessAuth.authorize(location.origin,{path,cursor,filters});if(url)location.assign(url);}}/>
      <section className="panel explorer-add" aria-label="Variante übernehmen"><h2>Ins Eröffnungsrepertoire</h2><p className="small muted">Übernimmt die Zugfolge bis zur aktuellen Brettstellung. Vorhandene Zweige und Namen bleiben erhalten.</p><form onSubmit={e=>{e.preventDefault();void add();}}><label>Zieleröffnung<select value={targetId} onChange={e=>{setTargetId(e.target.value);setAddedId('');}}>{openings.map(opening=><option key={opening.id} value={opening.id}>{opening.name} · {opening.color==='w'?'Weiß':'Schwarz'}</option>)}<option value="new">＋ Neue Eröffnung</option></select></label>{targetId==='new'&&<><label>Name der neuen Eröffnung<input maxLength={120} required value={newName} onChange={e=>setNewName(e.target.value)}/></label><label>Trainingsfarbe<select value={newColor} onChange={e=>setNewColor(e.target.value as Color)}><option value="w">Weiß</option><option value="b">Schwarz</option></select></label></>}<label>Variantenname (optional)<input maxLength={120} value={label} onChange={e=>setLabel(e.target.value)}/></label><button className="primary" disabled={!cursor||saving||(targetId==='new'&&!newName.trim())} type="submit">{saving?'Speichern …':'Sichtbare Variante hinzufügen'}</button></form>{addedId&&<p className="added-variation" role="status">Gespeichert. <button className="text-button" onClick={()=>onOpen(addedId,path.slice(0,cursor))}>Eröffnung öffnen →</button></p>}</section>
      </div>
    </div>
    <section className="panel explorer-games" aria-label="Passende Partien"><div className="panel-title"><h2>Partien in dieser Stellung</h2><span className="pill">{evaluating?'…':node.count}</span></div>{!evaluating&&!indexError&&<>{node.matches.length?<><div className="matching-games">{node.matches.slice(0,shown).map(match=>{const game=byId.get(match.id);if(!game)return null;return <article key={game.id}><div><p><strong>{game.white}</strong> <span className="muted">{game.whiteRating??'–'} ·</span> <strong>{game.black}</strong> <span className="muted">{game.blackRating??'–'}</span></p><span className="small muted">{new Date(game.endTime*1000).toLocaleDateString('de')} · {timeNames[game.timeClass]??game.timeClass} · {game.color==='w'?'Mit Weiß':'Mit Schwarz'}</span></div><span className={`game-result ${game.result}`}>{game.result==='win'?'Sieg':game.result==='draw'?'Remis':'Niederlage'}</span><div className="button-row"><button onClick={()=>{setPath(game.moves);setCursor(match.ply);setSelected(null);setAddedId('');}}>Am Brett ansehen</button><a href={game.url} target="_blank" rel="noreferrer">Chess.com ↗</a></div></article>;})}</div>{shown<node.matches.length&&<button onClick={()=>setShown(shown+20)}>Weitere Partien anzeigen</button>}</>:<p className="small muted">Keine Partie in dieser Stellung.</p>}</>}</section>
    <p className="explorer-credit small muted">Daten: <a href="https://www.chess.com/news/view/published-data-api" target="_blank" rel="noreferrer">Chess.com Published-Data API</a>. Neue Partien können zeitversetzt erscheinen. Die Analyse erfolgt lokal; die optionale Stockfish-Prüfung läuft ausschließlich in deinem Browser.</p>
  </div>;
}

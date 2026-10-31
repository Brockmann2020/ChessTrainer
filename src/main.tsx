import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Square } from 'chess.js';
import { describe, emptyLibrary, exampleLibrary, id, nextMoves, play, position, validateLibrary, type Library, type Line, type Opening, addPath, nodeAt, treeLines } from './tree';
import { loadLibrary, saveLibrary } from './storage';
import './style.css';
import { ThemeToggle } from './ThemeToggle';
import { removeBranch, copyOpening } from './tree';
import { Board } from './Board';
import { sound, moveSound } from './sound';
import { freshGuidance, afterMistake, moreGuidance, freshResults, finishRound, failedLines, type Results, type Guidance } from './training';
import { MoveTree, moveLabel } from './MoveTree';
import { Dashboard } from './Dashboard';
import { GameExplorer } from './GameExplorer';
import {mergeBatch,type Batch} from './analysis';
import {recordLearning} from './analysisStorage';
import { lichessAuth, isBookCallback, cleanBookCallback } from './lichessAuth';
const callbackUrl=new URL(location.href);
const returningFromLichess=isBookCallback(callbackUrl);
if(returningFromLichess){history.replaceState(null,'',cleanBookCallback(callbackUrl));void lichessAuth.complete(callbackUrl);}
import { includeVariation, type VariationTarget } from './explorer';

type Session = Results & { root:string[]; errors: number; hints: number; roundDone: boolean; guidance: Guidance };

function App() {
  const [library, setLibrary] = useState<Library>(emptyLibrary);
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const [openingId, setOpeningId] = useState('');
  const [view,setView]=useState<'dashboard'|'opening'|'explorer'>(returningFromLichess?'explorer':'dashboard');
  const [draft,setDraft]=useState<Opening|null>(null);
  const [menu,setMenu]=useState<{x:number;y:number;path:string[]}|null>(null);
  const [path, setPath] = useState<string[]>([]), [cursor, setCursor] = useState(0);
  const [selected, setSelected] = useState<Square | null>(null), [flipped, setFlipped] = useState(false);
  const [errorSquare,setErrorSquare]=useState<Square|null>(null);
  const [notice, setNotice] = useState(''), [session, setSession] = useState<Session | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [dialog, setDialog] = useState<{label:string; initial:string; text:boolean; confirmLabel?:string; resolve:(value:string|null)=>void}|null>(null);
  const [dialogValue, setDialogValue] = useState('');
  function request(label:string, initial='', text=false, confirmLabel?:string):Promise<string|null> { setDialogValue(initial); return new Promise(resolve=>setDialog({label,initial,text,confirmLabel,resolve})); }
  function answer(value:string|null) { dialog?.resolve(value);setDialog(null); }
  async function confirm(label:string) { return (await request(label))!==null; }
  const savedOpening=library.openings.find(r=>r.id===openingId)??library.openings[0];
  const opening=draft??savedOpening;
  const chess = useMemo(()=>position(path.slice(0,cursor)),[path,cursor]);
  const san = useMemo(()=>describe(path),[path]);
  const currentNode=opening?nodeAt(opening,path.slice(0,cursor)):undefined;
  const isUserTurn = !session || chess.turn()===opening?.color;
  const done = !!session && session.completed.length===session.lines.length;
  const dirty = draft!==null;
  const hintMove=session&&isUserTurn&&!session.roundDone?nextMoves(session.lines.filter(l=>!session.completed.includes(l.id)),path)[0]:undefined;

  useEffect(()=>{ loadLibrary().then(value=>{setLibrary(value);setReady(true);}).catch(()=>{setFailed(true);setReady(true);setNotice('Lokaler Speicher konnte nicht gelesen werden. Bitte Browserberechtigungen prüfen und neu laden.');}); },[]);
  useEffect(()=>{ if(!dirty || session)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty,session]);
  useEffect(()=>{ if(!dialog)return;const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){dialog.resolve(null);setDialog(null);}};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape);},[dialog]);

  useEffect(()=>{
    if(!errorSquare)return;
    const timer=setTimeout(()=>setErrorSquare(null),2000);
    return ()=>clearTimeout(timer);
  },[errorSquare,session?.errors]);
  useEffect(()=>{
    const unlock=()=>{void sound.unlock();};
    window.addEventListener('pointerdown',unlock,{capture:true});window.addEventListener('keydown',unlock,{capture:true});
    return()=>{window.removeEventListener('pointerdown',unlock,{capture:true});window.removeEventListener('keydown',unlock,{capture:true});};
  },[]);
  function illegalMove(){
    setSelected(null);setNotice(session?'Dieser Zug ist nicht legal und zählt nicht als Trainingsfehler.':'Dieser Zug ist nicht legal.');
    if(session)void sound.play('wrong');
  }
  async function revertChanges() {
    if(!dirty||!savedOpening||!await confirm('Alle ungespeicherten Änderungen an dieser Eröffnung verwerfen?'))return;
    const restored:string[]=[];
    for(const move of path){if(!nodeAt(savedOpening,[...restored,move]))break;restored.push(move);}
    setDraft(null);setPath(restored);setCursor(Math.min(cursor,restored.length));setSelected(null);setMenu(null);
    setNotice('Änderungen verworfen. Der zuletzt gespeicherte Stand ist wiederhergestellt.');
  }
  async function commit(next: Library) {
    setBusy(true);
    try { await saveLibrary(next);setLibrary(next);setNotice('Lokal gespeichert.');return true; }
    catch { setNotice('Speichern fehlgeschlagen. Deine Eingabe bleibt am Brett. Bitte Speicherberechtigung prüfen.');return false; }
    finally { setBusy(false); }
  }
  async function discard() { return !dirty || await confirm('Ungespeicherte Änderungen an der Eröffnung verwerfen?'); }
  function reset(moves: string[] = []) {setPath(moves);setCursor(moves.length);setSelected(null);setErrorSquare(null);setSession(null);}
  async function ask(label:string, initial='', allowEmpty=false) {const value=(await request(label,initial,true))?.trim();if(value===undefined||(!allowEmpty&&!value))return null;if(value.length>120){setNotice('Bitte höchstens 120 Zeichen verwenden.');return null;}return value;}

  // Opponent replies and round completion use the same selected repertoire paths.
  useEffect(()=>{
    if(!session || session.roundDone || done || !opening) return;
    const options = nextMoves(session.lines.filter(l=>!session.completed.includes(l.id)),path);
    if(!options.length) {
      const results=finishRound(session,path);
      setSession({...session,...results,roundDone:true});
      void sound.play('complete',.2);
      setNotice(results.completed.length===session.lines.length ? 'Training abgeschlossen. Gut gespielt!' : 'Variante abgeschlossen. Weiter mit der nächsten.');
      return;
    }
    if(chess.turn()===opening.color) return;
    const target = session.lines.find(l=>!session.completed.includes(l.id) && path.every((m,i)=>l.moves[i]===m) && l.moves.length>path.length);
    const move = target?.moves[path.length] ?? options[0];
    const timer=setTimeout(()=>{const after=position([...path,move]);void sound.play(moveSound(after,after.history({verbose:true}).at(-1)!));setPath(p=>[...p,move]);setCursor(c=>c+1);setSelected(null);},450);
    return ()=>clearTimeout(timer);
  },[session,path,chess,opening,done]);

  function mistake(to:Square,message:string) {
    if(!session)return;
    void recordLearning(opening!.color,path,'error').catch(()=>setNotice('Lernstatistik konnte nicht gespeichert werden.'));
    void sound.play('wrong');
    const guidance=afterMistake(session.guidance);
    setSession({...session,mistakePaths:[...session.mistakePaths,[...path]],errors:session.errors+1,hints:session.hints+Math.max(0,guidance.level-session.guidance.level),guidance});
    setErrorSquare(to);setSelected(null);setNotice(message);
  }
  function showHint() {
    if(!session||!isUserTurn||session.roundDone)return;
    void recordLearning(opening!.color,path,'hint').catch(()=>setNotice('Lernstatistik konnte nicht gespeichert werden.'));
    const guidance=moreGuidance(session.guidance);
    setSession({...session,hints:session.hints+(guidance.level>session.guidance.level?1:0),guidance});
    setNotice(guidance.level===1?'Die markierte Figur ist am Zug.':'Der Pfeil zeigt eine gültige Fortsetzung.');
  }
  function move(from:Square,to:Square,promote?:string) {
    try {
      const after=position(path.slice(0,cursor));const made=play(after,from+to+(promote??''));
      if(session && !nextMoves(session.lines.filter(l=>!session.completed.includes(l.id)),path).includes(made.lan)) {
        mistake(to,`${made.san} gehört hier nicht zur Trainingsauswahl. Versuch es noch einmal.`);return;
      }
      if(session)void recordLearning(opening!.color,path,'correct').catch(()=>setNotice('Lernstatistik konnte nicht gespeichert werden.'));
      void sound.play(moveSound(after,made));setErrorSquare(null);if(session)setSession({...session,guidance:freshGuidance()});
      const next=[...path.slice(0,cursor),made.lan];if(!session&&opening){const updated=structuredClone(opening);addPath(updated,next,undefined,false);if(JSON.stringify(updated)!==JSON.stringify(opening))setDraft(updated);}setPath(next);setCursor(next.length);setSelected(null);setNotice(session?'Richtig.':'Fortsetzung ergänzt. Änderungen speichern, um den Baum zu behalten.');
    } catch {illegalMove();}
  }
  function navigate(n:number) {setCursor(Math.max(0,Math.min(path.length,n)));setSelected(null);setMenu(null);}
  function selectPath(moves:string[]) {
    if(!opening)return;
    const full=[...moves];let node=nodeAt(opening,moves);let children=moves.length?(node?.children??[]):opening.children;
    while(children.length){node=children[0];full.push(node.move);children=node.children;}
    setPath(full);setCursor(moves.length);setSelected(null);setMenu(null);
  }
  function context(event:React.MouseEvent,moves:string[]) {
    event.preventDefault();setMenu({x:Math.max(8,Math.min(event.clientX,window.innerWidth-235)),y:Math.max(8,Math.min(event.clientY,window.innerHeight-210)),path:moves});
  }
  function branch(moves:string[]) {setPath(moves);setCursor(moves.length);setSelected(null);setMenu(null);setNotice('Neue Fortsetzung: Spiele jetzt den nächsten Zug. Bestehende Zweige bleiben erhalten.');}
  async function nameBranch(moves:string[]) {
    setMenu(null);if(!opening)return;const node=nodeAt(opening,moves);if(!node)return;
    const name=await ask('Name der Verzweigung (leer = Zugnotation)',node.name??'',true);if(name===null)return;
    const next=structuredClone(opening);const target=nodeAt(next,moves)!;
    if(name)target.name=name;else delete target.name;setDraft(next);setNotice('Name geändert. Bitte Änderungen speichern.');
  }
  async function renameOpening() {
    if(!opening||session||busy||failed||!ready||dialog)return;
    const name=await ask('Eröffnung umbenennen',opening.name);
    if(name===null||name===opening.name)return;
    setDraft({...structuredClone(opening),name});
    setNotice('Name geändert. Bitte Änderungen speichern.');
  }
  async function duplicateOpening() {
    if(!opening||session||busy||failed||!ready||dialog)return;
    const name=await ask(dirty?'Name der Kopie (inklusive ungespeicherter Änderungen)':'Name der Kopie',`${opening.name.slice(0,112)} – Kopie`);
    if(name===null)return;
    const copy=copyOpening(opening,name);
    if(await commit({...library,openings:[...library.openings,copy]})){
      openOpening(copy);setNotice('Kopie lokal gespeichert. Das Original bleibt unverändert.');
    }
  }
  async function deleteBranch(moves:string[]) {
    setMenu(null);if(!opening||session)return;
    const node=moves.length?nodeAt(opening,moves):undefined;
    if(moves.length&&!node)return;
    const label=moves.length?(node?.name??moveLabel(moves)):'Alle Varianten';
    const count=treeLines(opening,moves).length;
    if(await request(`„${label}“ löschen?\n${moves.length?'Dieser Zug und alle Fortsetzungen werden entfernt.':'Der gesamte Variantenbaum dieser Eröffnung wird geleert.'}\nBetroffene Trainingsvarianten: ${count}. Änderungen werden erst beim Speichern übernommen.`,'',false,'Zweig löschen')===null)return;
    const updated=structuredClone(opening);if(!removeBranch(updated,moves))return;if(updated.trainingRoot&&(!nodeAt(updated,updated.trainingRoot)||!treeLines(updated,updated.trainingRoot).some(line=>line.moves.length>updated.trainingRoot!.length)))delete updated.trainingRoot;
    const kept:string[]=[];
    for(const move of path){if(!nodeAt(updated,[...kept,move]))break;kept.push(move);}
    setDraft(updated);setPath(kept);setCursor(Math.min(cursor,kept.length));setSelected(null);setErrorSquare(null);
    setNotice('Zweig entfernt. Änderungen speichern oder verwerfen.');
  }
  async function saveOpening() {
    if(!draft)return;const next=structuredClone(library);const index=next.openings.findIndex(o=>o.id===draft.id);
    if(index<0)return;next.openings[index]=draft;if(await commit(next))setDraft(null);
  }
  async function deleteOpening() {
    if(!opening||session||busy||failed||!ready||dialog)return;
    const target=opening;
    if(await request(`Bist du sicher, dass du „${target.name}“ löschen möchtest?\nDie Eröffnung mit allen Varianten und ungespeicherten Änderungen wird gelöscht.`,'',false,'Eröffnung löschen')===null)return;
    if(await commit({...library,openings:library.openings.filter(o=>o.id!==target.id)})){
      setDraft(null);setOpeningId('');reset();setMenu(null);setView('dashboard');setNotice(`„${target.name}“ gelöscht.`);
    }
  }
  async function createOpening() {
    if(!await discard())return;const name=await ask('Name der Eröffnung');if(!name)return;
    const chosenColor=await request('Trainingsfarbe wählen');if(!chosenColor)return;
    const fresh:Opening={id:id(),name,color:chosenColor==='w'?'w':'b',children:[]};
    if(await commit({...library,openings:[...library.openings,fresh]})){setOpeningId(fresh.id);setDraft(null);reset();setFlipped(fresh.color==='b');setView('opening');}
  }
  async function showDashboard(){
    if(!ready||busy||dialog)return;
    if(session&&!done&&!await confirm('Training beenden und zur Übersicht zurückkehren?'))return;
    if(!await discard())return;
    setDraft(null);reset();setMenu(null);setView('dashboard');setNotice('');
  }
  function openOpening(chosen:Opening,train=false){
    setOpeningId(chosen.id);setDraft(null);reset();setFlipped(chosen.color==='b');setView('opening');setNotice('');
    if(train)void start(treeLines(chosen,chosen.trainingRoot??[]),chosen.color,chosen.trainingRoot??[]);
  }
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){setMenu(null);return;}
      const target=event.target as HTMLElement;
      if(view!=='opening'||event.ctrlKey||event.metaKey||event.altKey||session||busy||dialog||document.querySelector('[role="dialog"]')||target.closest('input,textarea,select,[contenteditable="true"]'))return;
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();setCursor(n=>Math.max(0,Math.min(path.length,n+(event.key==='ArrowLeft'?-1:1))));setSelected(null);setMenu(null);}
    };
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[session,busy,dialog,path.length,view]);
  async function start(lines:Line[],color=opening?.color,root:string[]=opening?.trainingRoot??[]) {
    lines=lines.filter(line=>root.length<line.moves.length&&root.every((m,i)=>line.moves[i]===m));
    if(!lines.length)return;if(dirty){setNotice('Speichere zuerst die Änderungen an dieser Eröffnung.');return;}setPath([...root]);setCursor(root.length);setSelected(null);
    setErrorSquare(null);setMenu(null);setSession({...freshResults(lines),root:[...root],errors:0,hints:0,roundDone:false,guidance:freshGuidance()});setFlipped(color==='b');setNotice('Spiele deine Repertoirezüge.');
  }
  async function importFile(file:File) {
    try {
      if(file.size>5_000_000)throw Error('Die Datei darf höchstens 5 MB groß sein.');
      const value=validateLibrary(JSON.parse(await file.text()));
      if(!await confirm('Den gesamten lokalen Bestand durch diese Sicherung ersetzen? Exportiere deinen bisherigen Bestand bei Bedarf zuerst.'))return;
      if(await commit(value)){setOpeningId('');setDraft(null);reset();}
    }catch(error){setNotice(`Import abgebrochen: ${error instanceof Error?error.message:'Ungültige Datei.'}`);}
  }
  function exportFile() {
    const url=URL.createObjectURL(new Blob([JSON.stringify(library,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='chess-trainer-sicherung.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function addExplorerVariation(moves:string[],target:VariationTarget,label:string){
    const result=includeVariation(library,moves,target,label);
    if(!await commit(result.library))throw Error('Die Variante konnte nicht gespeichert werden. Bitte den lokalen Speicher prüfen.');
    return result.openingId;
  }
  const backupControls=<><div className="button-row"><button disabled={!!session||dirty} onClick={exportFile}>↓ Export</button><button disabled={!!session} onClick={async()=>{if(await discard())input.current?.click();}}>↑ Import</button></div><input ref={input} hidden type="file" accept=".json,application/json" onChange={e=>{const file=e.target.files?.[0];if(file)void importFile(file);e.target.value='';}}/></>;
  return <>
    <header className="topbar"><a className="brand" href="/" onClick={e=>{e.preventDefault();void showDashboard();}}>♞ <span>Chess<span className="brand-light">Trainer</span></span></a><div className="topbar-actions"><span className="local"><i/> Lokal · Privat</span><ThemeToggle/></div></header>
    <main><div className="heading"><div>{view!=='dashboard'?<><button className="back-dashboard" disabled={busy||!!dialog} onClick={showDashboard}>← Alle Eröffnungen</button><div className="opening-heading"><h1>{view==='explorer'?'Deine Partien am Brett':opening?.name??'Neue Eröffnung'}</h1>{view==='opening'&&!session&&opening&&<div className="opening-actions"><button className="opening-action" aria-label="Eröffnung umbenennen" title="Eröffnung umbenennen" disabled={!ready||busy||failed||!!dialog} onClick={renameOpening}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m13 6 5 5"/></svg></button><button className="opening-action" aria-label="Eröffnung kopieren" title="Eröffnung kopieren" disabled={!ready||busy||failed||!!dialog} onClick={duplicateOpening}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/></svg></button><button className="opening-action delete" aria-label="Eröffnung löschen" title="Eröffnung löschen" disabled={!ready||busy||failed||!!dialog} onClick={deleteOpening}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg></button></div>}</div><p className="subheading">{view==='explorer'?'Entdecke häufige Fortsetzungen und ergänze dein Repertoire.':session?'Ein Zug nach dem anderen.':'Entwickle deine Varianten und trainiere deinen Zugbaum.'}</p></>:<><p className="eyebrow">DEIN ZUG. DEIN REPERTOIRE.</p><h1>Aus Varianten wird Routine.</h1><p className="subheading">Deine Eröffnungen. Dein nächster Trainingsschritt.</p></>}</div><span className="version">v0.3.0 · Vorschau</span></div>
    <fieldset disabled={!ready || busy || failed || !!dialog} className={view==='opening'?'workspace':'dashboard-workspace'}>
    {view==='explorer'?<GameExplorer openings={library.openings} onTrain={(id,root)=>{const chosen=library.openings.find(o=>o.id===id);if(chosen){openOpening(chosen);void start(treeLines(chosen,root),chosen.color,root);}}} onBatch={async(batches:Batch[])=>{if(!await commit(mergeBatch(library,batches)))throw Error('Import konnte nicht gespeichert werden.');}} onAdd={addExplorerVariation} onOpen={(id,moves)=>{const chosen=library.openings.find(opening=>opening.id===id);if(chosen){openOpening(chosen);setPath(moves);setCursor(moves.length);}}}/>:view==='dashboard'?<><section className="dashboard-explorer-entry"><div><span className="explorer-entry-icon" aria-hidden="true">♙</span><div><h2>Was spielst du wirklich?</h2><p>Deine Chess.com-Partien als persönlicher Eröffnungsbaum.</p></div></div><button className="primary" onClick={()=>setView('explorer')}>Eigene Partien analysieren →</button></section><Dashboard openings={library.openings} onOpen={chosen=>openOpening(chosen)} onTrain={chosen=>openOpening(chosen,true)} onCreate={createOpening} onExamples={async()=>{await commit(exampleLibrary());}}/><section className="dashboard-backup"><div><h2>Deine Sammlung bleibt bei dir.</h2><p>Auf diesem Gerät gespeichert. Sichere deine Eröffnungen regelmäßig.</p></div>{backupControls}</section><p className="dashboard-status" role="status">{!ready?'Lokalen Speicher laden …':busy?'Speichern …':notice}</p></>:<>
      <aside className="library panel"><div className="panel-title"><h2>Eröffnungen</h2><button className="icon" title="Eröffnung erstellen" disabled={!!session} onClick={createOpening}>＋</button></div>
      {!opening?<div className="empty"><span className="empty-knight">♞</span><h3>Deine erste Eröffnung</h3><p>Eine Eröffnung enthält deine Varianten als gemeinsamen Zugbaum.</p><button className="primary" onClick={createOpening}>Eröffnung erstellen</button><button onClick={async()=>{if(await commit(exampleLibrary())){setDraft(null);reset();}}}>Beispiele laden</button></div>:<>
        <label className="label">ERÖFFNUNG<select disabled={!!session} value={opening.id} onChange={async e=>{const value=e.target.value;if(!await discard())return;setOpeningId(value);setDraft(null);reset();}}>{library.openings.map(o=><option key={o.id} value={o.id}>{draft?.id===o.id?draft.name:o.name} · {o.color==='w'?'Weiß':'Schwarz'}</option>)}</select></label>
        <>{!session?<><div className="section-title"><span>VARIANTENBAUM</span><span>{opening.color==='w'?'Weiß':'Schwarz'}</span></div>
        <p className="small muted">Zweig wählen und weiterspielen. Rechtsklick oder ⋮ für Subvarianten und Namen.</p>
        <button className="root-node" disabled={!!session} onClick={()=>selectPath([])} onContextMenu={e=>!session&&context(e,[])}>⌂ Anfangsstellung</button>
        {!opening.children.length&&<p className="small muted">Spiele die ersten Züge am Brett. Der Variantenbaum wächst mit.</p>}
        <MoveTree nodes={opening.children} selected={path.slice(0,cursor)} onSelect={selectPath} onMenu={context} disabled={!!session}/></>:<div className="training-cover"><h3>Training läuft</h3><p>Der Variantenbaum bleibt während des Trainings verborgen.</p></div>}</>
        <button className="primary train-chapter" disabled={!!session||dirty||!treeLines(opening).length} onClick={()=>start(treeLines(opening))}>▷ Eröffnung trainieren</button>
      </>}
      <div className="backup"><p className="label">DEINE DATEN BLEIBEN HIER</p><p className="small muted">Im Browser gespeichert. Exportiere regelmäßig eine Sicherung.</p>{backupControls}</div>
      </aside>
      <Board key={opening?.id} chess={chess} flipped={flipped} setFlipped={setFlipped} selected={selected} setSelected={setSelected} locked={!ready||busy||failed||!!dialog||!opening||!!(session&&(!isUserTurn||session.roundDone||done))} path={path} cursor={cursor} onMove={move} onNavigate={navigate} training={!!session} errorSquare={errorSquare} hintMove={hintMove} hintLevel={session?.guidance.level??0} onInvalid={illegalMove}/>
      <section className="inspector panel"><div className="panel-title"><h2>{session?'Dein Training':'Am Brett'}</h2><span className="pill">{session?'Drill':'Editor'}</span></div>
      <h3>{session?(done?'Training abgeschlossen':session.roundDone?'Variante geschafft':'Erinnerst du dich?'):(currentNode?.name??(cursor?moveLabel(path.slice(0,cursor)):opening?.name??'Neue Eröffnung'))}</h3><p className="muted small">{session?(done?'Hier siehst du das Ergebnis dieses Durchlaufs.':'Spiele die Züge aus deiner Auswahl. Andere Fortsetzungen zählen hier als Fehler.'):'Jeder Zug kann eine neue Fortsetzung haben. Wähle eine Stellung im Baum oder per Rechtsklick auf einen Zug.'}</p>
      <div className="move-list" aria-label="Zugfolge">{san.length===0?<p className="muted small">Die Zugfolge beginnt mit deinem ersten Zug.</p>:san.map((s,i)=><React.Fragment key={i}>{i%2===0&&<span className="move-number">{Math.floor(i/2)+1}.</span>}<button disabled={!!session} onContextMenu={e=>!session&&context(e,path.slice(0,i+1))} className={cursor===i+1?'current-move':''} onClick={()=>{setCursor(i+1);setSelected(null);}}>{s}</button></React.Fragment>)}</div>
      {session ? <><div className="stats"><div><strong>{session.completed.length}/{session.lines.length}</strong><span>Varianten</span></div><div><strong>{session.errors}</strong><span>Fehler</span></div><div><strong>{session.hints}</strong><span>Hinweise</span></div></div>
      {done&&<section className="training-result" aria-label="Trainingsergebnis"><p className="result-label">FEHLERLOS BEARBEITET</p><p className="result-count"><strong>{session.completed.length-session.failed.length}</strong> / {session.lines.length}</p><p>{session.failed.length?`${session.failed.length} ${session.failed.length===1?'Variante mit mindestens einem Fehlzug.':'Varianten mit mindestens einem Fehlzug.'}`:'Alle Varianten ohne Fehlzug. Gut gespielt!'}</p><p className="result-explanation">Hinweise zählen nicht als Fehler.</p></section>}
      {done&&session.failed.length>0&&<button className="primary" onClick={()=>start(failedLines(session),opening?.color,session.root)}>↻ Fehlerhafte Varianten wiederholen ({session.failed.length})</button>}
      {!session.roundDone&&<button disabled={!isUserTurn||session.guidance.level===2} onClick={showHint}>{session.guidance.level===0?'Hinweis: Figur':session.guidance.level===1?'Hinweis: Zugpfeil':'Zugpfeil eingeblendet'}</button>}
      {session.roundDone&&!done&&<button className="primary" onClick={()=>{setPath([...session.root]);setCursor(session.root.length);setSelected(null);setErrorSquare(null);setSession({...session,mistakePaths:[],roundDone:false,guidance:freshGuidance()});setNotice('Nächste Variante.');}}>Nächste Variante →</button>}
      <button onClick={async()=>{if(!session.roundDone&&!await confirm('Training beenden?'))return;reset();setNotice('Zurück im Editor.');}}>{done?'Zurück zum Editor':'Training beenden'}</button>{done&&<button className="text-button" onClick={showDashboard}>Alle Eröffnungen</button>}</> : <><button className="primary" disabled={!dirty} onClick={saveOpening}>{dirty?'Änderungen speichern':'Alles gespeichert'}</button><button disabled={!dirty} onClick={revertChanges}>Änderungen verwerfen</button><button disabled={!opening||dirty||!cursor||!treeLines(opening,path.slice(0,cursor)).length} onClick={()=>opening&&start(treeLines(opening,path.slice(0,cursor)),opening.color,path.slice(0,cursor))}>▷ Ab hier trainieren</button><button className="text-button" disabled={!opening} onClick={()=>branch(path.slice(0,cursor))}>＋ Neue Subvariante ab hier</button></>}
      <div className="feedback" role="status" aria-live="polite">{!ready?'Lokalen Speicher laden …':busy?'Speichern …':notice||'Bereit für deinen nächsten Zug.'}</div>
      </section>
    </>}
    </fieldset>
    {failed&&<p role="alert">Der lokale Speicher ist nicht verfügbar. Es werden keine Daten überschrieben.</p>}
    <footer>Für deine nächste Partie. <a className="asset-credit" href="/pieces/ATTRIBUTION.txt" target="_blank" rel="noreferrer">Figuren: Cburnett · Wikimedia · CC BY-SA 3.0</a><span>Keine Cloud. Kein Konto. Dein Repertoire.</span></footer></main>
    {menu&&<div className="context-backdrop" onClick={()=>setMenu(null)} onContextMenu={e=>{e.preventDefault();setMenu(null);}}><div role="menu" className="context-menu" style={{left:menu.x,top:menu.y}} onClick={e=>e.stopPropagation()}><p>{menu.path.length?moveLabel(menu.path):'Anfangsstellung'}</p><button role="menuitem" onClick={()=>branch(menu.path)}>＋ Neue Subvariante</button>{menu.path.length>0&&<><button role="menuitem" onClick={()=>branch(menu.path.slice(0,-1))}>Alternative zu diesem Zug</button><button role="menuitem" onClick={()=>nameBranch(menu.path)}>Verzweigung benennen</button></>}<button role="menuitem" className="delete" onClick={()=>deleteBranch(menu.path)}>{menu.path.length?'Ab diesem Zug löschen':'Alle Varianten löschen'}</button></div></div>}
    {dialog&&<div className="modal-backdrop"><form className="modal" role="dialog" aria-modal="true" aria-label={dialog.label} onSubmit={e=>{e.preventDefault();if(!dialog.text||dialogValue.trim()||dialog.label==='Name der Verzweigung (leer = Zugnotation)')answer(dialog.text?dialogValue:'yes');}}><h2>{dialog.label}</h2>{dialog.text&&<input aria-label="Name" autoFocus maxLength={120} value={dialogValue} onChange={e=>setDialogValue(e.target.value)}/>}<div className="button-row"><button type="button" autoFocus={!!dialog.confirmLabel} onClick={()=>answer(null)}>Abbrechen</button>{dialog.label==='Trainingsfarbe wählen'&&<><button type="button" onClick={()=>answer('w')}>Weiß</button><button type="button" onClick={()=>answer('b')}>Schwarz</button></>}<button hidden={dialog.label==='Trainingsfarbe wählen'} autoFocus={!dialog.text&&!dialog.confirmLabel} className={dialog.confirmLabel?'danger-confirm':'primary'} type="submit">{dialog.confirmLabel??(dialog.text?'Speichern':'OK')}</button></div></form></div>}
  </>;
}
createRoot(document.getElementById('root')!).render(<App/>);

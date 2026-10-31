import {it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {analyzeGames,mergeBatch,rate,points,practicalAdvantage,wilson,repertoireMoves,type Catalog} from './analysis';
import {positionKey,includeVariation,type Game} from './explorer';
import {validateLibrary,treeLines,type Library} from './tree';
import {parseEngineLine,searchCommand} from './engine';
function game(id:string,moves:string[]):Game{return {id,url:id,white:'Me',black:'You',whiteRating:1500,blackRating:1500,endTime:1700000000,timeClass:'rapid',rated:true,color:'w',result:'win',moves};}
const empty:Catalog={revision:'test',rows:[]};
it('zählt importierte Dubletten nicht doppelt und lässt seltene Fortsetzungen aus',()=>{
  const games=[game('a',['e2e4','e7e5','g1f3']),game('b',['e2e4','e7e5','f1c4'])];
  const a=analyzeGames([...games,games[0]],empty,2,10,0);
  expect(a.games).toBe(2);expect(a.groups[0].paths).toEqual([{moves:['e2e4','e7e5'],count:2,name:undefined}]);
  expect(a.positions.find(p=>p.path.length===0)?.count).toBe(2);
});
it('führt Zugumstellungen für Statistiken zusammen und erkennt benannte Familien',()=>{
  const first=['e2e4','e7e5','g1f3','b8c6'],other=['e2e4','b8c6','g1f3','e7e5'];
  const c=new Chess();first.forEach(m=>c.move(m));
  const catalog:Catalog={revision:'x',rows:[{name:'Open Game: Test',eco:'C00',fen:positionKey(c.fen()),moves:first}]};
  const a=analyzeGames([game('a',[...first,'f1c4']),game('b',[...other,'f1c4'])],catalog,1,8,0);
  expect(a.groups[0].name).toBe('Open Game');expect(a.groups[0].count).toBe(2);
  const node=a.positions.find(p=>positionKey(p.fen)===positionKey(c.fen()))!;
  expect(node.count).toBe(2);expect(node.moves[0].count).toBe(2);
});
it('erhält eigene Zweignamen beim bestätigten Zusammenführen und ändert das Original nicht',()=>{
  const library:Library={version:2,openings:[{id:'o',name:'Mein Name',color:'w',children:[{id:'n',move:'e2e4',name:'Eigener Zweig',terminal:true,children:[]}]}]};
  const before=structuredClone(library),group={key:'x',name:'X',color:'w' as const,count:2,paths:[{moves:['e2e4'],count:2,name:'Automatischer Name'},{moves:['e2e4','e7e5'],count:2}]};
  const merged=mergeBatch(library,[{group,name:'X',targetId:'o'}]);expect(library).toEqual(before);expect(merged.openings[0].children[0].name).toBe('Eigener Zweig');expect(treeLines(merged.openings[0])).toHaveLength(2);expect(()=>validateLibrary(merged)).not.toThrow();
  expect(()=>mergeBatch(library,[{group:{...group,color:'b'},name:'X',targetId:'o'}])).toThrow();
});
it('trennt Gewinnrate und Punktequote und verhindert scheinbare Vorteile bei kleinen Stichproben',()=>{
  expect(rate({win:1,draw:2,loss:1})).toBe(.25);expect(points({win:1,draw:2,loss:1})).toBe(.5);expect(rate({win:0,draw:0,loss:0})).toBeNull();
  expect(practicalAdvantage({win:9,draw:0,loss:1},{win:4,draw:0,loss:6},100,.05,10000)).toBe(false);
  expect(practicalAdvantage({win:70000,draw:0,loss:30000},{win:40000,draw:0,loss:60000},100,.05,10000)).toBe(true);
  expect(wilson(0,0)).toEqual([0,1]);expect(wilson(50,100)[0]).toBeCloseTo(.404,2);
});
it('lehnt ungültige Grenzen ab und kann ein schwarzes Anfangsfragment nicht als Training importieren',()=>{
  expect(()=>analyzeGames([],empty,0,10,0)).toThrow();expect(()=>analyzeGames([],empty,1,10,NaN)).toThrow();
  expect(analyzeGames([{...game('b',['e2e4']),color:'b'}],empty,1,10,0).groups).toEqual([]);
});
it('liest nur legale exakte Enginevarianten und bewahrt Mattinformationen',()=>{
  const fen=new Chess().fen();expect(parseEngineLine('info depth 12 multipv 1 score cp 23 pv e2e4 e7e5',fen)?.line.cp).toBe(23);
  expect(parseEngineLine('info depth 12 score mate 3 pv e2e4',fen)?.line.mate).toBe(3);
  expect(parseEngineLine('info depth 12 score cp 20 lowerbound pv e2e4',fen)).toBeNull();
  expect(parseEngineLine('info depth 12 score cp 20 pv e2e9',fen)).toBeNull();
});
it('setzt Zeitgrenzen vor searchmoves, damit die Einschränkung den Zeitparameter nicht verschluckt',()=>{
  expect(searchCommand(1500,'f1c4')).toBe('go movetime 1500 searchmoves f1c4');
});
it('speichert den Trainingsbeginn für bestätigte Empfehlungen und erhält ihn in Sicherungen',()=>{
  const moves=['e2e4','e7e5','g1f3'],root=['e2e4','e7e5'];
  const result=includeVariation({version:2,openings:[]},moves,{name:'Empfehlung',color:'w',trainingRoot:root});
  root.push('b1c3');const restored=validateLibrary(JSON.parse(JSON.stringify(result.library)));
  expect(restored.openings[0].trainingRoot).toEqual(['e2e4','e7e5']);
  expect(()=>includeVariation({version:2,openings:[]},moves,{name:'Falsch',color:'w',trainingRoot:['d2d4']})).toThrow();
});
it('erkennt Repertoireabdeckung auch über eine andere Zugfolge, getrennt nach Trainingsfarbe',()=>{
  const result=includeVariation({version:2,openings:[]},['e2e4','b8c6','g1f3','e7e5','f1c4'],{name:'Test',color:'w'});
  const c=new Chess();['e2e4','e7e5','g1f3','b8c6'].forEach(m=>c.move(m));
  expect([...repertoireMoves(result.library.openings,'w',c.fen())]).toEqual(['f1c4']);
  expect([...repertoireMoves(result.library.openings,'b',c.fen())]).toEqual([]);
});

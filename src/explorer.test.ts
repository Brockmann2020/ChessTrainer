import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { buildIndex, filterGames, gameUrl, includeVariation, parseGames, positionKey, queryIndex, uniqueGames, type Archive, type Game } from './explorer';
import { addPath, nodeAt, position, type Library } from './tree';
function game(id:string,moves:string[],result:Game['result']='win'):Game{
  const chess=new Chess();const uci=moves.map(move=>chess.move(move).lan);
  return {id,url:`https://www.chess.com/game/live/${id}`,white:'Tester',black:'Other',whiteRating:1200,blackRating:1300,endTime:Date.UTC(2026,8,15)/1000,timeClass:'rapid',rated:true,color:'w',result,moves:uci};
}
function raw(pgn:string,overrides:Record<string,unknown>={}){return {url:'https://www.chess.com/game/live/123',white:{username:'Tester',rating:1200},black:{username:'Other',rating:1300},pgn,rules:'chess',time_class:'rapid',rated:true,end_time:1700000000,...overrides};}
describe('Chess.com-Import',()=>{
  it('liest PGNs mit Uhrkommentaren, normalisiert URLs und ordnet Ergebnisse aus Nutzersicht zu',()=>{
    const pgn='[Result "0-1"]\n\n1. e4 {[%clk 0:10:00]} e5 2. Nf3 Nc6 0-1';
    const parsed=parseGames([raw(pgn)],'TESTER');
    expect(parsed.skipped).toBe(0);expect(parsed.games[0].result).toBe('loss');expect(parsed.games[0].moves).toEqual(['e2e4','e7e5','g1f3','b8c6']);
    expect(parseGames([raw(pgn)],'other').games[0]).toMatchObject({color:'b',result:'win'});
    expect(gameUrl('https://www.chess.com/live/game/123?foo=bar')).toBe(parsed.games[0].url);
  });
  it('überspringt laufende Partien, Varianten, fremde Profile, ungültige URLs und Startstellungen',()=>{
    const pgn='[Result "1-0"]\n\n1. e4 e5 1-0';
    const custom='[SetUp "1"]\n[FEN "7k/8/8/8/8/8/8/K7 w - - 0 1"]\n[Result "1/2-1/2"]\n\n1. Kb1 1/2-1/2';
    const parsed=parseGames([raw(pgn,{rules:'chess960'}),raw('1. e4 *'),raw(pgn,{url:'https://evil.example/game/live/123'}),raw(custom),null], 'tester');
    expect(parsed.games).toEqual([]);expect(parsed.skipped).toBe(5);expect(parseGames([raw(pgn)],'not-a-player').skipped).toBe(1);
  });
  it('dedupliziert Folgeimporte und kann einen Monat durch seinen neuen Stand ersetzen',()=>{
    const a=game('1',['e4','e5']);const b=game('2',['d4','d5'],'draw');
    const archive=(games:Game[],fetchedAt:number):Archive=>({username:'tester',month:'2026-09',fetchedAt,games,skipped:0});
    const merged=uniqueGames([archive([a,b],1),archive([{...a,result:'loss'}],2)]);
    expect(merged).toHaveLength(2);expect(merged.find(g=>g.id==='1')?.result).toBe('loss');
  });
  it('filtert Farbe, Bedenkzeit, Wertung und Monatsgrenzen nach UTC',()=>{
    const a=game('1',['e4','e5']);const b={...game('2',['d4','d5']),color:'b' as const,timeClass:'blitz',rated:false};
    const filters={color:'all' as const,timeClass:'all',rated:'all',from:'2026-09',to:'2026-09'};
    expect(filterGames([a,b],filters)).toHaveLength(2);
    expect(filterGames([a,b],{...filters,color:'b',timeClass:'blitz',rated:'casual'})).toEqual([b]);
    expect(filterGames([a,b],{...filters,to:'2026-08'})).toEqual([]);
  });
});
describe('Persönlicher Stellungsgraph',()=>{
  it('führt Zugumstellungen zusammen und zählt Gewinne, Remis und Verluste korrekt',()=>{
    const a=game('1',['Nf3','Nf6','g3','g6','Bg2']);const b=game('2',['g3','g6','Nf3','Nf6','d3'],'draw');
    const c=game('3',['Nf3','Nf6','g3','g6','Bg2'],'loss');
    const index=buildIndex([a,b,c]),node=queryIndex(index,position(a.moves.slice(0,4)).fen());
    expect(node).toMatchObject({count:3,win:1,draw:1,loss:1});
    expect(node.moves.map(move=>[move.san,move.count])).toEqual([['Bg2',2],['d3',1]]);
    expect(node.matches).toEqual([{id:'1',ply:4},{id:'2',ply:4},{id:'3',ply:4}]);
  });
  it('zählt wiederholte Stellungen je Partie nur einmal und nutzt die erste Fortsetzung',()=>{
    const a=game('1',['Nf3','Nf6','Ng1','Ng8','d4']);const node=queryIndex(buildIndex([a]),new Chess().fen());
    expect(node.count).toBe(1);expect(node.moves.map(move=>move.san)).toEqual(['Nf3']);expect(node.matches).toEqual([{id:'1',ply:0}]);
  });
  it('behält Zugrecht, Rochaderechte und en-passant-Feld im Stellungsschlüssel',()=>{
    const fen=new Chess().fen();expect(positionKey(fen)).toBe(positionKey(fen.replace('0 1','15 22')));
    expect(positionKey(fen)).not.toBe(positionKey(fen.replace(' w ',' b ')));
    expect(positionKey(fen)).not.toBe(positionKey(fen.replace('KQkq','-')));
    const ep=position(['e2e4','a7a6','e4e5','d7d5']).fen();expect(ep).toContain(' d6 ');
    expect(positionKey(ep)).not.toBe(positionKey(ep.replace(' d6 ',' - ')));
    expect(queryIndex(buildIndex([]),fen).count).toBe(0);
  });
});
describe('Übernahme ins Repertoire',()=>{
  it('ergänzt die aktuelle Zugfolge ohne vorhandene Zweige, IDs oder Namen zu ersetzen',()=>{
    const library:Library={version:2,openings:[{id:'opening',name:'Weiß',color:'w',children:[]}]};
    addPath(library.openings[0],['e2e4','e7e5'],'Offenes Spiel');const old=nodeAt(library.openings[0],['e2e4','e7e5'])!;
    const copy=includeVariation(library,['e2e4','c7c5'],{openingId:'opening'},'Sizilianisch');
    expect(library.openings[0].children[0].children).toHaveLength(1);expect(copy.library.openings[0].children[0].children).toHaveLength(2);
    expect(nodeAt(copy.library.openings[0],['e2e4','e7e5'])).toEqual(old);
    const again=includeVariation(copy.library,['e2e4','c7c5'],{openingId:'opening'},'Neuer Name');
    expect(nodeAt(again.library.openings[0],['e2e4','c7c5'])?.name).toBe('Sizilianisch');
  });
  it('legt eine neue Eröffnung an und weist leere oder unbrauchbare Zugfolgen ab',()=>{
    const library:Library={version:2,openings:[]};
    const copy=includeVariation(library,['e2e4','c7c5'],{name:'Sizilianisch',color:'b'});
    expect(copy.library.openings[0]).toMatchObject({name:'Sizilianisch',color:'b'});expect(library.openings).toEqual([]);
    expect(()=>includeVariation(library,[],{name:'Leer',color:'w'})).toThrow();
    expect(()=>includeVariation(library,['e2e4'],{name:'Schwarz',color:'b'})).toThrow();
    expect(()=>includeVariation(library,['e2e8'],{name:'Illegal',color:'w'})).toThrow();
  });
});

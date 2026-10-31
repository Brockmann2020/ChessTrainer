import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { position, play, nextMoves, finishedLines, validateLibrary, type Line } from './domain';
describe('Schachregeln und Varianten', () => {
  it('weist illegale Züge ohne Stellungsänderung zurück', () => { const c = new Chess(); const fen = c.fen(); expect(() => play(c, 'e2e5')).toThrow(); expect(c.fen()).toBe(fen); });
  it('führt Rochade, en passant und Unterverwandlung aus', () => {
    const c = position(['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1']); expect(c.get('f1')?.type).toBe('r');
    const ep = position(['e2e4','a7a6','e4e5','d7d5','e5d6']); expect(ep.get('d5')).toBeUndefined(); expect(ep.get('d6')?.type).toBe('p');
    const p = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1'); play(p, 'a7a8n'); expect(p.get('a8')?.type).toBe('n');
  });
  it('begrenzt gültige Antworten auf den ausgewählten Pfad', () => {
    const lines: Line[] = [{id:'1', name:'A', moves:['e2e4','e7e5']},{id:'2',name:'B',moves:['d2d4','d7d5']},{id:'3',name:'C',moves:['e2e4']}];
    expect(nextMoves(lines, [])).toEqual(['e2e4','d2d4']); expect(nextMoves(lines, ['e2e4'])).toEqual(['e7e5']);
    expect(finishedLines(lines, ['e2e4','e7e5']).map(l=>l.id)).toEqual(['1','3']);
    expect(nextMoves(lines, ['c2c4'])).toEqual([]);
  });
  it('validiert Sicherungen vollständig, inklusive IDs und Legalität', () => {
    const lib = {version:1, repertoires:[{id:'r',name:'Weiß',color:'w',chapters:[{id:'c',name:'Kapitel',lines:[{id:'l',name:'Linie',moves:['e2e4']}]}]}]};
    expect(validateLibrary(lib)).toEqual(lib);
    const broken = structuredClone(lib); broken.repertoires[0].chapters[0].lines[0].moves = ['e2e5']; expect(()=>validateLibrary(broken)).toThrow();
    broken.repertoires[0].chapters[0].lines[0].moves = ['e2e4']; broken.repertoires[0].chapters[0].id='r'; expect(()=>validateLibrary(broken)).toThrow();
    expect(()=>validateLibrary({version:2,repertoires:[]})).toThrow();
  });
});

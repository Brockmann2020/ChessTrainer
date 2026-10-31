import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { position, play } from './domain';
import { moveSound, soundFiles } from './sound';
describe('Zugklänge',()=>{
  it('nutzt für Matt den Schachklang und für Trainingsabschluss einen eigenen Klang',()=>{
    expect(soundFiles.checkmate).toBe(soundFiles.check);
    expect(soundFiles.complete).not.toBe(soundFiles.checkmate);
    expect(soundFiles.wrong).toBe('/sounds/normalized/wrong.wav?v=3');
  });
  it('unterscheidet normalen Zug, Schlagzug und en passant',()=>{
    const c=new Chess();expect(moveSound(c,play(c,'e2e4'))).toBe('move');
    play(c,'d7d5');expect(moveSound(c,play(c,'e4d5'))).toBe('capture');
    const ep=position(['e2e4','a7a6','e4e5','d7d5']);expect(moveSound(ep,play(ep,'e5d6'))).toBe('capture');
  });
  it('gibt Schach Vorrang vor dem Schlaggeräusch',()=>{
    const c=new Chess('k7/r7/8/8/8/8/8/R6K w - - 0 1');
    const move=play(c,'a1a7');expect(move.captured).toBe('r');expect(moveSound(c,move)).toBe('check');
  });
  it('gibt Matt Vorrang vor Schach',()=>{
    const c=position(['f2f3','e7e5','g2g4']);expect(moveSound(c,play(c,'d8h4'))).toBe('checkmate');
  });
});

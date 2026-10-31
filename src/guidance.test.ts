import { describe, expect, it } from 'vitest';
import { afterMistake, freshGuidance, moreGuidance } from './training';
describe('Hinweise pro Trainingsstellung',()=>{
  it('markiert nach drei Fehlversuchen die Figur und nach fünf den Zug',()=>{
    let state=freshGuidance();
    for(let i=1;i<=6;i++) {state=afterMistake(state);expect(state.level).toBe(i>=5?2:i>=3?1:0);expect(state.mistakes).toBe(i);}
  });
  it('eskaliert manuell genau zweimal und stuft nach Fehlern nicht zurück',()=>{
    let state=moreGuidance(freshGuidance());expect(state.level).toBe(1);
    state=moreGuidance(state);expect(state.level).toBe(2);
    expect(moreGuidance(state)).toEqual(state);expect(afterMistake(state).level).toBe(2);
    expect(freshGuidance()).toEqual({level:0,mistakes:0});
  });
  it('zählt für die automatische zweite Stufe auch nach manuellem Hinweis weiter',()=>{
    let state=moreGuidance(freshGuidance());for(let i=0;i<4;i++)state=afterMistake(state);
    expect(state.level).toBe(1);expect(afterMistake(state).level).toBe(2);
  });
});

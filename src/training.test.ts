import { describe, expect, it } from 'vitest';
import { failedLines, finishRound, freshResults } from './training';
const lines=[
  {id:'short',name:'Anfang',moves:['e2e4']},
  {id:'a',name:'Italienisch',moves:['e2e4','e7e5','g1f3']},
  {id:'b',name:'Sizilianisch',moves:['e2e4','c7c5','g1f3']},
];
describe('Fehlerlose Varianten und Wiederholung',()=>{
  it('zählt abgeschlossene Pfade ohne Fehlzug als fehlerlos',()=>{
    const result=finishRound(freshResults(lines),lines[1].moves);
    expect(result.completed).toEqual(['short','a']);expect(result.failed).toEqual([]);
  });
  it('ordnet Fehler am gemeinsamen Anfang nur den tatsächlich gespielten Varianten zu',()=>{
    let result=finishRound({...freshResults(lines),mistakePaths:[[]]},lines[1].moves);
    expect(result.failed).toEqual(['short','a']);
    result=finishRound({...result,mistakePaths:[]},lines[2].moves);
    expect(result.completed).toEqual(['short','a','b']);expect(result.failed).toEqual(['short','a']);
    expect(failedLines(result).map(line=>line.id)).toEqual(['short','a']);
  });
  it('wertet ein bereits erreichtes kürzeres Variantenende nicht wegen eines späteren Fehlers ab',()=>{
    const result=finishRound({...freshResults(lines),mistakePaths:[['e2e4','e7e5']]},lines[1].moves);
    expect(result.failed).toEqual(['a']);
    expect(finishRound(result,lines[1].moves).failed).toEqual(['a']);
  });
  it('beginnt die Wiederholung nur mit fehlerhaften Varianten und frischen Ergebnissen',()=>{
    const result=finishRound({...freshResults(lines),mistakePaths:[['e2e4']]},lines[1].moves);
    const retry=freshResults(failedLines(result));
    expect(retry.lines.map(line=>line.id)).toEqual(['a']);
    expect(retry.completed).toEqual([]);expect(retry.failed).toEqual([]);expect(retry.mistakePaths).toEqual([]);
    expect(finishRound(retry,lines[1].moves).failed).toEqual([]);
  });
});

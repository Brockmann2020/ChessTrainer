import { finishedLines, prefix, type Line } from './domain';

export type Results = { lines: Line[]; completed: string[]; failed: string[]; mistakePaths: string[][] };
export function freshResults(lines: Line[]): Results {
  return {lines:structuredClone(lines),completed:[],failed:[],mistakePaths:[]};
}
/** Attribute a round's mistakes only to the paths actually completed in that round. */
export function finishRound(results: Results, path: string[]): Results {
  const finished=finishedLines(results.lines,path).filter(line=>!results.completed.includes(line.id));
  const failed=finished.filter(line=>results.mistakePaths.some(at=>at.length<line.moves.length&&prefix(at,line.moves)));
  return {...results,completed:[...results.completed,...finished.map(line=>line.id)],failed:[...results.failed,...failed.map(line=>line.id)]};
}
export function failedLines(results: Results): Line[] {
  return results.lines.filter(line=>results.failed.includes(line.id));
}

export type Guidance = { mistakes: number; level: 0 | 1 | 2 };
export const freshGuidance = (): Guidance => ({mistakes:0,level:0});
export function afterMistake(current: Guidance): Guidance {
  const mistakes=current.mistakes+1;
  return {mistakes,level:Math.max(current.level,mistakes>=5?2:mistakes>=3?1:0) as Guidance['level']};
}
export function moreGuidance(current: Guidance): Guidance {
  return {...current,level:Math.min(2,current.level+1) as Guidance['level']};
}

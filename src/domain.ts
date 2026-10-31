import { Chess, type Color } from 'chess.js';
export type Line = { id: string; name: string; moves: string[] };
export type Chapter = { id: string; name: string; lines: Line[] };
export type Repertoire = { id: string; name: string; color: Color; chapters: Chapter[] };
export type Library = { version: 1; repertoires: Repertoire[] };
export const emptyLibrary = (): Library => ({ version: 1, repertoires: [] });
export const id = () => crypto.randomUUID();
export function position(moves: string[]) {
  const chess = new Chess();
  for (const move of moves) chess.move(move);
  return chess;
}
export function play(chess: Chess, uci: string) {
  return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
}
export function prefix(a: string[], b: string[]) { return a.length <= b.length && a.every((m, i) => b[i] === m); }
export function nextMoves(lines: Line[], path: string[]) {
  return [...new Set(lines.filter(l => prefix(path, l.moves) && l.moves.length > path.length).map(l => l.moves[path.length]))];
}
export function finishedLines(lines: Line[], path: string[]) { return lines.filter(l => prefix(l.moves, path)); }
export function describe(moves: string[]) { return position(moves).history(); }
export function validateLibrary(value: unknown): Library {
  const ids = new Set<string>();
  function key(v: unknown) { if (typeof v !== 'string' || !v.trim() || v.length > 200 || ids.has(v)) throw Error('Ungültige oder doppelte ID.'); ids.add(v); }
  function name(v: unknown) { if (typeof v !== 'string' || !v.trim() || v.length > 120) throw Error('Namen müssen 1–120 Zeichen haben.'); }
  function object(v: unknown): asserts v is Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('Ungültiges Sicherungsformat.'); }
  object(value);
  if (value.version !== 1 || !Array.isArray(value.repertoires) || value.repertoires.length > 200) throw Error('Unbekanntes Sicherungsformat.');
  for (const r of value.repertoires) {
    object(r); key(r.id); name(r.name);
    if (!['w', 'b'].includes(r.color as string) || !Array.isArray(r.chapters) || r.chapters.length > 500) throw Error('Ungültiges Repertoire.');
    for (const c of r.chapters) {
      object(c); key(c.id); name(c.name);
      if (!Array.isArray(c.lines) || c.lines.length > 2000) throw Error('Ungültiges Kapitel.');
      for (const l of c.lines) {
        object(l); key(l.id); name(l.name);
        if (!Array.isArray(l.moves) || l.moves.length < (r.color === 'b' ? 2 : 1) || l.moves.length > 400 || l.moves.some(m => typeof m !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))) throw Error('Ungültige Zugfolge.');
        position(l.moves as string[]);
      }
    }
  }
  return structuredClone(value) as Library;
}
export function exampleLibrary(): Library {
  const line = (name: string, san: string[]): Line => { const c = new Chess(); return { id: id(), name, moves: san.map(s => c.move(s).lan) }; };
  return { version: 1, repertoires: [{ id: id(), name: 'Mein erstes Repertoire', color: 'w', chapters: [{ id: id(), name: 'Italienisch', lines: [line('Klassisch', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3']), line('Zweispringerspiel', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3'])] }] }] };
}

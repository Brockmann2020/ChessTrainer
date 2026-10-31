import { describe, expect, it, vi } from 'vitest';
import { availableMonths, monthlyGames } from './chesscom';
import { importGames } from './importGames';
import { type Archive } from './explorer';
const signal=()=>new AbortController().signal;
const archiveList={archives:['https://api.chess.com/pub/player/tester/games/2026/08','https://api.chess.com/pub/player/tester/games/2026/09']};
describe('Archivabruf',()=>{
  it('normalisiert Benutzernamen und akzeptiert nur eigene Chess.com-Archivpfade',async()=>{
    const fetcher=vi.fn(async(_url:string,_signal:AbortSignal)=>archiveList);
    expect(await availableMonths(' TESTER ',signal(),fetcher)).toEqual(['2026-08','2026-09']);
    expect(fetcher.mock.calls[0][0]).toBe('https://api.chess.com/pub/player/tester/games/archives');
    await expect(availableMonths('tester',signal(),async()=>({archives:['https://evil.example/games/2026/09']}))).rejects.toThrow();
    await expect(monthlyGames('tester','2026-99',signal(),fetcher)).rejects.toThrow();
    await expect(monthlyGames('tester','2026-09',signal(),async()=>({games:'bad'}))).rejects.toThrow();
  });
  it('lädt Monate seriell, speichert einzeln und überspringt frische Cache-Einträge',async()=>{
    const fetched:string[]=[],saved:Archive[]=[];let inFlight=0;
    const fetcher=async(url:string)=>{expect(inFlight).toBe(0);inFlight++;await Promise.resolve();inFlight--;fetched.push(url);return url.endsWith('archives')?archiveList:{games:[]};};
    const cached:Archive={username:'tester',month:'2026-09',fetchedAt:Date.now(),games:[],skipped:0};
    const io={read:async()=>[cached],write:async(archive:Archive)=>{saved.push(archive);},parse:async()=>({games:[],skipped:0}),progress:vi.fn(),fetcher};
    const result=await importGames('tester',0,false,signal(),io);
    expect(fetched).toHaveLength(2);expect(fetched[1]).toContain('2026/08');expect(saved.map(a=>a.month)).toEqual(['2026-08']);expect(result.cached).toBe(1);
    fetched.length=0;saved.length=0;
    await importGames('tester',1,true,signal(),io);expect(fetched).toHaveLength(2);expect(saved[0].month).toBe('2026-09');
  });
  it('behält bereits gespeicherte Monate bei Abbruch und lädt keine weiteren',async()=>{
    const controller=new AbortController(),saved:Archive[]=[];const fetcher=async(url:string)=>url.endsWith('archives')?archiveList:{games:[]};
    await expect(importGames('tester',0,false,controller.signal,{read:async()=>[],write:async(archive)=>{saved.push(archive);controller.abort();},parse:async()=>({games:[],skipped:0}),progress:()=>{},fetcher})).rejects.toMatchObject({name:'AbortError'});
    expect(saved.map(a=>a.month)).toEqual(['2026-09']);
  });
});

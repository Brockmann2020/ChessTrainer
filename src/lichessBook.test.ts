import { describe, expect, it, vi } from 'vitest';
import { Chess } from 'chess.js';
import { bookPerspective, bookUrl, LichessBookClient, parseBook } from './lichessBook';
import { personalPerspective, winRate } from './comparison';
import { buildIndex, queryIndex, type Game } from './explorer';
const fen=new Chess().fen();
const raw={white:60,draws:20,black:20,moves:[{uci:'e2e4',san:'e4',white:36,draws:12,black:12},{uci:'d2d4',san:'d4',white:24,draws:8,black:8}]};
const filters={timeClass:'all',from:'',to:''};
const signal=()=>new AbortController().signal;
describe('Vergleich der beiden Quellen',()=>{
  it('berechnet echte Gewinnraten ohne halbe Remispunkte und unterscheidet null von null Prozent',()=>{
    expect(winRate({win:0,draw:0,loss:0})).toBeNull();
    expect(winRate({win:0,draw:1,loss:2})).toBe(0);
    expect(winRate({win:4,draw:2,loss:4})).toBe(.4);
  });
  it('orientiert Buchergebnisse und jede Fortsetzung an derselben Vergleichsfarbe',()=>{
    const node=parseBook(raw,fen),white=bookPerspective(node,'w'),black=bookPerspective(node,'b');
    expect(white).toMatchObject({win:60,draw:20,loss:20,count:100});
    expect(black).toMatchObject({win:20,draw:20,loss:60,count:100});
    expect(black.moves[0]).toMatchObject({move:'e2e4',win:12,draw:12,loss:36,count:60});
    expect(raw.white).toBe(60);
  });
  it('vermischt bei beiden Farben keine persönlichen Gewinne verschiedener Seiten',()=>{
    const make=(id:string,color:Game['color'],result:Game['result']):Game=>({id,url:'',white:'a',black:'b',whiteRating:null,blackRating:null,endTime:1,timeClass:'blitz',rated:true,color,result,moves:['e2e4']});
    const games=[make('1','w','win'),make('2','b','win'),make('3','b','loss'),make('4','w','draw')];
    const node=queryIndex(buildIndex(games),fen),byId=new Map(games.map(game=>[game.id,game]));
    const white=personalPerspective(node,byId,'w'),black=personalPerspective(node,byId,'b');
    expect(white).toMatchObject({win:2,draw:1,loss:1,count:4});
    expect(black).toMatchObject({win:1,draw:1,loss:2,count:4});
    expect(black.moves[0]).toMatchObject({win:1,draw:1,loss:2,count:4});
    expect(node.win).toBe(2);
  });
});
describe('Lichess-Buchadapter',()=>{
  it('erhält bei der Browser-Fetch-Funktion den gültigen Aufrufkontext',async()=>{
    const request=vi.fn(function(this:unknown){if(this!==undefined&&this!==globalThis)throw new TypeError('Illegal invocation');return Promise.resolve(new Response(JSON.stringify(raw)));});
    vi.stubGlobal('fetch',request);
    try{const client=new LichessBookClient(undefined,()=> 'test_token');expect((await client.read(bookUrl(fen,filters),fen,signal())).white).toBe(60);}
    finally{vi.unstubAllGlobals();}
  });
  it('setzt alle Spielstärken und die passenden Zeit-/Monatsfilter ausdrücklich',()=>{
    const url=new URL(bookUrl(fen,{timeClass:'daily',from:'2025-11',to:'2026-10'}));
    expect(url.origin).toBe('https://explorer.lichess.org');
    expect(url.searchParams.get('speeds')).toBe('correspondence');
    expect(url.searchParams.get('ratings')).toBe('0,1000,1200,1400,1600,1800,2000,2200,2500');
    expect(url.searchParams.get('since')).toBe('2025-11');expect(url.searchParams.get('until')).toBe('2026-10');
    expect(url.searchParams.get('moves')).toBe('255');
    expect(bookUrl(fen.replace('0 1','10 20'),filters)).toBe(bookUrl(fen,filters));
    expect(()=>bookUrl(fen,{...filters,timeClass:'unknown'})).toThrow();
  });
  it('weist ungültige Zahlen, illegale und doppelte Züge ab, akzeptiert leere Bücher',()=>{
    expect(()=>parseBook({...raw,black:-1},fen)).toThrow();
    expect(()=>parseBook({...raw,moves:[{...raw.moves[0],uci:'e2e8'}]},fen)).toThrow();
    expect(()=>parseBook({...raw,moves:[raw.moves[0],raw.moves[0]]},fen)).toThrow();
    expect(bookPerspective(parseBook({white:0,draws:0,black:0,moves:[]},fen),'w').count).toBe(0);
  });
  it('ruft seriell ab und nutzt für bereits besuchte Stellungen den Cache',async()=>{
    let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
    const request=vi.fn<typeof fetch>(async()=>{if(request.mock.calls.length===1)await gate;return new Response(JSON.stringify(raw));});
    const client=new LichessBookClient(request,()=>'test_token'),url=bookUrl(fen,filters),other=bookUrl(fen,{...filters,timeClass:'blitz'});
    const first=client.read(url,fen,signal()),second=client.read(other,fen,signal());
    await Promise.resolve();expect(request).toHaveBeenCalledTimes(1);release();
    await Promise.all([first,second]);expect(request).toHaveBeenCalledTimes(2);
    await client.read(url,fen,signal());expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[0][1]?.credentials).toBe('omit');
    expect(request.mock.calls[0][1]?.headers).toEqual({Authorization:'Bearer test_token'});
  });
  it('sendet ohne Freigabe oder an fremde Hosts keine Anfrage und kein Token',async()=>{
    const request=vi.fn<typeof fetch>(),client=new LichessBookClient(request,()=>null);
    await expect(client.read(bookUrl(fen,filters),fen,signal())).rejects.toThrow('verbinden');
    const connected=new LichessBookClient(request,()=> 'test_token');
    await expect(connected.read('https://example.com/lichess',fen,signal())).rejects.toThrow('Buchadresse');
    expect(request).not.toHaveBeenCalled();
  });
  it('sendet keine abgebrochenen Anfragen und verwirft Antworten nach einem Stellungswechsel',async()=>{
    const request=vi.fn<typeof fetch>(async()=>new Response(JSON.stringify(raw))),client=new LichessBookClient(request,()=>'test_token'),controller=new AbortController();
    controller.abort();await expect(client.read(bookUrl(fen,filters),fen,controller.signal)).rejects.toMatchObject({name:'AbortError'});expect(request).not.toHaveBeenCalled();
    const later=new AbortController();let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
    const delayed=vi.fn<typeof fetch>(async()=>{await gate;return new Response(JSON.stringify(raw));}),delayedClient=new LichessBookClient(delayed,()=>'test_token');
    const pending=delayedClient.read(bookUrl(fen,filters),fen,later.signal);await Promise.resolve();later.abort();release();
    await expect(pending).rejects.toMatchObject({name:'AbortError'});
    await delayedClient.read(bookUrl(fen,filters),fen,signal());expect(delayed).toHaveBeenCalledTimes(2);
  });
  it('hält nach HTTP 429 mindestens eine Minute Pause ein',async()=>{
    let now=100000;const clock=vi.spyOn(Date,'now').mockImplementation(()=>now);
    try{
      const request=vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('',{status:429})).mockResolvedValue(new Response(JSON.stringify(raw)));
      const client=new LichessBookClient(request,()=>'test_token'),url=bookUrl(fen,filters);
      await expect(client.read(url,fen,signal())).rejects.toThrow('Minute');
      now+=59999;await expect(client.read(url,fen,signal())).rejects.toThrow('Minute');expect(request).toHaveBeenCalledTimes(1);
      now++;await client.read(url,fen,signal());expect(request).toHaveBeenCalledTimes(2);
    }finally{clock.mockRestore();}
  });
});

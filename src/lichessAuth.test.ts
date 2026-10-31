import { describe, expect, it, vi } from 'vitest';
import { cleanBookCallback, isBookCallback, LichessAuth, validateResume, type ExplorerResume } from './lichessAuth';
class MemoryStore implements Storage{
  private values=new Map<string,string>();
  get length(){return this.values.size;}
  clear(){this.values.clear();}getItem(key:string){return this.values.get(key)??null;}
  key(index:number){return [...this.values.keys()][index]??null;}removeItem(key:string){this.values.delete(key);}
  setItem(key:string,value:string){this.values.set(key,value);}
}
const key='chess-trainer-lichess-pkce';
const resume:ExplorerResume={path:['e2e4','e7e5','b1c3'],cursor:3,filters:{color:'w',timeClass:'blitz',rated:'all',from:'',to:''}};
describe('Lichess-Freigabe',()=>{
  it('ruft die Browser-Fetch-Funktion ohne einen Klassenempfänger auf',async()=>{
    const request=vi.fn(function(this:unknown){if(this!==undefined&&this!==globalThis)throw new TypeError('Illegal invocation');return Promise.resolve(new Response(JSON.stringify({access_token:'test_token',token_type:'Bearer',expires_in:3600})));});
    vi.stubGlobal('fetch',request);
    try{
      const store=new MemoryStore(),auth=new LichessAuth(undefined,store);
      const url=new URL((await auth.authorize('http://127.0.0.1:5173',resume))!);
      expect(await auth.complete(new URL(`http://127.0.0.1:5173/?code=test&state=${url.searchParams.get('state')}`))).toBe(true);
    }finally{vi.unstubAllGlobals();}
  });
  it('verwendet PKCE/S256, keine optionalen Rechte und trennt Verifier von der URL',async()=>{
    const store=new MemoryStore(),auth=new LichessAuth(fetch,store);
    const url=new URL((await auth.authorize('http://127.0.0.1:5173',resume))!);
    const pending=JSON.parse(store.getItem(key)!);
    expect(url.origin).toBe('https://lichess.org');expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('scope')).toBe('');expect(url.searchParams.get('state')).toBe(pending.state);
    expect(url.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:5173/');
    expect(url.toString()).not.toContain(pending.verifier);expect(pending.verifier.length).toBe(43);
  });
  it('tauscht nur einen bestätigten Code aus und hält das Zugriffstoken ausschließlich im Speicher',async()=>{
    const store=new MemoryStore(),request=vi.fn<typeof fetch>(async()=>new Response(JSON.stringify({access_token:'test_access_token',token_type:'Bearer',expires_in:3600}))),auth=new LichessAuth(request,store);
    const url=new URL((await auth.authorize('http://127.0.0.1:5173',resume))!),state=url.searchParams.get('state');
    const callback=new URL(`http://127.0.0.1:5173/?code=test_code&state=${state}`);
    expect(isBookCallback(callback)).toBe(true);expect(cleanBookCallback(callback).search).toBe('');
    expect(await auth.complete(callback)).toBe(true);expect(auth.getSnapshot().connected).toBe(true);expect(auth.token()).toBe('test_access_token');
    expect(store.length).toBe(0);expect(auth.takeResume()).toEqual(resume);expect(auth.takeResume()).toBeNull();
    expect(request.mock.calls[0][0]).toBe('https://lichess.org/api/token');
    const body=request.mock.calls[0][1]?.body as URLSearchParams;expect(body.get('grant_type')).toBe('authorization_code');expect(body.get('code')).toBe('test_code');
    auth.disconnect();expect(auth.token()).toBeNull();expect(auth.getSnapshot().connected).toBe(false);
  });
  it('weist falsche Rückkehrzustände und abgelaufene Handshakes ohne Tokenabruf ab',async()=>{
    const store=new MemoryStore(),request=vi.fn<typeof fetch>(),auth=new LichessAuth(request,store);
    await auth.authorize('http://127.0.0.1:5173',resume);
    expect(await auth.complete(new URL('http://127.0.0.1:5173/?code=test&state=wrong'))).toBe(false);expect(request).not.toHaveBeenCalled();
    const url=new URL((await auth.authorize('http://127.0.0.1:5173',resume))!),pending=JSON.parse(store.getItem(key)!);pending.createdAt-=16*60*1000;store.setItem(key,JSON.stringify(pending));
    expect(await auth.complete(new URL(`http://127.0.0.1:5173/?code=test&state=${url.searchParams.get('state')}`))).toBe(false);expect(request).not.toHaveBeenCalled();
  });
  it('behandelt abgelehnte Freigaben und ungültige Tokens ohne falschen Verbindungsstatus',async()=>{
    const store=new MemoryStore(),request=vi.fn<typeof fetch>(async()=>new Response(JSON.stringify({access_token:'bad token',token_type:'Bearer',expires_in:3600}))),auth=new LichessAuth(request,store);
    let url=new URL((await auth.authorize('http://127.0.0.1:5173',resume))!);
    expect(await auth.complete(new URL(`http://127.0.0.1:5173/?error=access_denied&state=${url.searchParams.get('state')}`))).toBe(false);expect(request).not.toHaveBeenCalled();
    url=new URL((await auth.authorize('http://127.0.0.1:5173',resume))!);
    expect(await auth.complete(new URL(`http://127.0.0.1:5173/?code=test&state=${url.searchParams.get('state')}`))).toBe(false);expect(auth.token()).toBeNull();
    expect(validateResume(resume)).toEqual(resume);expect(()=>validateResume({...resume,path:['e2e8']})).toThrow();
  });
});

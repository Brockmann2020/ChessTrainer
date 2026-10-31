import { position } from './tree';
import { Capacitor } from '@capacitor/core';
import { type GameFilters } from './explorer';
export type ExplorerResume={path:string[];cursor:number;filters:GameFilters};
type PendingLogin={state:string;verifier:string;redirect:string;createdAt:number;resume:ExplorerResume};
type AuthStatus={connected:boolean;pending:boolean;error:string};
const clientId='chess-trainer-local',key='chess-trainer-lichess-pkce';
function base64url(bytes:Uint8Array){return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
export function validateResume(value:unknown):ExplorerResume{
  const v=value as ExplorerResume;
  if(!v||!Array.isArray(v.path)||v.path.length>2000||v.path.some(move=>typeof move!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))||!Number.isInteger(v.cursor)||v.cursor<0||v.cursor>v.path.length)throw Error('Die gespeicherte Analysestellung ist ungültig.');
  position(v.path);
  if(!v.filters||!['w','b','all'].includes(v.filters.color)||!['all','rapid','blitz','bullet','daily','unknown'].includes(v.filters.timeClass)||!['all','rated','casual'].includes(v.filters.rated)||![v.filters.from,v.filters.to].every(month=>typeof month==='string'&&(!month||/^\d{4}-(0[1-9]|1[0-2])$/.test(month))))throw Error('Die gespeicherten Partienfilter sind ungültig.');
  return structuredClone(v);
}
export function isBookCallback(url:URL){return url.searchParams.has('state')&&(url.searchParams.has('code')||url.searchParams.has('error'));}
export function cleanBookCallback(url:URL){const clean=new URL(url);for(const field of ['code','state','error','error_description'])clean.searchParams.delete(field);return clean;}
export class LichessAuth{
  private status:AuthStatus={connected:false,pending:false,error:''};
  private listeners=new Set<()=>void>();
  private accessToken:string|null=null;
  private expiresAt=0;
  private resume:ExplorerResume|null=null;
  constructor(private request:typeof fetch=(input,init)=>fetch(input,init),private store?:Storage){}
  getSnapshot=()=>this.status;
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
  private update(status:AuthStatus){this.status=status;for(const listener of this.listeners)listener();}
  token(){if(this.accessToken&&Date.now()>=this.expiresAt)this.disconnect('Die Lichess-Verbindung ist abgelaufen. Bitte erneut verbinden.');return this.accessToken;}
  takeResume(){const resume=this.resume;this.resume=null;return resume;}
  disconnect(error=''){this.accessToken=null;this.expiresAt=0;this.update({connected:false,pending:false,error});}
  async authorize(origin:string,resume:ExplorerResume){
    if(Capacitor.isNativePlatform()){
      this.update({connected:false,pending:false,error:'Die Lichess-Buchverbindung ist in der Android-Testversion noch nicht verfügbar. Bitte dafür den Trainer im Desktop-Browser verwenden.'});
      return null;
    }
    this.update({...this.status,pending:true,error:''});
    try{
      const root=new URL(origin);if(root.protocol!=='https:'&&!(root.protocol==='http:'&&['127.0.0.1','localhost'].includes(root.hostname)))throw Error('Lichess-Verbindung benötigt HTTPS oder localhost.');
      const verifier=base64url(crypto.getRandomValues(new Uint8Array(32))),state=base64url(crypto.getRandomValues(new Uint8Array(24)));
      const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
      const redirect=`${root.origin}/`;
      (this.store??sessionStorage).setItem(key,JSON.stringify({state,verifier,redirect,createdAt:Date.now(),resume:validateResume(resume)} satisfies PendingLogin));
      // No optional scopes: only the authorization required for public opening statistics.
      const params=new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:redirect,code_challenge_method:'S256',code_challenge:challenge,state,scope:''});
      return `https://lichess.org/oauth?${params}`;
    }catch{this.update({connected:false,pending:false,error:'Die Lichess-Verbindung konnte nicht vorbereitet werden. Bitte Sitzungspeicher und Browser prüfen.'});return null;}
  }
  async complete(url:URL){
    this.update({connected:false,pending:true,error:''});
    try{
      const store=this.store??sessionStorage,raw=store.getItem(key);store.removeItem(key);
      const pending=raw?JSON.parse(raw) as PendingLogin:null;
      if(!pending||pending.state!==url.searchParams.get('state')||pending.redirect!==`${url.origin}/`||typeof pending.verifier!=='string'||!/^[A-Za-z0-9_-]{43,128}$/.test(pending.verifier)||!Number.isFinite(pending.createdAt)||Date.now()-pending.createdAt>15*60*1000||Date.now()<pending.createdAt)throw Error('Die Lichess-Rückkehr konnte nicht bestätigt werden. Bitte erneut verbinden.');
      this.resume=validateResume(pending.resume);
      if(url.searchParams.has('error'))throw Error('Die Lichess-Freigabe wurde abgebrochen. Du kannst dich erneut verbinden.');
      const code=url.searchParams.get('code');if(!code||code.length>4096)throw Error('Lichess hat keinen gültigen Freigabecode geliefert.');
      const body=new URLSearchParams({grant_type:'authorization_code',code,code_verifier:pending.verifier,client_id:clientId,redirect_uri:pending.redirect});
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
      try{
        const response=await this.request('https://lichess.org/api/token',{method:'POST',body,signal:controller.signal,credentials:'omit',redirect:'error',headers:{'Content-Type':'application/x-www-form-urlencoded'}});
        if(!response.ok)throw Error('Die Lichess-Freigabe konnte nicht abgeschlossen werden. Bitte erneut verbinden.');
        const value=await response.json();
        if(typeof value.access_token!=='string'||!/^[A-Za-z0-9_]{1,4096}$/.test(value.access_token)||typeof value.token_type!=='string'||value.token_type.toLowerCase()!=='bearer'||!Number.isSafeInteger(value.expires_in)||value.expires_in<=0)throw Error('Lichess hat keine gültige Verbindung geliefert.');
        this.accessToken=value.access_token;this.expiresAt=Date.now()+value.expires_in*1000;
        this.update({connected:true,pending:false,error:''});return true;
      }finally{clearTimeout(timer);}
    }catch(error){this.disconnect(error instanceof TypeError?'Lichess ist gerade nicht erreichbar. Bitte erneut verbinden.':error instanceof Error?error.message:'Die Lichess-Verbindung ist fehlgeschlagen.');return false;}
  }
}
// Access tokens live in memory only. Session storage holds only the short-lived PKCE handshake.
export const lichessAuth=new LichessAuth();

import { type Chess, type Move } from 'chess.js';
export type SoundKind='move'|'capture'|'check'|'checkmate'|'wrong'|'complete';
export const soundFiles:Record<SoundKind,string>={
  move:'/sounds/normalized/move.wav?v=3',capture:'/sounds/normalized/capture.wav?v=3',
  check:'/sounds/normalized/check.wav?v=3',checkmate:'/sounds/normalized/check.wav?v=3',
  wrong:'/sounds/normalized/wrong.wav?v=3',complete:'/sounds/normalized/complete.wav?v=3',
};
export function moveSound(chess:Chess,move:Move):SoundKind {
  if(chess.isCheckmate())return 'checkmate';
  if(chess.isCheck())return 'check';
  return move.captured?'capture':'move';
}
type Settings={enabled:boolean;volume:number};
function readSettings():Settings {
  try{const value=JSON.parse(localStorage.getItem('chess-trainer-sound')??'null');if(typeof value?.enabled==='boolean'&&typeof value.volume==='number'&&Number.isFinite(value.volume))return {enabled:value.enabled,volume:Math.max(0,Math.min(1,value.volume))};}catch{/* Storage can be unavailable. */}
  return {enabled:true,volume:.45};
}
class SoundPlayer {
  settings=readSettings();
  private context:AudioContext|null=null;
  private buffers=new Map<SoundKind,AudioBuffer>();
  private loading:Promise<void>|null=null;
  private active=new Set<AudioBufferSourceNode>();
  configure(next:Settings){
    this.settings=next;
    if(!next.enabled||next.volume===0){for(const source of this.active)source.stop();this.active.clear();}
    try{localStorage.setItem('chess-trainer-sound',JSON.stringify(next));}catch{/* Sound still works without persistence. */}
  }
  async unlock(){
    if(!this.settings.enabled)return;
    try{
      this.context??=new AudioContext();
      if(this.context.state==='suspended')await this.context.resume();
      const context=this.context;
      this.loading??=Promise.all((Object.keys(soundFiles) as SoundKind[]).map(async kind=>{
        const response=await fetch(soundFiles[kind]);if(!response.ok)throw Error('Sound unavailable');
        this.buffers.set(kind,await context.decodeAudioData(await response.arrayBuffer()));
      })).then(()=>{}).catch(()=>{this.loading=null;});
      await this.loading;
    }catch{/* Unsupported audio or browser autoplay restriction must not interrupt play. */}
  }
  async play(kind:SoundKind,delay=0){
    if(!this.settings.enabled||!this.settings.volume)return false;
    await this.unlock();
    if(!this.settings.enabled||!this.settings.volume||!this.context||this.context.state!=='running')return false;
    const buffer=this.buffers.get(kind);if(!buffer)return false;
    try{
      const source=this.context.createBufferSource(),gain=this.context.createGain();
      source.buffer=buffer;gain.gain.value=this.settings.volume*.7;
      source.connect(gain).connect(this.context.destination);
      source.onended=()=>{source.disconnect();gain.disconnect();this.active.delete(source);};source.start(this.context.currentTime+delay);this.active.add(source);return true;
    }catch{return false;}
  }
}
export const sound=new SoundPlayer();

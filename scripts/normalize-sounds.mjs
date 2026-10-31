// Match the loudest 50 ms RMS window: full-clip averages overvalue silence in short effects.
// Keep originals intact and use a shared target low enough to avoid clipping every effect.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root=new URL('../public/sounds/',import.meta.url),out=new URL('normalized/',root);
mkdirSync(out,{recursive:true});
function measure(name){
  const wav=readFileSync(new URL(`${name}.wav`,root));
  if(wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')throw Error('Expected WAV');
  let data,format;
  for(let p=12;p+8<=wav.length;){const size=wav.readUInt32LE(p+4),kind=wav.toString('ascii',p,p+4);if(kind==='fmt ')format=p+8;if(kind==='data')data={offset:p+8,size};p+=8+size+(size%2);}
  if(!format||!data||wav.readUInt16LE(format)!==1||wav.readUInt16LE(format+14)!==16)throw Error('Expected PCM16');
  const channels=wav.readUInt16LE(format+2),rate=wav.readUInt32LE(format+4),frames=data.size/(2*channels);
  const window=Math.min(frames,Math.round(rate*.05)),energy=[];let peak=0,sum=0,max=0;
  for(let i=0;i<frames;i++){
    let power=0;for(let c=0;c<channels;c++){const sample=wav.readInt16LE(data.offset+(i*channels+c)*2)/32768;power+=sample*sample;peak=Math.max(peak,Math.abs(sample));}
    energy.push(power/channels);sum+=energy[i];if(i>=window)sum-=energy[i-window];if(i>=window-1)max=Math.max(max,sum/window);
  }
  if(!peak||!max)throw Error('Silent sound');
  return {name,wav,data,rms:10*Math.log10(max),peak:20*Math.log10(peak)};
}
const sounds=['move','capture','check','wrong','complete'].map(measure);
const target=Math.min(-24,...sounds.map(sound=>sound.rms-1-sound.peak));
for(const sound of sounds){
  const gainDB=target-sound.rms,gain=10**(gainDB/20);
  for(let p=sound.data.offset;p<sound.data.offset+sound.data.size;p+=2)sound.wav.writeInt16LE(Math.round(sound.wav.readInt16LE(p)*gain),p);
  writeFileSync(new URL(`${sound.name}.wav`,out),sound.wav);
  console.log(`${sound.name}: active RMS ${sound.rms.toFixed(1)} → ${target.toFixed(1)} dBFS; gain ${gainDB.toFixed(1)} dB; peak ${(sound.peak+gainDB).toFixed(1)} dBFS`);
}

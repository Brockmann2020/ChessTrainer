// Original procedural sounds. No third-party recordings or sound libraries.
import { mkdirSync, writeFileSync } from 'node:fs';
const rate=44100, out=new URL('../public/sounds/',import.meta.url);
mkdirSync(out,{recursive:true});
function clip(duration){return new Float64Array(Math.ceil(duration*rate));}
function wood(buffer,start,weight=1,pitch=1){
  let seed=17431,low=0;
  for(let i=0;i<rate*.15;i++){
    const t=i/rate,at=Math.round(start*rate)+i;if(at>=buffer.length)break;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;
    low+=.28*(noise-low);
    const transient=(noise-low)*.24*Math.exp(-t*290);
    const body=Math.sin(2*Math.PI*620*pitch*t)*.48*Math.exp(-t*78)+Math.sin(2*Math.PI*1530*pitch*t)*.22*Math.exp(-t*120)+low*.22*Math.exp(-t*100);
    buffer[at]+=(body+transient)*Math.min(1,t/.0007)*weight;
  }
}
function note(buffer,start,freq,duration,weight){
  for(let i=0;i<rate*duration;i++){
    const t=i/rate,at=Math.round(start*rate)+i;if(at>=buffer.length)break;
    const envelope=Math.min(1,t/.004)*Math.exp(-t*15)*Math.min(1,(duration-t)/.02);
    buffer[at]+=weight*envelope*(Math.sin(2*Math.PI*freq*t)+.15*Math.sin(2*Math.PI*freq*2*t));
  }
}
const sounds={complete:clip(.65),wrong:clip(.21)};



wood(sounds.complete,0,.4);[523.25,659.25,783.99].forEach((f,i)=>note(sounds.complete,.035+i*.075,f,.35,.19));
wood(sounds.wrong,0,.48,.42);wood(sounds.wrong,.085,.33,.34);
for(const [name,data] of Object.entries(sounds)){
  const wav=Buffer.alloc(44+data.length*2);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(data.length*2,40);
  data.forEach((sample,i)=>wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,sample))*.85*32767),44+i*2));
  writeFileSync(new URL(`${name}.wav`,out),wav);
}
// Imported move/capture/check assets and their provenance are intentionally not overwritten.

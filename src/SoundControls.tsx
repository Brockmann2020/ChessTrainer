import { useState } from 'react';
import { sound, type SoundKind } from './sound';
export function SoundControls(){
  const [settings,setSettings]=useState(sound.settings);
  const [preview,setPreview]=useState(false);
  const [feedback,setFeedback]=useState('');
  const labels:Record<SoundKind,string>={move:'Zug',capture:'Schlagzug',check:'Schach',checkmate:'Schachmatt',wrong:'Fehlzug',complete:'Variante abgeschlossen'};
  function update(next:typeof settings){setSettings(next);sound.configure(next);if(next.enabled)void sound.unlock();}
  return <div className="sound-controls"><button type="button" aria-label={settings.enabled?'Ton ausschalten':'Ton einschalten'} aria-pressed={settings.enabled} title={settings.enabled?'Ton ausschalten':'Ton einschalten'} onClick={()=>update({...settings,enabled:!settings.enabled})}>{settings.enabled?'♪':'♪̸'}</button><input aria-label="Lautstärke" title="Lautstärke" type="range" min="0" max="100" step="5" value={Math.round(settings.volume*100)} onChange={e=>update({...settings,volume:Number(e.target.value)/100})}/><button className="sound-test" title="Klänge testen" aria-label="Klänge testen" onClick={()=>setPreview(true)}>⋯</button>{preview&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="Klänge testen" onKeyDown={e=>{if(e.key==='Escape')setPreview(false);}}><h2>Klänge testen</h2><p>Klänge für Züge, Trainingsfehler und Variantenabschluss.</p>{!settings.enabled&&<p>Der Ton ist ausgeschaltet.</p>}<div className="sound-samples">{(Object.keys(labels) as SoundKind[]).map(kind=><button disabled={!settings.enabled||settings.volume===0} key={kind} onClick={async()=>setFeedback(await sound.play(kind)?`${labels[kind]} abgespielt.`:'Ton konnte nicht abgespielt werden. Bitte erneut versuchen.')}>{labels[kind]}</button>)}</div><p role="status" aria-live="polite">{feedback}</p><button autoFocus onClick={()=>setPreview(false)}>Schließen</button></section></div>}</div>;
}

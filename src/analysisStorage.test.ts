import 'fake-indexeddb/auto';
import {it,expect,vi} from 'vitest';
import {recordLearning,loadLearning,learningKey,recordFinding,readAnalysisCache,writeAnalysisCache} from './analysisStorage';
import {saveLibrary,loadLibrary} from './storage';
import {mergeBatch} from './analysis';
it('speichert konkurrierende Lernereignisse ohne verlorene Zähler und führt Zugumstellungen zusammen',async()=>{
  const first=['e2e4','e7e5','g1f3','b8c6'],second=['e2e4','b8c6','g1f3','e7e5'];
  await Promise.all([recordLearning('w',first,'error'),recordLearning('w',second,'correct'),recordLearning('w',first,'hint')]);
  const key=learningKey('w',first);expect(key).toBe(learningKey('w',second));
  await recordFinding(key,125);let history=await loadLearning();expect(history[key]).toMatchObject({attempts:2,errors:1,hints:1,engineLoss:125});
  history=await loadLearning();expect(history[key].errors).toBe(1);expect(history[learningKey('b',first)]).toBeUndefined();
});
it('hält Analyseergebnisse je Schlüssel getrennt und gibt abgelaufene Daten nicht zurück',async()=>{
  await writeAnalysisCache('white',{value:1});await writeAnalysisCache('black',{value:2});expect(await readAnalysisCache('white')).toEqual({value:1});
  const now=Date.now();const spy=vi.spyOn(Date,'now').mockReturnValue(now+8*86400000);
  try{expect(await readAnalysisCache('white')).toBeUndefined();}finally{spy.mockRestore();}
});
it('speichert einen bestätigten Batch und erhält den Bestand bei abgelehntem Folgeimport',async()=>{
  const original={version:2 as const,openings:[{id:'keep',name:'Bestehend',color:'w' as const,children:[]}]};
  const group={key:'g',name:'Neu',color:'w' as const,count:5,paths:[{moves:['e2e4','e7e5'],count:5}]};
  await saveLibrary(mergeBatch(original,[{group,name:'Importiert',targetId:'new'}]));
  const stored=await loadLibrary();expect(stored.openings.map(o=>o.name)).toEqual(['Bestehend','Importiert']);
  expect(()=>mergeBatch(stored,[{group,name:'Falsch',targetId:'missing'}])).toThrow();
  expect(await loadLibrary()).toEqual(stored);
});
it('behält bei vollem Cache den zuletzt geschriebenen Eintrag unabhängig von dessen Schlüsselsortierung',async()=>{
  const now=Date.now();let tick=0;const spy=vi.spyOn(Date,'now').mockImplementation(()=>now+(++tick));
  try{
    for(let i=0;i<501;i++)await writeAnalysisCache('z-eviction-'+i,{i});
    await writeAnalysisCache('a-latest',{i:999});
    expect(await readAnalysisCache('a-latest')).toEqual({i:999});
    expect(await readAnalysisCache('z-eviction-0')).toBeUndefined();
  }finally{spy.mockRestore();}
});

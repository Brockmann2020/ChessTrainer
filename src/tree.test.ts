import { describe, expect, it } from 'vitest';
import { addPath, copyOpening, removeBranch, nodeAt, treeLines, validateLibrary, type Opening } from './tree';
const opening=():Opening=>({id:'o',name:'Italienisch',color:'w',children:[]});
describe('Gespeicherter Variantenbaum',()=>{
  it('teilt gemeinsame Zuganfänge und erhält beide Fortsetzungen',()=>{
    const o=opening();addPath(o,['e2e4','e7e5','g1f3'],undefined,false);addPath(o,['e2e4','c7c5'],undefined,false);
    expect(o.children).toHaveLength(1);expect(o.children[0].children).toHaveLength(2);
    const child=nodeAt(o,['e2e4','e7e5'])!;child.name='Offenes Spiel';const oldId=child.id;
    addPath(o,['e2e4','e7e5','f1c4'],undefined,false);
    expect(child.name).toBe('Offenes Spiel');expect(child.id).toBe(oldId);expect(child.children).toHaveLength(2);
    expect(treeLines(o)).toHaveLength(3);expect(treeLines(o,['e2e4','e7e5'])).toHaveLength(2);
    expect(validateLibrary(JSON.parse(JSON.stringify({version:2,openings:[o]}))).openings[0]).toEqual(o);
  });
  it('migriert Kapitel zu Eröffnungen, erhält Namen und frühere Variantenenden',()=>{
    const old={version:1,repertoires:[{id:'r',name:'Weiß',color:'w',chapters:[{id:'c',name:'Italienisch',lines:[{id:'l1',name:'Kurz',moves:['e2e4']},{id:'l2',name:'Lang',moves:['e2e4','e7e5']}]}]}]};
    const migrated=validateLibrary(old);expect(migrated.version).toBe(2);expect(migrated.openings[0].name).toBe('Italienisch');
    expect(treeLines(migrated.openings[0]).map(l=>l.name)).toEqual(['Kurz','Lang']);
    expect(migrated.openings[0].children).toHaveLength(1);expect(old.version).toBe(1);
  });
  it('lehnt doppelte Geschwisterzüge und illegale Fortsetzungen ab',()=>{
    const o=opening();addPath(o,['e2e4'],undefined,false);
    o.children.push({...o.children[0],id:'different'});expect(()=>validateLibrary({version:2,openings:[o]})).toThrow();
    o.children.pop();o.children[0].children.push({id:'invalid',move:'e2e3',children:[]});expect(()=>validateLibrary({version:2,openings:[o]})).toThrow();
  });
  it('bietet in einer schwarzen Eröffnung erst Linien mit eigenem Zug an',()=>{
    const o=opening();o.color='b';addPath(o,['e2e4'],undefined,false);expect(treeLines(o)).toHaveLength(0);
    addPath(o,['e2e4','c7c5'],undefined,false);expect(treeLines(o)).toHaveLength(1);
  });
});


describe('Zweige löschen',()=>{
  it('entfernt alle ausgewählten Fortsetzungen und erhält gemeinsame Anfänge und Geschwister',()=>{
    const o=opening();addPath(o,['e2e4','e7e5','g1f3']);addPath(o,['e2e4','e7e5','f1c4']);addPath(o,['e2e4','c7c5']);
    const common=nodeAt(o,['e2e4'])!,sibling=nodeAt(o,['e2e4','c7c5'])!;common.name='Königsbauer';
    expect(removeBranch(o,['e2e4','e7e5'])).toBe(true);
    expect(nodeAt(o,['e2e4'])).toBe(common);expect(nodeAt(o,['e2e4','c7c5'])).toBe(sibling);
    expect(treeLines(o).map(l=>l.moves)).toEqual([['e2e4','c7c5']]);
    expect(validateLibrary({version:2,openings:[o]}).openings[0]).toEqual(o);
  });
  it('lässt bei ungültigem Pfad den Baum unverändert und kann alle Varianten leeren',()=>{
    const o=opening();addPath(o,['e2e4','e7e5']);const before=structuredClone(o);
    expect(removeBranch(o,['d2d4'])).toBe(false);expect(o).toEqual(before);
    removeBranch(o,[]);expect(o.children).toEqual([]);expect(o.name).toBe(before.name);expect(treeLines(o)).toEqual([]);
  });
});


it('kopiert einen vollständigen Baum mit unabhängigen IDs und Daten',()=>{
  const original=opening();addPath(original,['e2e4'],'Kurz');addPath(original,['e2e4','e7e5','g1f3'],'Lang');
  const before=structuredClone(original),copy=copyOpening(original,'Testkopie');
  const library=validateLibrary({version:2,openings:[original,copy]});expect(library.openings).toHaveLength(2);
  expect(treeLines(copy).map(l=>l.moves)).toEqual(treeLines(original).map(l=>l.moves));
  expect(copy.color).toBe(original.color);expect(copy.children[0].terminal).toBe(true);
  copy.children[0].name='Geändert';copy.children[0].children=[];
  expect(original).toEqual(before);expect(copy.id).not.toBe(original.id);
});

import { describe, expect, it } from 'vitest';
import { addPath, nodeAt, type Opening } from './tree';
import { compactTree } from './compactTree';
const opening=():Opening=>({id:'o',name:'Wiener Partie',color:'w',children:[]});
describe('Verdichteter Variantenbaum',()=>{
  it('zeigt bei einer unbenannten geraden Linie nur das Ende und erhält den ganzen Pfad',()=>{
    const o=opening(),path=['e2e4','e7e5','b1c3'];addPath(o,path,undefined,false);
    const visible=compactTree(o.children);expect(visible).toHaveLength(1);expect(visible[0].path).toEqual(path);expect(visible[0].children).toHaveLength(0);
    expect(o.children[0].children[0].move).toBe('e7e5');
  });
  it('erhält benannte Knoten, Gabelungen und beide Enden, ohne Zwischenzüge',()=>{
    const o=opening();
    const common=['e2e4','e7e5','b1c3','g8f6','f2f4'];
    addPath(o,[...common,'e5f4'],undefined,false);addPath(o,[...common,'d7d5'],undefined,false);
    nodeAt(o,['e2e4'])!.name='Vienna';nodeAt(o,common)!.name='Vienna Gambit';
    const view=compactTree(o.children);expect(view[0].node.name).toBe('Vienna');
    const gambit=view[0].children[0];expect(gambit.path).toEqual(common);expect(gambit.children).toHaveLength(2);
    delete nodeAt(o,common)!.name;expect(compactTree(o.children)[0].children[0].path).toEqual(common);
  });
  it('versteckt auch frühere Variantenenden, wenn sie unbenannte Zwischenzüge geworden sind',()=>{
    const o=opening();addPath(o,['e2e4']);addPath(o,['e2e4','e7e5']);
    expect(compactTree(o.children)[0].path).toEqual(['e2e4','e7e5']);
  });
});

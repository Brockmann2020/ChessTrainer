import { describe,expect,it } from 'vitest';
import { arrowPoints,boardPoint } from './boardAnnotations';

describe('Brettmarkierungen',()=>{
  it('verankert Felder auch bei gedrehtem Brett an ihrer Schachkoordinate',()=>{
    expect(boardPoint('a8',false)).toEqual({x:50,y:50});
    expect(boardPoint('a8',true)).toEqual({x:750,y:750});
    expect(boardPoint('h1',false)).toEqual({x:750,y:750});
  });
  it('zeichnet alle acht Springerrichtungen mit langer erster und kurzer zweiter Strecke',()=>{
    for(const flipped of [false,true])for(const to of ['b3','b5','c2','c6','e2','e6','f3','f5']){
      const [a,b,c]=arrowPoints('d4',to,flipped).split(' ').map(p=>p.split(',').map(Number));
      expect(c).toBeDefined();
      expect(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])).toBe(200);
      expect(Math.abs(b[0]-c[0])+Math.abs(b[1]-c[1])).toBe(100);
      expect(a[0]===b[0]||a[1]===b[1]).toBe(true);
      expect(b[0]===c[0]||b[1]===c[1]).toBe(true);
    }
  });
  it('lässt diagonale und gerade Pfeile direkt zum Zielfeld laufen',()=>{
    expect(arrowPoints('a1','h8',false)).toBe('50,750 750,50');
    expect(arrowPoints('e2','e4',false)).toBe('450,650 450,450');
  });
});

export function boardPoint(square:string,flipped:boolean) {
  const file=square.charCodeAt(0)-97,rank=Number(square[1])-1;
  return {x:(flipped?7-file:file)*100+50,y:(flipped?rank:7-rank)*100+50};
}

/** Knight arrows take the long leg first; all other arrows stay straight. */
export function arrowPoints(from:string,to:string,flipped:boolean,headInset=0) {
  const a=boardPoint(from,flipped),b=boardPoint(to,flipped);
  const dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y);
  const bend=dx===200&&dy===100?{x:b.x,y:a.y}:dx===100&&dy===200?{x:a.x,y:b.y}:null;
  const previous=bend??a,length=Math.hypot(b.x-previous.x,b.y-previous.y);
  // The shaft stops inside the arrowhead, whose tip remains at the square center.
  const inset=Math.min(headInset,length);
  const end=length?{x:b.x-(b.x-previous.x)/length*inset,y:b.y-(b.y-previous.y)/length*inset}:b;
  return [a,...(bend?[bend]:[]),end].map(p=>`${p.x},${p.y}`).join(' ');
}

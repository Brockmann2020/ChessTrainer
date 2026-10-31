import type { MoveNode } from './tree';
export type VisibleNode = { node:MoveNode; path:string[]; children:VisibleNode[] };
/** Presentation only: skipped moves remain in the saved tree and in every path. */
export function compactTree(nodes:MoveNode[],path:string[]=[]):VisibleNode[] {
  return nodes.flatMap(node=>{
    const here=[...path,node.move],children=compactTree(node.children,here);
    return node.name || node.children.length!==1 ? [{node,path:here,children}] : children;
  });
}

import { useState, type MouseEvent } from 'react';
import { position, play, type MoveNode } from './tree';
import { compactTree, type VisibleNode } from './compactTree';
export function moveLabel(path:string[]) {const c=position(path.slice(0,-1));return `${Math.ceil(path.length/2)}.${path.length%2===0?'..':''} ${play(c,path.at(-1)!).san}`;}
export function MoveTree({nodes,path=[],selected,onSelect,onMenu,disabled}: {nodes:MoveNode[];path?:string[];selected:string[];onSelect:(path:string[])=>void;onMenu:(e:MouseEvent,path:string[])=>void;disabled:boolean}) {
  return <VisibleTree nodes={compactTree(nodes,path)} {...{selected,onSelect,onMenu,disabled}}/>;
}
type Props = {selected:string[];onSelect:(path:string[])=>void;onMenu:(e:MouseEvent,path:string[])=>void;disabled:boolean};
function VisibleTree({nodes,...props}:Props & {nodes:VisibleNode[]}) {
  return <ul className="move-tree">{nodes.map(entry=><TreeNode key={entry.node.id} entry={entry} {...props}/>)}</ul>;
}
function TreeNode({entry,selected,onSelect,onMenu,disabled}: Props & {entry:VisibleNode}) {
  const {node,path:here,children}=entry;
  const [closed,setClosed]=useState(false);const notation=moveLabel(here);
  const label=node.name?`${Math.ceil(here.length/2)}.${here.length%2===0?'..':''} ${node.name}`:notation;
  return <li><div className={`tree-node ${selected.join()===here.join()?'active-node':''}`} onContextMenu={e=>!disabled&&onMenu(e,here)}>
    <button className="tree-toggle" disabled={disabled||!children.length} aria-label={`${closed?'Aufklappen':'Zuklappen'} ${label}`} aria-expanded={!closed} onClick={()=>setClosed(!closed)}>{children.length?(closed?'▸':'▾'):'·'}</button>
    <button className="tree-select" title={notation} disabled={disabled} onClick={()=>onSelect(here)}><span>{label}</span></button>
    <button className="tree-more" disabled={disabled} aria-label={`Aktionen ${label}`} onClick={e=>onMenu(e,here)}>⋮</button>
  </div>{!closed&&children.length>0&&<VisibleTree nodes={children} {...{selected,onSelect,onMenu,disabled}}/>}</li>;
}

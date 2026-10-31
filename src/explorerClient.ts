import { type ExplorerNode, type Game } from './explorer';
export class ExplorerClient {
  private worker=new Worker(new URL('./explorer.worker.ts',import.meta.url),{type:'module'});
  private nextId=0;
  private pending=new Map<number,{resolve:(value:any)=>void;reject:(error:Error)=>void}>();
  constructor(){
    this.worker.onmessage=event=>{const {id,value,error}=event.data;const call=this.pending.get(id);if(!call)return;this.pending.delete(id);if(error)call.reject(Error(error));else call.resolve(value);};
    this.worker.onerror=()=>{for(const call of this.pending.values())call.reject(Error('Die Partienverarbeitung wurde unterbrochen. Bitte Seite neu laden.'));this.pending.clear();};
  }
  private call<T>(action:string,payload:unknown):Promise<T>{
    const id=++this.nextId;return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.worker.postMessage({id,action,payload});});
  }
  parse(games:unknown[],username:string){return this.call<{games:Game[];skipped:number}>('parse',{games,username});}
  index(games:Game[]){return this.call<boolean>('index',games);}
  position(fen:string){return this.call<ExplorerNode>('position',fen);}
  close(){this.worker.terminate();for(const call of this.pending.values())call.reject(Error('Explorer geschlossen.'));this.pending.clear();}
}

import { buildIndex, parseGames, queryIndex, type Game } from './explorer';
let index=buildIndex([]);
self.onmessage=(event:MessageEvent)=>{
  const {id,action,payload}=event.data;
  try{
    let value;
    if(action==='parse')value=parseGames(payload.games,payload.username);
    else if(action==='index'){index=buildIndex(payload as Game[]);value=true;}
    else if(action==='position')value=queryIndex(index,payload);
    else throw Error('Unbekannte Explorer-Anfrage.');
    self.postMessage({id,value});
  }catch(error){self.postMessage({id,error:error instanceof Error?error.message:'Partien konnten nicht verarbeitet werden.'});}
};

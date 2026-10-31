import {readFileSync,writeFileSync} from 'node:fs';
import {Chess} from 'chess.js';
const source=JSON.parse(readFileSync('public/data/opening-source.json','utf8'));
const rows=source.rows.map(row=>{const c=new Chess();c.loadPgn(row.pgn);return {...row,fen:c.fen().split(' ').slice(0,4).join(' '),moves:c.history({verbose:true}).map(m=>m.lan)};});
writeFileSync('public/data/openings.json',JSON.stringify({revision:source.revision,rows}));
console.log(`${rows.length} named positions generated.`);

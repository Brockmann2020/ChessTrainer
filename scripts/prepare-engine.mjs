import {copyFileSync,readFileSync,mkdirSync} from 'node:fs';
const pkg=JSON.parse(readFileSync('node_modules/stockfish/package.json','utf8'));
if(pkg.version!=='18.0.8')throw Error('Review engine filenames, source attribution and cache version before updating Stockfish.');
mkdirSync('public/engine',{recursive:true});
copyFileSync('node_modules/stockfish/bin/stockfish-18-lite-single.js','public/engine/stockfish.js');
copyFileSync('node_modules/stockfish/bin/stockfish-18-lite-single.wasm','public/engine/stockfish.wasm');
copyFileSync('node_modules/stockfish/Copying.txt','public/engine/COPYING.txt');
console.log('Stockfish 18 lite assets copied; keep ATTRIBUTION.txt with exact source revision.');

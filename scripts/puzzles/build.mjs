// Run npm ci --ignore-scripts and node build.mjs in scripts/puzzles.
// Based on mbundgaard/Puzzles 62b1adf (MIT), with local Danish UI and Wutborg multiplayer.
import {compile} from 'svelte/compiler'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const names=['kalaha','minestryger','mastermind','saenke-slagskibe']
const contents="import {mount} from 'svelte';\n"+names.map((n,i)=>"import Game"+i+" from './"+n+".svelte';").join('\n')+
  "mount(["+names.map((n,i)=>'Game'+i)+" ]["+JSON.stringify(names)+".indexOf(document.body.dataset.game)],{target:document.getElementById('play')})"
await build({absWorkingDir:process.cwd(),stdin:{contents,resolveDir:process.cwd()},bundle:true,conditions:['browser'],minify:true,
  banner:{js:'/*! Puzzles (c) 2025 Martin Bundgaard & Svelte contributors. MIT: /assets/puzzles-mit.txt */'},
  outfile:'../../js/braetspil.js',plugins:[{name:'svelte',setup(b){
    b.onLoad({filter:/\.svelte$/},({path})=>({contents:compile(readFileSync(path,'utf8'),{filename:path,css:'injected'}).js.code}))
  }}]})

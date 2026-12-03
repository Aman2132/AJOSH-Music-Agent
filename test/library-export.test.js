'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {exportLibrary:exportAudio}=require('../library-export');
const exportLibrary=(tracks,destination,options={})=>exportAudio(tracks,destination,{includeArtwork:false,...options});

async function workspace(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ajosh-export-test-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const original=path.join(root,'original.opus'),enhanced=path.join(root,'original - balanced.flac');
 await fs.writeFile(original,Buffer.from([0,1,2,3,255]));await fs.writeFile(enhanced,'enhanced audio');
 return {root,original,enhanced};
}

test('exports original audio byte for byte into one new folder, without overwriting earlier exports',async t=>{
 const {root,original,enhanced}=await workspace(t),events=[];
 const tracks=[{title:'A song',artist:'An artist',download:{path:original},enhanced:{path:enhanced}}];
 const result=await exportLibrary(tracks,root,{progress:(...args)=>events.push(args)});
 const files=await fs.readdir(result.folder);
 assert.equal(result.copied,1);assert.equal(result.status,'completed');
 assert.deepEqual(files,['1 - An artist - A song.opus']);
 assert.deepEqual(await fs.readFile(path.join(result.folder,files[0])),await fs.readFile(original));
 assert.equal(events[0][1],1);assert.equal(events[0][2],1);
 const again=await exportLibrary(tracks,root);
 assert.notEqual(again.folder,result.folder);
 assert.deepEqual(await fs.readFile(original),Buffer.from([0,1,2,3,255]));
 assert.equal(await fs.readFile(enhanced,'utf8'),'enhanced audio');
});

test('keeps identically named songs distinct and sanitizes names for Windows',async t=>{
 const {root,original}=await workspace(t),other=path.join(root,'second.opus');
 await fs.writeFile(other,'second song');
 const result=await exportLibrary([original,other].map(file=>({title:'../Song:*?',artist:'Artist/Name',download:{path:file}})),root);
 const files=await fs.readdir(result.folder);
 assert.equal(files.length,2);assert.ok(files.every(n=>!/[<>:"/\\|?*]/.test(n)));
 assert.notEqual(files[0],files[1]);
 assert.equal(await fs.readFile(path.join(result.folder,files[1]),'utf8'),'second song');
});

test('deduplicates references to the same audio and reports missing files',async t=>{
 const {root,original}=await workspace(t);
 const result=await exportLibrary([
  {title:'Song',download:{path:original}},
  {title:'Same recording',download:{path:original}},
  {title:'Missing song',download:{path:path.join(root,'missing.mp3')}},
  {title:'Not downloaded'}
 ],root);
 assert.equal(result.copied,1);assert.equal(result.duplicates,1);assert.equal(result.skipped,1);
 assert.equal(result.status,'completed-with-failures');
 assert.match(await fs.readFile(path.join(result.folder,'Export notes.txt'),'utf8'),/Missing song: Saved audio is missing/);
});

test('empty and cancelled exports leave the destination unchanged',async t=>{
 const {root,original}=await workspace(t),before=await fs.readdir(root);
 await assert.rejects(exportLibrary([],root),/Save some songs offline/);
 const abort=new AbortController();abort.abort();
 await assert.rejects(exportLibrary([{download:{path:original}}],root,{signal:abort.signal}),{name:'AbortError'});
 assert.deepEqual(await fs.readdir(root),before);
});

test('cancelling between files keeps completed copies and leaves originals untouched',async t=>{
 const {root,original}=await workspace(t),other=path.join(root,'second.mp3');
 await fs.writeFile(other,'second recording');
 const abort=new AbortController();
 await assert.rejects(exportLibrary([{download:{path:original}},{download:{path:other}}],root,{
  signal:abort.signal,progress:()=>abort.abort()
 }),{name:'AbortError'});
 const folder=(await fs.readdir(root)).find(n=>n.startsWith('AJOSH Music-'));
 assert.equal((await fs.readdir(path.join(root,folder))).length,1);
 assert.equal(await fs.readFile(other,'utf8'),'second recording');
});

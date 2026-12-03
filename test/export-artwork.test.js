'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const up=require('../upgrades');
const {exportLibrary}=require('../library-export');
const {thumbnailBytes}=require('../export-artwork');

test('thumbnail fetch rejects unsafe URLs and limits downloaded size',async()=>{
 let fetched=false;
 const fetcher=async()=>{fetched=true;return new Response('not an image');};
 await assert.rejects(thumbnailBytes('http://localhost/private',{fetcher}),/not supported/);
 assert.equal(fetched,false);
 await assert.rejects(thumbnailBytes('https://i.ytimg.com/vi/test/mqdefault.jpg',{
  fetcher:async()=>new Response('x',{headers:{'content-length':String(6*1024*1024)}})
 }),/too large/);
 await assert.rejects(thumbnailBytes('https://i.ytimg.com/vi/test/mqdefault.jpg',{
  fetcher:async()=>new Response(new Uint8Array(6*1024*1024))
 }),/too large/);
});

test('real exports embed cover art and song tags without changing audio packets',async t=>{
 if(!await up.ffStatus())return t.skip('FFmpeg unavailable');
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ajosh-artwork-test-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const cover=path.join(root,'cover.jpg');
 await up.exec('ffmpeg',['-v','error','-f','lavfi','-i','color=c=blue:s=64x64','-frames:v','1','-update','1',cover]);
 const bytes=await fs.readFile(cover),fetcher=async()=>new Response(bytes);
 const formats=[['mp3','libmp3lame'],['m4a','aac'],['flac','flac'],['opus','libopus'],['ogg','libvorbis'],['webm','libopus']];
 for(const [extension,encoder] of formats){
  await t.test(extension,async()=>{
   const source=path.join(root,'song.'+extension);
   await up.exec('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=440:duration=0.3','-metadata','album=Original album #1; live','-c:a',encoder,source]);
   const before=await fs.readFile(source);
   const result=await exportLibrary([{title:'Song title',artist:'Artist name',thumbnail:'https://i.ytimg.com/vi/test/mqdefault.jpg',download:{path:source}}],root,{fetcher});
   assert.equal(result.withArtwork,1,result.reason);assert.equal(result.status,'completed',result.reason);
   const files=await fs.readdir(result.folder);assert.equal(files.length,1);
   const output=path.join(result.folder,files[0]);
   const info=JSON.parse(await up.exec('ffprobe',['-v','error','-show_streams','-show_format','-of','json',output]));
   assert.ok(info.streams.some(s=>s.disposition?.attached_pic===1));
   const tags={...info.format.tags,...info.streams.find(s=>s.codec_type==='audio').tags};
   assert.equal(tags.title||tags.TITLE,'Song title');assert.equal(tags.artist||tags.ARTIST,'Artist name');
   assert.equal(tags.album||tags.ALBUM,'Original album #1; live');
   const hash=file=>up.exec('ffmpeg',['-v','error','-i',file,'-map','0:a:0','-c:a','copy','-f','hash','-hash','sha256','-']);
   assert.equal(await hash(output),await hash(source));
   assert.deepEqual(await fs.readFile(source),before);
   if(extension==='webm'||extension==='opus')assert.ok(output.endsWith('.ogg'),'Opus exports use the Android-documented Ogg extension');
  });
 }
 // WAV does not support this embedding method. Its audio and a matching JPEG still travel together.
 const wav=path.join(root,'song.wav');
 await up.exec('ffmpeg',['-v','error','-f','lavfi','-i','sine=duration=0.2',wav]);
 const fallback=await exportLibrary([{title:'WAV song',thumbnail:'https://i.ytimg.com/vi/test/mqdefault.jpg',download:{path:wav}}],root,{fetcher});
 assert.equal(fallback.copied,1);assert.equal(fallback.artworkWarnings,1);assert.equal(fallback.status,'completed-with-failures');
 const fallbackFiles=await fs.readdir(fallback.folder);
 assert.ok(fallbackFiles.some(n=>n.endsWith('.jpg')));assert.ok(fallbackFiles.some(n=>n.endsWith('.wav')));
 assert.ok(!fallbackFiles.some(n=>n.startsWith('.')));
 // A network failure must not lose a playable audio file or claim cover art succeeded.
 const failed=await exportLibrary([{title:'Unavailable cover',thumbnail:'https://i.ytimg.com/vi/test/mqdefault.jpg',download:{path:wav}}],root,{
  fetcher:async()=>new Response('',{status:404})
 });
 assert.equal(failed.copied,1);assert.equal(failed.withArtwork,0);assert.equal(failed.artworkWarnings,1);
 assert.deepEqual(await fs.readFile(path.join(failed.folder,(await fs.readdir(failed.folder)).find(n=>n.endsWith('.wav')))),await fs.readFile(wav));
});

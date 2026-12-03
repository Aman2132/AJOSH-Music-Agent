const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),c=require('../core');
const sample=require('../sample-history.json');
test('Takeout parsing and repeated import deduplication',()=>{const s=c.defaults('music');assert.equal(c.importEvents(s,c.parseHistory(sample)),5);assert.equal(c.importEvents(s,c.parseHistory(sample)),0);assert.equal(c.tracks(s)[0].plays,2);assert.equal(c.tracks(s)[0].title,'Morning Song');assert.equal(c.tracks(s).filter(t=>t.kind==='music').length,2);});
test('invalid URLs rejected',()=>{assert.equal(c.videoId('https://bad.example/watch?v=AAAAAAAAAAA'),null);assert.throws(()=>c.validateSource('https://www.youtube.com/watch?v=AAAAAAAAAAA'));assert.throws(()=>c.validateSource('file:///secret'));assert.throws(()=>c.validateSource('https://user:pass@example.com/audio'));});
test('hardware fallback',()=>{assert.equal(c.chooseModel(4*1024**3),'');assert.equal(c.chooseModel(8*1024**3),'qwen2.5:1.5b');});
test('same song across video IDs groups plays',()=>{const s=c.defaults('music');c.importEvents(s,c.parseHistory([sample[0],{...sample[1],titleUrl:'https://youtu.be/EEEEEEEEEEE'}]));assert.equal(c.tracks(s).length,1);assert.equal(c.tracks(s)[0].plays,2);});
test('download writes audio, skips duplicate and rejects HTML',async()=>{const folder=await fs.mkdtemp(path.join(os.tmpdir(),'music-agent-'));try{const track={id:'abcdef123456',title:'Test',artist:'Artist',source:{url:'https://example.com/song.mp3'}};const mock=async()=>new Response(new Uint8Array([73,68,51,0,0]),{headers:{'content-type':'audio/mpeg'}});const a=await c.download(track,folder,mock);assert.equal(a.bytes,5);assert.equal((await c.download(track,folder,mock)).path,a.path);assert.deepEqual([...await fs.readFile(a.path)],[73,68,51,0,0]);await assert.rejects(c.download(track,folder,async()=>new Response('<html>',{headers:{'content-type':'text/html'}})));}finally{await fs.rm(folder,{recursive:true,force:true});}});

test('clear uploads group before applying the play minimum and preserve recording variants',()=>{
 const s=c.defaults('music');
 const row=(id,title)=>({...sample[0],title,titleUrl:'https://www.youtube.com/watch?v='+id});
 const entries=[
  row('aaaaaaaaaaa','Artist - Morning Light (Official Audio)'),
  row('bbbbbbbbbbb','Artist - Morning Light'),
  row('ccccccccccc','Artist - Morning Light (Official Remix Video)'),
  row('ddddddddddd','Official Audio'),
 ];
 c.importEvents(s,c.parseHistory(entries));
 const tracks=c.tracks(s);
 const song=tracks.find(track=>track.title==='Morning Light');
 assert.equal(song.plays,2);
 assert.deepEqual(song.uploads.map(upload=>upload.plays),[1,1]);
 assert.deepEqual(song.videoIds,['aaaaaaaaaaa','bbbbbbbbbbb']);
 assert.ok(tracks.some(track=>track.title==='Morning Light (Official Remix Video)'));
 assert.deepEqual(tracks.find(track=>track.id==='ddddddddddd').review,['Song title is unclear','Artist is missing']);
});
test('a legacy song ID still resolves an existing audio download',()=>{
 const s=c.defaults('music');
 const event={...sample[0],title:'Watched Night Journey (Official Audio)',subtitles:[{name:'Old channel'}]};
 c.importEvents(s,c.parseHistory([event]));
 const legacyId=c.hash('old channel|night journey');
 s.downloads[legacyId]={path:'saved.mp3'};
 const [track]=c.tracks(s);
 assert.equal(track.id,legacyId);
 assert.equal(track.download.path,'saved.mp3');
});

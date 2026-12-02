const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),fsp=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {downloadYouTube,locate}=require('../acquisition');
const {migrate}=require('../upgrades');
const {defaults,tracks}=require('../core');
test('migration retains old listening events and introduces safe opt-in defaults',()=>{
 const original=defaults('/music');original.events.example={id:'abcdefghijk'};
 const s=migrate(original);assert.deepEqual(s.events,original.events);assert.equal(s.settings.youtubeAuto,false);assert.equal(s.settings.youtubePermission,false);assert.equal(s.settings.performanceMode,'balanced');
});
test('video-specific downloads remain linked when AI changes the grouped track ID',()=>{
 const s=migrate(defaults('/music'));
 s.events.one={key:'one',id:'abcdefghijk',title:'Artist - Song',channel:'Artist - Topic',time:'2026-12-01T01:00:00.000Z',url:'https://music.youtube.com/watch?v=abcdefghijk'};
 const original=tracks(s)[0];const saved={path:'/music/Song.webm'};s.videoDownloads.abcdefghijk=saved;
 s.overrides.abcdefghijk={kind:'music',title:'Different Song',artist:'Artist'};
 assert.notEqual(original.id,tracks(s)[0].id);assert.equal(tracks(s)[0].download.path,saved.path);
});
test('yt-dlp command rejects IDs not associated with a track without executing',async()=>{
 const track={title:'Song',artist:'Artist',videoIds:['abcdefghijk']};
 await assert.rejects(()=>downloadYouTube(track,'notAVideoId','/tmp/abc'),/Invalid video association/);
});
test('external tool receives fixed video URL, reports saved audio and leaves source format unchanged',async()=>{
 if(process.platform==='win32')return;
 const root=await fsp.mkdtemp(path.join(os.tmpdir(),'ajosh-acq-'));const bin=path.join(root,'yt-dlp');const previous=process.env.PATH;
 try{
  await fsp.writeFile(bin,`#!/bin/sh\ncase "$1" in\n--version) echo 2026.12.01;exit 0;;\nesac\nfor last; do :; done\ncase "$last" in https://www.youtube.com/watch?v=abcdefghijk) ;; *) exit 2 ;; esac\nmkdir -p "$AJOSH_TEST_FOLDER"\nprintf 'mock-opus' > "$AJOSH_TEST_FOLDER/Song [abcdefghijk].webm"\necho "$AJOSH_TEST_FOLDER/Song [abcdefghijk].webm"\n`,{mode:0o755});
  process.env.PATH=root+path.delimiter+previous;process.env.AJOSH_TEST_FOLDER=path.join(root,'Music','Artist');
  const t={title:'Song',artist:'Artist',videoIds:['abcdefghijk']};const result=await downloadYouTube(t,'abcdefghijk',path.join(root,'Music'));
  assert.equal(result.format,'webm');assert.equal(result.bytes,9);assert.equal(path.dirname(result.path),process.env.AJOSH_TEST_FOLDER);
 }finally{process.env.PATH=previous;delete process.env.AJOSH_TEST_FOLDER;await fsp.rm(root,{recursive:true,force:true});}
});

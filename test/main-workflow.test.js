'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const Module=require('node:module');
const {EventEmitter}=require('node:events');
const {pathToFileURL}=require('node:url');
const {audioFixture}=require('./browser-fixture.cjs');
const core=require('../core');
const ai=require('../ai');
const acquisition=require('../acquisition');
const up=require('../upgrades');

function desktop(home){
 const app=new EventEmitter(),paths=new Map([['appData',home],['music',home]]);
 const handlers=new Map(),media=new Map(),events=[];
 let window,windowOptions,selectedFile;
 let ready;const opened=new Promise(resolve=>{ready=resolve;});
 const entryURL=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
 Object.assign(app,{getPath:key=>paths.get(key),setPath:(k,v)=>paths.set(k,v),setAppUserModelId(){},whenReady:async()=>{},
  requestSingleInstanceLock:()=>true,quit:()=>app.emit('before-quit'),exit:code=>{throw Error('Unexpected exit '+code);}});
 class BrowserWindow extends EventEmitter{
  constructor(options){
   super();window=this;windowOptions=options;this.webContents=new EventEmitter();this.webContents.mainFrame={url:entryURL};
   this.webContents.setWindowOpenHandler=()=>{};this.webContents.send=(channel,data)=>{if(channel==='tasks')events.push(structuredClone(data));};
  }
  async loadFile(){ready();}
  isDestroyed(){return false;}
 }
 class Tray extends EventEmitter {setToolTip(){}setContextMenu(){}}
 const fake={app,BrowserWindow,ipcMain:{handle:(k,v)=>handlers.set(k,v)},
  protocol:{registerSchemesAsPrivileged(){},handle:(k,v)=>media.set(k,v)},session:{defaultSession:{setPermissionRequestHandler(){},setPermissionCheckHandler(){}}},
  Tray,Menu:{buildFromTemplate:v=>v},nativeImage:{createFromPath(){}},shell:{},clipboard:{},dialog:{
   showOpenDialog:async()=>({canceled:!selectedFile,filePaths:[selectedFile]}),showErrorBox:(_t,e)=>{throw Error(e);}
  }};
 const original=Module._load;
 Module._load=function(name,...args){return name==='electron'?fake:original.call(this,name,...args);};
 try{require('../main');}finally{Module._load=original;}
 const call=(channel,...args)=>handlers.get(channel)({sender:window.webContents,senderFrame:window.webContents.mainFrame},...args);
 const fromUntrusted=()=>handlers.get('snapshot')({sender:window.webContents,senderFrame:{url:'https://example.com'}});
 return {app,opened,call,fromUntrusted,media,events,setImport:path=>{selectedFile=path;},options:()=>windowOptions};
}
function event(id,title,time){
 return {title:'Watched '+title,titleUrl:'https://www.youtube.com/watch?v='+id,time:'2026-12-01T00:00:'+String(time).padStart(2,'0')+'.000Z'};
}
function post(endpoint,token,body){
 return new Promise((resolve,reject)=>{
  const req=http.request({host:'127.0.0.1',port:47831,path:endpoint,method:'POST',headers:{Authorization:'Bearer '+token}},res=>{
   res.resume();res.on('end',()=>resolve(res.statusCode));
  });req.on('error',reject);req.end(body);
 });
}
test('the desktop handlers preserve upgrades, guard IPC and run classification through validated audio with pause and resume',async t=>{
 const home=await fs.mkdtemp(path.join(os.tmpdir(),'ajosh-main-test-'));
 const dir=path.join(home,'music-agent'),folder=path.join(home,'songs'),library=path.join(dir,'library.json');
 await fs.mkdir(dir);
 const old=up.migrate(core.defaults(folder));delete old.wizard;delete old.playlists;
 old.settings.master=false;old.settings.aiModel='qwen2.5:3b';
 const input=[event('aaaaaaaaaaa','Artist - Apricot official audio',1),event('aaaaaaaaaaa','Artist - Apricot official audio',2),
  event('bbbbbbbbbbb','Untitled recording',3),event('bbbbbbbbbbb','Untitled recording',4),
  event('ccccccccccc','Director - Interview',5)];
 core.importEvents(old,core.parseHistory(input));
 const direct=core.tracks(old).find(row=>row.videoIds.includes('aaaaaaaaaaa'));
 old.sources[direct.id]={url:'https://audio.example.org/song.wav',confirmedAt:'2026-12-01'};
 old.favorites[direct.id]=true;old.overrides.ccccccccccc={kind:'other',title:'Interview'};
 old.youtubeQueue.ccccccccccc={status:'failed',origin:'manual',time:'2026-12-01',attempts:3};
 await fs.writeFile(library,JSON.stringify(old));
 const working=['qwen2.5:3b'];
 t.mock.method(os,'freemem',()=>8*1024**3);t.mock.method(os,'totalmem',()=>16*1024**3);
 t.mock.method(ai,'status',async()=>({available:true,models:working,loaded:[{name:working[0],size_vram:1}]}));
 t.mock.method(ai,'setup',async report=>{report('Verifying local AI');return working[0];});
 t.mock.method(ai,'analyzeBatch',async(_model,items)=>({valid:new Map(items.map(item=>[item.id,{kind:'music',title:item.kind==='unknown'?'Signal in the Rain':item.title,artist:'Artist',genre:'ambient',language:'',mood:''}])),errors:new Map(),metrics:{eval_count:40}}));
 t.mock.method(acquisition,'status',async()=>({available:true,version:'test tool'}));
 const hasProbe=await up.ffStatus();
 t.mock.method(up,'ffStatus',async()=>true);
 if(!hasProbe)t.mock.method(up,'probe',async file=>{
  const bytes=await fs.readFile(file);
  assert.equal(bytes.subarray(0,4).toString(),'RIFF');
  return {codec:'pcm_s16le',sampleRate:16000,bytes:bytes.length};
 });
 const wav=audioFixture();
 t.mock.method(global,'fetch',async url=>{
  assert.equal(url,'https://audio.example.org/song.wav');
  return new Response(wav,{headers:{'Content-Type':'audio/wav','Content-Length':String(wav.length)}});
 });
 let downloadStarted;
 const started=new Promise(resolve=>{downloadStarted=resolve;});
 let pause=true,calls=0;
 t.mock.method(acquisition,'downloadYouTube',async(track,video,folder,{signal,progress,validate})=>{
  assert.ok(track.videoIds.includes(video));assert.equal(video,'bbbbbbbbbbb');calls++;
  const filename=path.join(folder,video+'.wav');
  progress({bytes:Math.floor(wav.length/2),total:wav.length});downloadStarted();
  if(pause)await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  await fs.writeFile(filename,wav);await validate(filename);
  return {bytes:wav.length,path:filename,format:'wav',videoId:video};
 });
 const d=desktop(home);
 try{
  await d.opened;
  const {call}=d;
  assert.deepEqual(Object.fromEntries(Object.entries(d.options().webPreferences).filter(([k])=>['nodeIntegration','contextIsolation','sandbox'].includes(k))),{contextIsolation:true,nodeIntegration:false,sandbox:true});
  await assert.rejects(d.fromUntrusted,/Untrusted renderer/);
  let s=await call('snapshot');assert.equal(s.total,5);assert.equal(s.tracks.find(t=>t.id===direct.id).favorite,true);
  assert.equal(JSON.parse(await fs.readFile(library+'.v050-safety.bak','utf8')).token,old.token);
  await assert.rejects(()=>call('wizardMove','next'),/Complete the requirement/);
  await call('systemCheck','system');await call('wizardMove','next');
  const from=path.join(home,'watch-history.json');await fs.writeFile(from,JSON.stringify(input));d.setImport(from);
  let r=await call('import','history');assert.equal(r.added,0);
  await call('wizardMove','next');await call('aiSetup','llm',false);
  await call('wizardMove','next');await call('settings','performance',{performanceMode:'balanced'},'performance');
  await call('wizardMove','next');await call('aiTest','smoke',false);
  await call('wizardMove','next');await call('audioCheck','audio');
  await call('wizardMove','next');await call('settings','criteria',{minPlays:2},'criteria');await call('wizardMove','next');
  await assert.rejects(()=>call('historyStart','bad-scope','permitted-history',false),/Confirm the acquisition scope/);
  const promise=call('historyStart','bulk','permitted-history',true);
  await started;
  const concurrent=call('syncCheck','read-status');
  await assert.rejects(()=>call('historyStart','duplicate','permitted-history',true),/Another music task/);
  await concurrent;
  assert.equal(await call('stopTask','bulk','pause'),true);
  r=await promise;assert.equal(r.status,'paused');
  s=await call('snapshot');assert.equal(s.youtubeQueue.find(q=>q.id==='bbbbbbbbbbb').status,'retry');
  assert.equal(s.tracks.filter(t=>t.download).length,1);
  pause=false;r=await call('resume','resume');assert.equal(r.status,'completed');assert.equal(calls,2);
  s=await call('snapshot');assert.equal(s.tracks.filter(t=>t.download).length,2);
  assert.ok(s.wizard.completed.includes('automation'));
  const saved=s.tracks.find(t=>t.videoIds.includes('bbbbbbbbbbb'));
  const response=await d.media.get('ajosh-audio')(new Request('ajosh-audio://'+saved.id+'/original',{headers:{Range:'bytes=0-43'}}));
  assert.equal(response.status,206);assert.equal(Buffer.from(await response.arrayBuffer()).toString('ascii',0,4),'RIFF');
  assert.equal((await d.media.get('ajosh-audio')(new Request('ajosh-audio://not-a-track/original'))).status,404);
  assert.equal(await post('/pair','wrong'),401);assert.equal(await post('/pair',old.token),204);
  assert.equal((await call('syncCheck','paired')).received,null);
  const played=JSON.stringify([event('ddddddddddd','New song',6)]);
  assert.equal(await post('/events',old.token,played),200);
  assert.ok((await call('syncCheck','received')).received);
  await call('wizardMove','next');await call('wizardMove','next');await call('wizardMove','finish');
  const finished=JSON.parse(await fs.readFile(library,'utf8'));
  assert.equal(finished.wizard.finished,true);
  assert.equal(finished.overrides.ccccccccccc.kind,'other');assert.equal(finished.youtubeQueue.ccccccccccc.status,'failed');
  assert.equal(finished.token,old.token);assert.equal(finished.favorites[direct.id],true);
  assert.ok(d.events.some(list=>list.some(t=>t.id==='bulk'&&t.stage==='Downloading audio'&&t.current===Math.floor(wav.length/2))));
  assert.ok(d.events.some(list=>list.some(t=>t.id==='bulk'&&t.status==='paused')));
 }finally{
  d.app.emit('before-quit');await fs.rm(home,{recursive:true,force:true});
 }
});

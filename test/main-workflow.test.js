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
const chatgpt=require('../chatgpt');
const acquisition=require('../acquisition');
const up=require('../upgrades');

function desktop(home){
 const app=new EventEmitter(),paths=new Map([['appData',home],['music',home]]);
 const handlers=new Map(),media=new Map(),events=[];
 let window,windowOptions,selectedFile,clipboardText;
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
  safeStorage:{isEncryptionAvailable:()=>true,
   encryptString:value=>Buffer.from(Buffer.from(value).toString('base64')),
   decryptString:buffer=>Buffer.from(buffer.toString(),'base64').toString()},
  Tray,Menu:{buildFromTemplate:v=>v},nativeImage:{createFromPath(){}},shell:{openExternal:async()=>{}},clipboard:{writeText:value=>{clipboardText=value;}},dialog:{
   showOpenDialog:async()=>({canceled:!selectedFile,filePaths:[selectedFile]}),showErrorBox:(_t,e)=>{throw Error(e);}
  }};
 const original=Module._load;
 Module._load=function(name,...args){return name==='electron'?fake:original.call(this,name,...args);};
 try{require('../main');}finally{Module._load=original;}
 const call=(channel,...args)=>handlers.get(channel)({sender:window.webContents,senderFrame:window.webContents.mainFrame},...args);
 const fromUntrusted=()=>handlers.get('snapshot')({sender:window.webContents,senderFrame:{url:'https://example.com'}});
 return {app,opened,call,fromUntrusted,media,events,clipboard:()=>clipboardText,setImport:path=>{selectedFile=path;},options:()=>windowOptions};
}
function event(id,title,time){
 return {title:'Watched '+title,titleUrl:'https://www.youtube.com/watch?v='+id,time:'2026-12-01T00:00:'+String(time).padStart(2,'0')+'.000Z'};
}
let bridgePort;
function post(endpoint,token,body){
 return new Promise((resolve,reject)=>{
  assert.ok(bridgePort,'The isolated test bridge must be listening');
  const req=http.request({host:'127.0.0.1',port:bridgePort,path:endpoint,method:'POST',headers:{Authorization:'Bearer '+token}},res=>{
   res.resume();res.on('end',()=>resolve(res.statusCode));
  });req.on('error',reject);req.end(body);
 });
}
test('the desktop handlers preserve upgrades, guard IPC and run classification through validated audio with pause and resume',async t=>{
 const listen=http.Server.prototype.listen;
 t.mock.method(http.Server.prototype,'listen',function(port,...args){
  if(port===47831){port=0;this.once('listening',()=>{bridgePort=this.address().port;});}
  return listen.call(this,port,...args);
 });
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
  await call('systemCheck','system');await call('audioCheck','prepare-audio');await call('wizardMove','next');
  const from=path.join(home,'watch-history.json');await fs.writeFile(from,JSON.stringify(input));d.setImport(from);
  let r=await call('import','history');assert.equal(r.added,0);
  await call('wizardMove','next');await call('settings','criteria',{minPlays:2},'criteria');await call('wizardMove','ai');
  await call('aiSetup','llm',false);
  t.mock.method(ai,'recommendations',async(_model,prompt)=>{
   assert.match(prompt,/"plays":2/);return {recommendations:[{title:'Fresh suggestion',artist:'New Artist',reason:'Similar music'}]};
  });
  await call('analyzeTaste','taste-analysis');
  assert.equal((await call('snapshot')).tracks.filter(t=>t.download).length,0);
  await call('chooseDownloads','exclude-direct',[direct.id],false);
  s=await call('snapshot');assert.equal(s.downloadPreview.approved.ready,0);
  assert.equal(s.tracks.find(t=>t.id===direct.id).excluded,true);
  assert.equal(JSON.parse(await fs.readFile(library,'utf8')).downloadExcluded.aaaaaaaaaaa,true);
  await call('chooseDownloads','include-direct',[direct.id],true);
  await call('wizardMove','next');await call('confirmPlaylist','confirm-playlist');await call('wizardMove','next');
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
  assert.ok(s.wizard.completed.includes('downloads'));
  const saved=s.tracks.find(t=>t.videoIds.includes('bbbbbbbbbbb'));
  const response=await d.media.get('ajosh-audio')(new Request('ajosh-audio://'+saved.id+'/original',{headers:{Range:'bytes=0-43'}}));
  assert.equal(response.status,206);assert.equal(Buffer.from(await response.arrayBuffer()).toString('ascii',0,4),'RIFF');
  assert.equal((await d.media.get('ajosh-audio')(new Request('ajosh-audio://not-a-track/original'))).status,404);
  assert.equal(await post('/pair','wrong'),401);assert.equal(await post('/pair',old.token),204);
  assert.equal((await call('syncCheck','paired')).received,null);
  const played=JSON.stringify([event('ddddddddddd','New song',6)]);
  assert.equal(await post('/events',old.token,played),200);
  assert.ok((await call('syncCheck','received')).received);
  await call('wizardMove','next');await call('wizardMove','finish');
  const finished=JSON.parse(await fs.readFile(library,'utf8'));
  assert.equal(finished.wizard.finished,true);
  assert.equal(finished.overrides.ccccccccccc.kind,'other');assert.equal(finished.youtubeQueue.ccccccccccc.status,'failed');
  assert.equal(finished.token,old.token);assert.equal(finished.favorites[direct.id],true);
  assert.ok(d.events.some(list=>list.some(t=>t.id==='bulk'&&t.stage==='Downloading audio'&&t.current===Math.floor(wav.length/2))));
  assert.ok(d.events.some(list=>list.some(t=>t.id==='bulk'&&t.status==='paused')));

  await call('chatgptCopy','manual-sample',true);
  const testPrompt=JSON.parse(d.clipboard().split('\n').at(-1));
  const music={id:'1',kind:'music',title:'Let It Be',artist:'The Beatles',genre:'',language:'',mood:''};
  await assert.rejects(()=>call('chatgptImport','wrong-batch',JSON.stringify({batchId:'wrong',items:[music]})),/different batch/);
  await call('chatgptImport','sample-reply',JSON.stringify({batchId:testPrompt.batchId,items:[music]}));
  s=await call('snapshot');
  assert.equal(s.wizard.evidence.test.usable,1);
  assert.equal(s.settings.aiProvider,'chatgpt-json');

  const manualHistory=JSON.stringify([event('eeeeeeeeeee','Fifth recording',8),event('eeeeeeeeeee','Fifth recording',9)]);
  assert.equal(await post('/events',old.token,manualHistory),200);
  await call('chatgptCopy','copy-real-batch',false);
  const manualPrompt=JSON.parse(d.clipboard().split('\n').at(-1));
  assert.equal(manualPrompt.items.length,1);
  assert.equal(manualPrompt.items[0].id,'1');
  assert.ok(!d.clipboard().includes('eeeeeeeeeee'));
  await assert.rejects(()=>call('chatgptImport','missing-result',JSON.stringify({batchId:manualPrompt.batchId,items:[]})),/exactly one/);
  r=await call('chatgptImport','real-reply',JSON.stringify({batchId:manualPrompt.batchId,items:[{...music,title:'Fifth recording',artist:'Artist'}]}));
  assert.equal(r.applied,1);
  assert.equal((await call('snapshot')).tracks.find(t=>t.videoIds.includes('eeeeeeeeeee')).kind,'music');

  await call('recommendImport','suggestions',JSON.stringify({recommendations:[
   {title:'Apricot official audio',artist:'Artist',reason:'Already present'},
   {title:'Suggested song',artist:'Artist',reason:'Similar sound'},
  ]}));
  s=await call('snapshot');
  assert.ok(s.recommendations.some(x=>x.title==='Suggested song'));
  const recommended=s.recommendations.find(x=>x.title==='Suggested song');
  await call('addRecommendation','add-recommendation',recommended.id);
  assert.equal((await call('snapshot')).tracks.find(t=>t.id===recommended.id).download,null);
  t.mock.method(up,'discover',async()=>({url:'https://audio.example.org/song.wav',provider:'Jamendo'}));
  await call('recommendSource','find-source',recommended.id);
  assert.equal((await call('snapshot')).tracks.find(t=>t.id===recommended.id).download,null);
  await call('recommendSave','licensed-recording',recommended.id);
  s=await call('snapshot');
  const newTrack=s.tracks.find(x=>x.id===recommended.id);
  assert.ok(newTrack?.download);
  assert.equal(newTrack.plays,0);
  assert.equal((await d.media.get('ajosh-audio')(new Request('ajosh-audio://'+recommended.id+'/original'))).status,200);
  t.mock.method(chatgpt,'signIn',async()=>({clientId:'oaiapp_mock',sub:'person',email:'person@example.org',
   accessToken:'mock-access-token',refreshToken:'mock-refresh-token',expiresAt:Date.now()+3600000}));
  t.mock.method(chatgpt,'models',async()=>[{id:'available-model',name:'Available model'}]);
  let failVerification=true;
  const chatgptClassify=t.mock.method(chatgpt,'classify',async(session,model,items)=>{
   if(failVerification)throw new ai.AIError('SYSTEMIC','ChatGPT analysis failed (HTTP 400). input must be an array.');
   assert.equal(session.accessToken,'mock-access-token');
   assert.equal(model,'available-model');
   return {valid:new Map(items.map(item=>[item.id,{...item,kind:'music',genre:'',language:'',mood:''}])),errors:new Map()};
  });
  await call('chatgptConnect','connect-chatgpt',true,'');
  s=await call('snapshot');assert.equal(s.chatgpt.connected,true);assert.notEqual(s.settings.aiProvider,'chatgpt');
  await assert.rejects(()=>call('chatgptVerify','failed-verification','available-model'),/HTTP 400.*input must be an array/);
  s=await call('snapshot');assert.notEqual(s.settings.aiProvider,'chatgpt');
  assert.ok(s.tasks.some(task=>task.id==='failed-verification'&&task.status==='failed'&&task.reason.includes('input must be an array')));
  failVerification=false;
  await call('chatgptVerify','verify-chatgpt','available-model');
  s=await call('snapshot');
  assert.equal(s.settings.aiProvider,'chatgpt');
  assert.equal(s.chatgpt.email,'person@example.org');
  assert.ok(!JSON.stringify(s).includes('mock-access-token'));
  assert.ok(!(await fs.readFile(library,'utf8')).includes('mock-refresh-token'));
  const directHistory=JSON.stringify([event('fffffffffff','Sixth recording',10),event('fffffffffff','Sixth recording',11)]);
  assert.equal(await post('/events',old.token,directHistory),200);
  r=await call('historyStart','chatgpt-history','approved',true);
  assert.equal(r.classified,0);
  assert.ok(r.summary.alreadySaved>=2);
  assert.equal(chatgptClassify.mock.callCount(),2);
  s=await call('snapshot');
  assert.equal(s.tracks.find(x=>x.videoIds.includes('fffffffffff')).reviewState,'pending');
  r=await call('reviewTracks','chatgpt-review',['fffffffffff',direct.id]);
  assert.equal(r.completed,1);
  assert.equal(chatgptClassify.mock.callCount(),3);
  assert.equal((await call('snapshot')).tracks.find(x=>x.videoIds.includes('fffffffffff')).kind,'music');
  await call('useLocalRules','rules-only');
  s=await call('snapshot');
  assert.equal(s.settings.aiProvider,'rules');
  assert.equal(s.wizard.evidence.ai.model,null);
  assert.equal((await call('historyStart','rules-history','approved',true)).classified,0);
  assert.equal(chatgptClassify.mock.callCount(),3);
  const unresolved=JSON.stringify([event('ggggggggggg','Track 01',12),event('ggggggggggg','Track 01',13)]);
  assert.equal(await post('/events',old.token,unresolved),200);
  await call('classify','edit-track','ggggggggggg','music','Moon Song','Marina');
  const edited=(await call('snapshot')).tracks.find(x=>x.videoIds.includes('ggggggggggg'));
  assert.equal(edited.artist,'Marina');
  assert.equal(edited.title,'Moon Song');
  assert.deepEqual(edited.review,[]);


 }finally{
  d.app.emit('before-quit');await fs.rm(home,{recursive:true,force:true});
 }
});

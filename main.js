const {app,BrowserWindow,ipcMain,dialog,Tray,Menu,nativeImage,shell,session,protocol,clipboard}=require('electron');
const path=require('node:path'),fs=require('node:fs'),fsp=require('node:fs/promises'),http=require('node:http'),crypto=require('node:crypto'),os=require('node:os');const {Readable}=require('node:stream');
const {pathToFileURL}=require('node:url');
const {createTasks}=require('./tasks'),wizard=require('./wizard'),selection=require('./selection');
const core=require('./core'),ai=require('./ai'),up=require('./upgrades'),engine=require('./ai-engine'),acquisition=require('./acquisition'),history=require('./history-automation');
// The installer's smoke test never opens or migrates the real library.
const setupSmoke=process.argv.includes('--ajosh-setup-smoke');
const smokeDir=setupSmoke?fs.mkdtempSync(path.join(process.env.AJOSH_SETUP_SMOKE_DIR||os.tmpdir(),'ajosh-profile-')):null;
const smokeResult=setupSmoke&&process.env.AJOSH_SETUP_SMOKE_DIR?path.join(process.env.AJOSH_SETUP_SMOKE_DIR,'result.json'):null;
app.setPath('userData',setupSmoke?smokeDir:path.join(app.getPath('appData'),'music-agent'));
if(setupSmoke)app.setPath('sessionData',smokeDir);
app.setAppUserModelId('com.ajosh.musicagent');
protocol.registerSchemesAsPrivileged([{scheme:'ajosh-audio',privileges:{standard:true,secure:true,stream:true,supportFetchAPI:true}}]);
let state,file,win,tray,server,timer,quitting=false,running=false,aiBusy=false,aiMessage='',bridge='Starting',progress={},controller,setupBusy=false,ffmpeg=false,setupMessage='',lastUpdate=0,rowsCache=null,queueBusy=false,ytStatus={available:false};
const entryURL=pathToFileURL(path.join(__dirname,'index.html')).href;
let system=null,runtime=null,currentWork=null;
const tasks=createTasks(items=>{if(win&&!win.isDestroyed())win.webContents.send('tasks',items);});
const live=()=>({ffmpeg,youtubeTools:ytStatus});
function work(name,id,fn,{user=true,cancellable=true,exclusive=true}={}){
 return tasks.run(name,{id,user,cancellable,group:exclusive?'processing':null},async task=>{
  if(exclusive){currentWork=task;controller={signal:task.signal};}
  try{return await fn(task);}finally{if(exclusive){currentWork=null;controller=null;progress={};update(true);}}
 });
}
function background(name, fn) {
 if(currentWork)return;
 work(name,undefined,fn,{user:false}).catch(e=>{log(name+': '+e.message);save();update(true);});
}
function diskInfo(folder){
 let current=path.resolve(folder);
 for(;;){try{return fs.statfsSync(current);}catch(error){const parent=path.dirname(current);if(parent===current)throw error;current=parent;}}
}
function audioBudget(){
 const remaining=selection.budget(state.settings,[...Object.values(state.downloads),...Object.values(state.videoDownloads),...Object.values(state.enhanced)],diskInfo(state.settings.folder));
 if(remaining<=0){const error=Error('Music storage is full or has reached its configured limit.');error.code='STORAGE';throw error;}
 return remaining;
}
function resourcePolicy(){
 const model=runtime?.loaded?.find(m=>m.name===state.settings.aiModel);
 return {free:os.freemem(),total:os.totalmem(),batchLimit:state.settings.batchLimit||12,
  parallelLimit:state.settings.parallelLimit||2,parallelCap:model?.size_vram>0&&os.totalmem()>=16*1024**3?2:1};
}
function recommendMode(){return os.totalmem()<12*1024**3||os.freemem()<3*1024**3?'eco':'balanced';}
async function checkAudio(){
 [ytStatus,ffmpeg]=await Promise.all([acquisition.status(),up.ffStatus()]);update(true);
 return {youtubeTools:ytStatus,ffmpeg};
}
async function checkSystem(){
 const [tools,local]=await Promise.all([checkAudio(),ai.status()]);
 runtime={...local,recommended:ai.recommend(local.models,state.settings.modelChoice,state.settings.aiModel)};
 let gpus=[];
 if(process.platform==='win32'){
  const exec=require('node:util').promisify(require('node:child_process').execFile);
  try{
   const cmd='@(Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name) | ConvertTo-Json -Compress';
   const {stdout}=await exec(path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command',cmd],{windowsHide:true,timeout:7000});
   gpus=[JSON.parse(stdout)].flat().filter(x=>typeof x==='string');
  }catch{}
 }
 const disk=diskInfo(state.settings.folder);
 system={cpu:os.cpus()[0]?.model||os.arch(),cores:os.cpus().length,ram:os.totalmem(),free:os.freemem(),storage:disk.bavail*disk.bsize,gpus,
  recommendation:recommendMode(),ollamaInstalled:local.available||ai.detectInstall(),...tools};
 state.wizard.evidence.welcome=new Date().toISOString();save();update(true);
 return system;
}
const log=msg=>{state.logs.unshift({time:new Date().toISOString(),message:String(msg).slice(0,600)});state.logs=state.logs.slice(0,300);};
function save(){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(state));fs.renameSync(tmp,file);rowsCache=null;}
function rows(){return rowsCache??=core.tracks(state).map(t=>({...t,favorite:!!state.favorites[t.id],enhanced:state.enhanced[t.id]||null,metadata:state.metadata[t.id]||null,job:state.jobs[t.id]||t.videoIds.map(v=>state.youtubeQueue?.[v]).find(j=>j&&j.status==='failed')||null}));}
function snapshot(){return {tracks:rows(),settings:{...state.settings,jamendoId:state.settings.jamendoId},total:Object.keys(state.events).length,logs:state.logs,lastRun:state.lastRun,bridge,running,aiBusy,aiMessage,progress,queueBusy,setupBusy,setupMessage,ffmpeg,resources:{ram:os.totalmem(),free:os.freemem(),cpu:os.cpus().length,load:os.loadavg()[0]},analytics:up.analytics(rows()),version:require('./package.json').version,aiStats:state.aiStats||{},aiEligible:candidates().length,aiFailures:Object.values(state.aiFailures||{}).slice(-30),youtubeQueue:Object.entries(state.youtubeQueue||{}).slice(-40).map(([id,q])=>({id,title:rows().find(t=>t.videoIds.includes(id))?.title,...q})),youtubeTools:ytStatus,historyPlan:history.plan(rows(),state.youtubeQueue,state.settings.minPlays,t=>selection.matches(t,state.settings)),youtubeCounts:history.counts(state.youtubeQueue),extensionLastSync:state.extensionLastSync||null,extensionPairedAt:state.extensionPairedAt||null,wizard:wizard.view(state,live()),tasks:tasks.list(),system,runtime,playlists:state.playlists,selection:selection.preview(rows(),state.settings),effectivePolicy:engine.policy(state.settings.performanceMode,resourcePolicy())};}
function update(force=false){if(!force&&Date.now()-lastUpdate<250)return;lastUpdate=Date.now();if(win&&!win.isDestroyed())win.webContents.send('update',snapshot());}
function reg(n,fn){ipcMain.handle(n,async(e,...args)=>{if(e.sender!==win?.webContents||e.senderFrame!==e.sender.mainFrame||e.senderFrame?.url!==entryURL)throw Error('Untrusted renderer');return fn(...args);});}
function track(id){const t=rows().find(x=>x.id===id);if(!t)throw Error('Track not found');return t;}
function job(id,status,message=''){state.jobs[id]={status,message,time:new Date().toISOString()};rowsCache=null;}
let lastTaskReport=0;
function report(stage,current,total,detail='',more={}){
 const was=progress;progress={stage,current,total,detail,...more};
 if(stage!==was.stage||detail!==was.detail||more.status!==was.status||current===total||Date.now()-lastTaskReport>=135){
  lastTaskReport=Date.now();currentWork?.progress(stage,current,total,more.status||'running',detail);
 }
}
function checkStop(){controller?.signal.throwIfAborted();}
async function importFile(p){const stat=await fsp.stat(p);if(stat.size>250*1024*1024)throw Error('History file exceeds 250 MB.');report('Reading listening history',null,null,'Opening Takeout JSON');const data=JSON.parse(await fsp.readFile(p,'utf8'));if(!Array.isArray(data))throw Error('Expected Takeout JSON array');const staged={events:{}};for(let i=0;i<data.length;i+=3000){checkStop();core.importEvents(staged,core.parseHistory(data.slice(i,i+3000)));report('Importing listening history',Math.min(i+3000,data.length),data.length,'Watch events');await new Promise(r=>setImmediate(r));}checkStop();const added=core.importEvents(state,Object.values(staged.events));log(`Imported ${added} new events.`);save();report('Importing listening history',data.length,data.length,'Imported watch events');update(true);return added;}

async function analyze(t){
 const r=await ai.analyze(state.settings.aiModel,{id:t.id,title:t.title,artist:t.artist,kind:t.kind},{signal:controller?.signal});
 if(!t.videoIds.some(v=>state.overrides[v])){for(const v of t.videoIds)state.overrides[v]={...r,classificationSource:'ai',metadataChecked:true};delete state.aiFailures[t.id];save();}
}
function candidates(){
 const s=state.settings;
 return rows().filter(t=>{
  if(t.plays<s.minPlays||state.aiFailures[t.id]?.exhausted)return false;
  if(t.kind==='unknown')return !t.source&&!t.download&&!t.videoIds.every(v=>state.overrides[v]);
  return t.kind==='music'&&((s.languages.length&&!t.language)||(s.genres.length&&!t.genre))&&
   t.videoIds.some(v=>!state.overrides[v]?.metadataChecked);
 });
}
function commitClassifications(records,test,retry){
 let changed=false;
 for(const {item,value} of records){
  for(const v of item.videoIds){
   const old=state.overrides[v]||{};
   if(item.kind==='unknown'){
    if(old.kind&&!(retry&&old.classificationSource==='ai'&&old.kind==='unknown'))continue;
    state.overrides[v]={...value,classificationSource:'ai',metadataChecked:true};
   }else{
    if(test||old.metadataChecked)continue;
    state.overrides[v]={...old,kind:item.kind,title:item.title,artist:item.artist,language:old.language||value.language,genre:old.genre||value.genre,
     mood:old.mood||value.mood,metadataChecked:true};
   }
   changed=true;
  }
  if(changed)delete state.aiFailures[item.id];
 }
 if(changed)save();
}
async function runClassification(limit=Infinity,test=false,retry=false){
 if(!state.settings.aiModel)throw Error('Set up the local AI model first');
 let items=candidates().slice(0,limit);
 if(test){
  if(retry){const old=state.wizard.evidence.test?.retryIds||[];items=rows().filter(t=>old.includes(t.id));}
  else if(items.length<limit){
   const ids=new Set(items.map(t=>t.id));
   items=items.concat(rows().filter(t=>t.kind!=='other'&&!ids.has(t.id)).slice(0,limit-items.length));
  }
  if(!items.length)throw Error('No eligible tracks for this classification test.');
 }
 const testRows=[];const started=Date.now();aiBusy=true;
 state.aiStats={status:'running',total:items.length,completed:0,failed:0,remaining:items.length,started:new Date().toISOString(),mode:state.settings.performanceMode||'balanced'};update(true);
 try{
 const result=await engine.classifyQueue(items,{mode:state.settings.performanceMode||'balanced',signal:controller.signal,
   infer:(batch,signal)=>ai.analyzeBatch(state.settings.aiModel,batch.map(t=>({id:t.id,title:t.title,artist:t.artist,kind:t.kind})),{signal}),
   commit:async records=>{
    if(test)for(const {item,value} of records)testRows.push({id:item.id,title:item.title,kind:value.kind});
    commitClassifications(records,test,retry);
   },
   resource:resourcePolicy,
   onProgress:v=>{state.aiStats={...state.aiStats,...v,status:v.paused?'paused':v.failed?'partial':'running',tracksPerMinute:v.elapsedSeconds>0?Math.round(v.completed*60/v.elapsedSeconds*10)/10:0,etaSeconds:v.completed>0?Math.round(v.remaining*v.elapsedSeconds/v.completed):null};aiMessage=`${v.completed}/${v.total} classified · ${v.failed} failed`;report(v.paused?'Waiting for available system memory':v.inFlight?'Waiting for local AI':'Classifying songs',v.done,v.total,v.reason||aiMessage,{rate:state.aiStats.tracksPerMinute,status:v.attempts&&!v.inFlight&&!v.paused?'retrying':'running'});update();}});
 for(const f of result.failures){if(test&&f.item.kind!=='unknown')continue;const old=state.aiFailures[f.item.id]||{attempts:0};state.aiFailures[f.item.id]={id:f.item.id,title:f.item.title,reason:f.reason,attempts:old.attempts+1,exhausted:true,time:new Date().toISOString()};}
 const status=result.cancelled?'cancelled':result.paused?'paused':result.failed?'partial':'completed';
 state.aiStats={...state.aiStats,...result,status,tracksPerMinute:result.elapsedSeconds>0?Math.round(result.completed*60/result.elapsedSeconds*10)/10:0,finished:new Date().toISOString()};
 log(`AI ${status}: ${result.completed} valid, ${result.failed} failed, ${result.remaining} pending. ${result.reason||''}`);
 if(test){
  const prior=retry?state.wizard.evidence.test:null;
  const results=new Map((prior?.rows||[]).map(x=>[x.id,x]));
  for(const x of testRows)results.set(x.id,x);
  for(const f of result.failures)results.set(f.item.id,{id:f.item.id,title:f.item.title,kind:'failed',reason:f.reason});
  const all=[...results.values()];
  state.wizard.evidence.test={model:state.settings.aiModel,usable:all.filter(x=>['music','other'].includes(x.kind)).length,
   failed:all.filter(x=>x.kind==='failed').length,unresolved:all.filter(x=>x.kind==='unknown').length,
   retryIds:[...new Set([...all.filter(x=>['failed','unknown'].includes(x.kind)).map(x=>x.id),...items.filter(t=>!results.has(t.id)).map(t=>t.id)])],rows:all};
 }
 save();return result;
 }catch(e){state.aiStats={...state.aiStats,status:controller?.signal.aborted?'cancelled':'failed',reason:e.message,finished:new Date().toISOString()};log('AI failed: '+e.message);save();throw e;}
 finally{aiBusy=false;aiMessage='';update(true);}
}

async function processDownload(t){
 if(!ffmpeg)ffmpeg=await up.ffStatus();
 if(!ffmpeg)throw Error('Verify FFmpeg and FFprobe before downloading audio.');
 const maxBytes=audioBudget();
 job(t.id,'downloading');save();
 try{
  let metadata;
  const d=await core.download(t,state.settings.folder,fetch,{maxBytes,signal:controller?.signal,
   progress:p=>report('Downloading audio',p.bytes,p.total,t.title,{speed:p.speed}),
   validate:ffmpeg?async p=>{report('Validating downloaded audio',null,null,t.title);metadata=await up.probe(p,controller?.signal);}:undefined});
  if(ffmpeg&&!metadata)metadata=await up.probe(d.path,controller?.signal);
  state.downloads[t.id]=d;if(metadata)state.metadata[t.id]=metadata;
  job(t.id,'saved');log('Saved '+t.title);save();return d;
 }catch(e){job(t.id,controller?.signal.aborted?'interrupted':'failed',e.message);save();throw e;}
}
async function enhanceTrack(t){if(!t.download)throw Error('Download an audio file first');if(!ffmpeg)throw Error('Install FFmpeg in Setup');const maxBytes=audioBudget();job(t.id,'enhancing');save();try{state.enhanced[t.id]=await up.enhance(t.download.path,state.settings.preset,p=>report('Enhancement',p,100,t.title),controller?.signal,maxBytes);job(t.id,'saved');log('Enhanced '+t.title+'; original preserved');}catch(e){job(t.id,'failed',e.message);throw e;}finally{save();update(true);}}
function enqueueHistory(){const n=history.enqueue(rows(),state);if(n){log(`History: queued ${n} eligible songs.`);save();update(true);}return n;}
async function runCycle(force=false,{guided=false}={}){
 if(!force&&!state.settings.master)return;
 running=true;update(true);
 let status='completed',reason='',failures=0,saved=0;
 report('Scanning listening history',null,null);
 try{
  enqueueHistory();
  if((guided||state.settings.aiAuto)&&state.settings.aiModel){
   runtime=await ai.status();
   const result=await runClassification();
   failures+=result.failed;
   if(result.paused){status='paused';reason=result.reason;return {status,reason,failures,saved};}
   checkStop();
  }
  enqueueHistory();
  if(state.settings.discover&&state.settings.jamendoId){
   const pending=rows().filter(t=>t.kind==='music'&&selection.matches(t,state.settings)&&!t.source&&!t.download);
   for(const [i,t] of pending.entries()){
    checkStop();report('Finding licensed audio',i,pending.length,t.title);
    try{
     const source=await up.discover(t,state.settings.jamendoId);
     if(source){state.sources[t.id]=source;job(t.id,'ready');}
     else job(t.id,'unavailable','No unique exact licensed match');
     save();
    }catch(e){failures++;log('Discovery: '+e.message);break;}
    await require('node:timers/promises').setTimeout(500,undefined,{signal:controller.signal});
   }
  }
  if(force||state.settings.auto){
   const direct=rows().filter(t=>selection.matches(t,state.settings)&&t.source&&!t.download);
   for(const [i,t] of direct.entries()){
    checkStop();report('Processing approved sources',i,direct.length,t.title);
    try{await processDownload(t);saved++;}catch(e){if(e.code==='STORAGE')throw e;checkStop();failures++;log('Download failed: '+t.title+' — '+e.message);}
   }
  }
  if((state.settings.youtubeHistoryAuto||state.settings.youtubeAuto)&&state.settings.youtubePermission){
   const q=await runYouTubeQueue(force,null,{all:guided||force});
   failures+=q?.failures||0;saved+=q?.saved||0;
   if(q?.status==='paused'){status='paused';reason=q.reason;return {status,reason,failures,saved};}
  }
  if(state.settings.enhance&&ffmpeg){
   for(const t of rows().filter(t=>t.download&&!t.enhanced)){
    checkStop();try{await enhanceTrack(t);}catch(e){checkStop();failures++;log('Enhancement failed: '+e.message);}
   }
  }
  checkStop();
  status=failures?'completed-with-failures':'completed';
  reason=failures?failures+' failed or awaiting retry. Open Downloads or Diagnostics.':'Saved '+saved+' new tracks.';
  if(guided){state.wizard.evidence.automation={status,saved,failures,time:new Date().toISOString()};state.wizard.pendingAutomation=false;}
  return {status,reason,failures,saved};
 }catch(e){
  status=controller?.signal.aborted?(controller.signal.reason?.code==='TASK_PAUSED'?'paused':'cancelled'):e.code==='STORAGE'?'paused':'failed';reason=e.message;
  if(status==='failed')throw e;
  return {status,reason,failures,saved};
 }finally{
  running=false;
  if(status==='paused'||(guided&&status==='failed'))state.settings.master=false;
  state.lastRun=new Date().toISOString();state.lastCycleStatus=status;
  log('Automation '+status+(reason?': '+reason:'.'));save();update(true);
 }
}
async function runAIOnly(limit=10,test=false,retry=false){
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Choose a limit from 1 to 100');
 running=true;update(true);
 try{
  runtime=await ai.status();
  const r=await runClassification(limit,test,retry);
  const failedTest=test&&(!r.completed||state.wizard.evidence.test.usable<1);
  return {...r,status:r.cancelled?'cancelled':r.paused?'paused':r.failed||failedTest?'completed-with-failures':'completed',
   reason:failedTest?'No usable classifications. Retry the test after checking local AI.':r.reason};
 }finally{running=false;save();update(true);}
}
function queueYouTube(video){
 if(!/^[\w-]{11}$/.test(video)||!state.settings.youtubeAuto||!state.settings.youtubePermission)return;
 if(state.videoDownloads?.[video]||state.youtubeQueue[video])return;
 state.youtubeQueue[video]={status:'pending',attempts:0,time:new Date().toISOString(),message:'Waiting for identified music'};
}
async function runYouTubeQueue(force=false,onlyVideo=null,{all=false,singlePermission=false}={}){
 if((!singlePermission&&!state.settings.youtubePermission)||(!force&&!state.settings.master))return;
 const byVideo=new Map(rows().flatMap(t=>t.videoIds.map(id=>[id,t])));
 const pending=Object.entries(state.youtubeQueue).filter(([id,q])=>{
  if(onlyVideo&&id!==onlyVideo)return false;
  if(!onlyVideo&&q.origin==='history'&&!state.settings.youtubeHistoryAuto)return false;
  if(!onlyVideo&&q.origin!=='history'&&q.origin!=='manual'&&!state.settings.youtubeAuto)return false;
  if(q.status==='waiting-review')return byVideo.get(id)?.kind==='music';
  if(q.status==='skipped')return ['Outside current selection','Below current minimum play count'].includes(q.message)&&selection.matches(byVideo.get(id)||{},state.settings);
  return ['pending','retry'].includes(q.status)&&(onlyVideo||!q.nextTry||Date.now()>Date.parse(q.nextTry));
 });
 if(!pending.length)return {status:'completed',failures:0,saved:0};
 queueBusy=true;update(true);let failures=0,saved=0;
 function commit(q,status,message){Object.assign(q,{status,message});save();update(true);}
 try{
  await checkAudio();
  if(!ytStatus.available||!ffmpeg)return {status:'paused',reason:'Audio tools are unavailable. Verify yt-dlp, FFmpeg and FFprobe, then resume.'};
  const batch=all?pending:pending.slice(0,5);
  for(const [i,[video,q]] of batch.entries()){
   checkStop();
   if(!singlePermission&&!state.settings.youtubePermission)throw Error('Audio acquisition permission was revoked.');
   report('Processing permitted downloads',i,batch.length,byVideo.get(video)?.title||video);
   let t=byVideo.get(video);
   if(!t||t.kind==='other'){commit(q,'skipped','Not identified as music');continue;}
   if(t.kind==='unknown'&&q.status!=='waiting-review'&&state.settings.aiModel&&os.freemem()>1.5*1024**3){
    try{await analyze(t);t=rows().find(x=>x.videoIds.includes(video))||t;}
    catch(e){checkStop();failures++;q.attempts++;q.nextTry=new Date(Date.now()+300000).toISOString();commit(q,q.attempts>=3?'failed':'retry','Identification: '+e.message.slice(0,180));continue;}
   }
   if(t.kind!=='music'){commit(q,'waiting-review','Review this song in the library');continue;}
   if(!onlyVideo&&q.origin!=='manual'&&!selection.matches(t,state.settings)){commit(q,'skipped','Outside current selection');continue;}
   if(t.download||state.downloads[t.id]||state.videoDownloads[video]||t.videoIds.some(v=>state.videoDownloads[v])){commit(q,'saved','Already saved');continue;}
   const maxBytes=audioBudget();
   q.attempts++;commit(q,'downloading','Retrieving permitted audio');
   try{
        let metadata;
    const d=await acquisition.downloadYouTube(t,video,state.settings.folder,{maxBytes,quality:state.settings.quality,signal:controller.signal,
     progress:p=>report('Downloading audio',p.bytes,p.total,t.title),
     validate:async p=>{report('Validating downloaded audio',null,null,t.title);metadata=await up.probe(p,controller.signal);}});
    state.metadata[t.id]=metadata;
    state.videoDownloads[video]=d;log('Saved original audio: '+t.title);
    commit(q,'saved','Saved original source audio');saved++;
   }catch(e){
    if(controller.signal.aborted){q.attempts--;q.nextTry='';commit(q,'retry','Interrupted. Ready to resume');checkStop();}
    failures++;q.nextTry=new Date(Date.now()+Math.min(60,5*q.attempts)*60000).toISOString();
    commit(q,q.attempts>=3?'failed':'retry',e.message.slice(0,250));log('Audio retrieval: '+t.title+' — '+e.message);
   }
  }
  return {status:failures?'completed-with-failures':'completed',failures,saved,reason:failures?failures+' downloads failed or are waiting to retry.':''};
 }finally{queueBusy=false;save();update(true);}
}
function startBridge(){server=http.createServer((req,res)=>{const origin=req.headers.origin||'',allowed=/^chrome-extension:\/\/[a-p]{32}$/.test(origin);if(allowed){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');}if(req.method==='OPTIONS'&&allowed){res.writeHead(204).end();return;}if(req.method!=='POST'||!['/events','/pair'].includes(req.url)){res.writeHead(404).end();return;}const auth=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+state.token);if(auth.length!==expected.length||!crypto.timingSafeEqual(auth,expected)){res.writeHead(401).end();return;}if(req.url==='/pair'){state.extensionPairedAt=new Date().toISOString();save();update(true);res.writeHead(204).end();return;}let buf='';req.on('data',c=>{buf+=c;if(buf.length>200000)req.destroy();});req.on('end',()=>{try{const events=core.parseHistory(JSON.parse(buf));const fresh=events.filter(e=>!state.events[e.key]);const n=core.importEvents(state,events);if(n){state.extensionLastSync=new Date().toISOString();state.extensionPairedAt=state.extensionLastSync;for(const e of fresh)queueYouTube(e.id);save();update(true);if(state.settings.youtubeAuto)setImmediate(()=>background('New listening activity',()=>runYouTubeQueue()));}res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({added:n}));}catch{res.writeHead(400).end();}});});server.on('error',e=>{bridge='Unavailable: '+e.message;update(true);});server.listen(47831,'127.0.0.1',()=>{bridge='Listening on 127.0.0.1:47831';update(true);});}
const mime={'.mp3':'audio/mpeg','.flac':'audio/flac','.m4a':'audio/mp4','.wav':'audio/wav','.ogg':'audio/ogg','.aac':'audio/aac','.webm':'audio/webm','.opus':'audio/ogg','.mp4':'audio/mp4'};
async function media(req){try{const u=new URL(req.url);if(!['/enhanced','/original'].includes(u.pathname)||!['HEAD','GET'].includes(req.method))return new Response(null,{status:404});const t=track(u.hostname),p=u.pathname==='/enhanced'?t.enhanced?.path:t.download?.path;if(!p||!mime[path.extname(p).toLowerCase()])return new Response(null,{status:404});const {size}=await fsp.stat(p);let start=0,end=size-1,status=200;const range=req.headers.get('range');if(range){const m=range.match(/^bytes=(\d+)-(\d*)$/);if(!m)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),size-1):size-1;if(start>end||start>=size)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});status=206;}const headers={'Content-Type':mime[path.extname(p).toLowerCase()],'Accept-Ranges':'bytes','Content-Length':String(end-start+1)};if(status===206)headers['Content-Range']=`bytes ${start}-${end}/${size}`;return new Response(req.method==='HEAD'?null:Readable.toWeb(fs.createReadStream(p,{start,end})),{status,headers});}catch{return new Response(null,{status:404});}}
function createWindow(){win=new BrowserWindow({show:!setupSmoke,width:1280,height:850,minWidth:700,minHeight:540,backgroundColor:'#101312',title:'AJOSH Music Agent',icon:path.join(__dirname,'icon.png'),webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:!setupSmoke}});const loaded=win.loadFile(path.join(__dirname,'index.html'));win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.on('will-attach-webview',e=>e.preventDefault());win.on('close',e=>{if(!quitting&&tray){e.preventDefault();win.hide();}});return loaded;}
function register(){
 function operation(channel,name,fn,options){reg(channel,(id,...args)=>work(name,id,task=>fn(task,...args),options));}
 const read={exclusive:false,cancellable:false};
 const persist=()=>{save();update(true);};
 reg('snapshot',snapshot);
 operation('systemCheck','Checking your computer',checkSystem,read);
 operation('import','Importing listening history',async()=>{
  const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'JSON history',extensions:['json']}]});
  return r.canceled?{status:'cancelled'}:{added:await importFile(r.filePaths[0])};
 });
 operation('folder','Choosing music storage',async()=>{
  const r=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory']});
  if(r.canceled)return {status:'cancelled'};
  state.settings.folder=r.filePaths[0];persist();return {folder:state.settings.folder};
 },{cancellable:false});
 operation('settings','Saving settings',(_task,input,section)=>{
  const s=selection.preferences(input,state.settings);
  if(Object.hasOwn(up.filters,input.preset))s.preset=input.preset;
  if(s.aiModel!==state.settings.aiModel||s.modelChoice!==state.settings.modelChoice&&s.modelChoice!=='auto'&&s.modelChoice!==s.aiModel){
   delete state.wizard.evidence.ai;delete state.wizard.evidence.test;
  }
  state.settings=s;
  if(section==='criteria')state.wizard.evidence.criteria=new Date().toISOString();
  if(section==='performance')state.wizard.evidence.performance=s.performanceMode;
  persist();
 },read);
 reg('selectionPreview',input=>selection.preview(rows(),selection.preferences(input,state.settings)));
 reg('wizardMove',action=>{const result=wizard.navigate(state,live(),action);persist();return result;});
 operation('aiStatus','Checking local AI',async()=>{const local=await ai.status();runtime={...local,recommended:ai.recommend(local.models,state.settings.modelChoice,state.settings.aiModel)};update(true);return runtime;},read);
 operation('aiSetup','Setting up local AI',async({signal},approve)=>{
  aiBusy=true;update(true);
  const layers=new Map();
  try{
   const model=await ai.setup((stage,completed,total,digest)=>{
    if(digest&&total>0){
     layers.set(digest,{completed:completed||0,total});
     const values=[...layers.values()];
     report('Downloading local model',values.reduce((n,x)=>n+x.completed,0),values.reduce((n,x)=>n+x.total,0),stage);
    } else {report(stage,null,null);}
   },state.settings.modelChoice,{previous:state.settings.aiModel,approve:approve===true,signal});
   state.settings.aiModel=model;state.wizard.evidence.ai={model,time:new Date().toISOString()};
   runtime=await ai.status();log('Verified local inference with '+model);persist();return {model};
  }finally{aiBusy=false;update(true);}
 });
 operation('aiTest','Testing song classification',(_task,retry)=>runAIOnly(10,true,retry===true));
 operation('aiBatch','Classifying songs',(_task,limit)=>runAIOnly(limit));
 operation('retryAIFailures','Requeuing failed classifications',()=>{
  const count=Object.keys(state.aiFailures).length;state.aiFailures={};persist();return count;
 },read);
 operation('aiTrack','Classifying track',async(_task,id)=>{
  if(!state.settings.aiModel)throw Error('Set up local AI first.');
  const t=track(id);if(t.source||t.download)throw Error('Linked track cannot be reclassified.');
  return analyze(t);
 });
 operation('audioCheck','Checking audio tools',async()=>{
  const tools=await checkAudio();
  if(tools.ffmpeg&&tools.youtubeTools.available){state.wizard.evidence.audio=new Date().toISOString();persist();}
  return tools;
 },read);
 operation('audioSetup','Installing missing audio tools',async({signal},approve)=>{
  setupBusy=true;update(true);
  try{
   const tools=await checkAudio();
   if((!tools.ffmpeg||!tools.youtubeTools.available)&&approve!==true)throw Error('Confirm installation of missing audio tools.');
   if(!tools.ffmpeg)await up.installFFmpeg(stage=>report(stage,null,null),signal);
   if(!tools.youtubeTools.available)await acquisition.install(stage=>report(stage,null,null),signal);
   const result=await checkAudio();
   if(!result.ffmpeg||!result.youtubeTools.available)throw Error('One or more audio tools could not be verified.');
   state.wizard.evidence.audio=new Date().toISOString();persist();return result;
  }finally{setupBusy=false;update(true);}
 });
 operation('run','Running music automation',()=>runCycle(true));
 operation('historyStart','Analyzing and downloading music',async(_task,scope,confirmed)=>{
  if(!['approved','permitted-history'].includes(scope)||confirmed!==true)throw Error('Confirm the acquisition scope first.');
  if(!Object.keys(state.events).length||!wizard.confirmed('ai',state,live()))throw Error('Import history and verify local AI first.');
  await checkAudio();
  if(!ffmpeg||(scope==='permitted-history'&&!ytStatus.available))throw Error('Verify the audio tools first.');
  state.settings.youtubeHistoryAuto=scope==='permitted-history';
  if(state.settings.youtubeHistoryAuto)state.settings.youtubePermission=true;
  state.settings.master=true;
  state.wizard.scope=scope;
  state.wizard.pendingAutomation=true;
  persist();return runCycle(true,{guided:true});
 });
 operation('resume','Resuming music automation',()=>{
  state.settings.master=true;persist();
  return runCycle(true,{guided:!!state.wizard.pendingAutomation});
 });
 reg('stopTask',(id,mode)=>{
  if(!tasks.stop(id,mode==='pause'))return false;
  const name=tasks.list().find(t=>t.id===id)?.name;
  if(/automation|downloading music|download queue|listening activity/i.test(name||'')){state.settings.master=false;persist();}
  return true;
 });
 operation('pause','Pausing scheduled automation',()=>{
  state.settings.master=false;
  const current=tasks.list().find(t=>t.cancellable&&!t.endedAt&&/automation|downloading music|download queue/i.test(t.name));
  if(current)tasks.stop(current.id,true);
  persist();
 },read);
 operation('queueRun','Processing the download queue',()=>runYouTubeQueue(true,null,{all:true}));
 operation('youtubeRetry','Retrying audio retrieval',(_task,id)=>{
  const q=state.youtubeQueue[id];
  if(!/^[\w-]{11}$/.test(id)||!q)throw Error('Queue entry missing.');
  q.status='pending';q.attempts=0;q.nextTry='';persist();return runYouTubeQueue(true,id,{singlePermission:q.origin==='manual'&&!!q.confirmedAt});
 });
 operation('youtubeSingle','Downloading permitted audio',(_task,id,confirmed)=>{
  const t=track(id);
  if(confirmed!==true||t.kind!=='music')throw Error('Confirm permission for an identified song.');
  if(t.download)return {status:'completed',reason:'This track is already saved.',saved:0};
  const video=t.videoIds[0],q=state.youtubeQueue[video]||{attempts:0,time:new Date().toISOString()};
  Object.assign(q,{status:'pending',origin:'manual',nextTry:'',confirmedAt:new Date().toISOString()});
  state.youtubeQueue[video]=q;persist();return runYouTubeQueue(true,video,{singlePermission:true});
 });
 operation('download','Downloading authorized audio',(_task,id)=>{
  const t=track(id);if(!t.source)throw Error('Add an authorized audio source first.');if(t.download)return t.download;return processDownload(t);
 });
 operation('enhance','Creating enhanced audio',async(_task,id)=>{await enhanceTrack(track(id));});
 operation('classify','Saving classification',(_task,id,kind)=>{
  if(!['music','other','unknown'].includes(kind))throw Error('Invalid classification.');
  const t=track(id);if(t.source||t.download)throw Error('A linked track already has recorded audio or a source.');
  for(const v of t.videoIds)state.overrides[v]={...state.overrides[v],kind,classificationSource:'manual'};
  persist();
 },read);
 operation('source','Saving authorized source',(_task,id,url,confirmed)=>{
  track(id);
  if(!url)delete state.sources[id];
  else{
   if(confirmed!==true)throw Error('Confirm permission to download this audio.');
   state.sources[id]={url:core.validateSource(url),confirmedAt:new Date().toISOString()};
  }
  persist();
 },read);
 operation('manifest','Importing authorized sources',async()=>{
  const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'Authorized sources',extensions:['json']}]});
  if(r.canceled)return {status:'cancelled'};
  const p=r.filePaths[0];if((await fsp.stat(p)).size>5e6)throw Error('Manifest too large.');
  const entries=JSON.parse(await fsp.readFile(p,'utf8'));if(!Array.isArray(entries))throw Error('Expected an array of sources.');
  const links=[];
  for(const e of entries){
   if(e?.authorized!==true)continue;
   const m=rows().filter(t=>t.kind==='music'&&core.norm(t.title)===core.norm(e.title)&&core.norm(t.artist)===core.norm(e.artist));
   if(m.length===1)links.push([m[0].id,{url:core.validateSource(e.url),confirmedAt:new Date().toISOString()}]);
  }
  for(const [id,source] of links)state.sources[id]=source;
  persist();return {added:links.length};
 },{cancellable:false});
 operation('backup','Exporting library backup',async()=>{
  const r=await dialog.showSaveDialog(win,{defaultPath:'AJOSH-library-backup.json'});
  if(r.canceled)return {status:'cancelled'};
  const copy={...state,token:undefined,settings:{...state.settings,jamendoId:''}};
  await fsp.writeFile(r.filePath,JSON.stringify(copy,null,2));return true;
 },read);
 operation('startup','Updating Windows startup',()=>{
  if(process.platform!=='win32')throw Error('This option is available on Windows.');
  const enabled=!app.getLoginItemSettings().openAtLogin;
  app.setLoginItemSettings({openAtLogin:enabled,path:process.execPath,args:app.isPackaged?[]:[__dirname]});
  state.settings.startup=enabled;persist();return enabled;
 },read);
 operation('favorite','Saving favorite',(_task,id)=>{
  track(id);state.favorites[id]=!state.favorites[id];persist();return state.favorites[id];
 },read);
 operation('playlist','Saving playlist',(_task,action,id,value)=>{
  if(action==='create'){
   const name=String(value||'').trim().slice(0,80);
   if(!name)throw Error('Enter a playlist name.');
   id=crypto.randomUUID();state.playlists[id]={id,name,tracks:[]};persist();return id;
  }
  if(!/^[a-f0-9-]{36}$/.test(id)||!Object.hasOwn(state.playlists,id))throw Error('Playlist not found.');
  const list=state.playlists[id];
  if(action==='remove')delete state.playlists[id];
  else if(action==='add'){if(!track(value).download)throw Error('Save the song offline first.');if(!list.tracks.includes(value))list.tracks.push(value);}
  else if(action==='remove-track')list.tracks=list.tracks.filter(x=>x!==value);
  else throw Error('Invalid playlist action.');
  persist();return id;
 },read);
 operation('openFolder','Opening music folder',async()=>{
  await fsp.mkdir(state.settings.folder,{recursive:true});
  const error=await shell.openPath(state.settings.folder);if(error)throw Error(error);
 },read);
 operation('extensionFolder','Opening extension folder',async()=>{
  const error=await shell.openPath(app.isPackaged?path.join(process.resourcesPath,'extension'):path.join(__dirname,'extension'));
  if(error)throw Error(error);
 },read);
 operation('youtube','Opening original video',(_task,id)=>shell.openExternal(track(id).url),read);
 operation('takeout','Opening Google Takeout',()=>shell.openExternal('https://takeout.google.com/'),read);
 operation('copyToken','Copying pairing code',()=>clipboard.writeText(state.token),read);
 operation('syncCheck','Checking browser connection',()=>({paired:state.extensionPairedAt||null,received:state.extensionLastSync,bridge}),read);
}
// Run the real BrowserWindow, preload and snapshot IPC against sample data.
// No tray, scheduler, network bridge, real history, AI installation or downloads.
async function smokeTest(){
  const expected=require('./package.json').devDependencies.electron;
  if(process.versions.electron!==expected)throw Error('Expected Electron '+expected+', found '+process.versions.electron);
  state=up.migrate(core.defaults(path.join(smokeDir,'Music')));
  state.settings.master=false;
  state.wizard.evidence.welcome=new Date().toISOString();
  const count=core.importEvents(state,core.parseHistory(require('./sample-history.json')));
  if(count<1)throw Error('Sample history import failed');
  file=path.join(smokeDir,'library.json');
  save();
  session.defaultSession.setPermissionRequestHandler((w,p,cb)=>cb(false));session.defaultSession.setPermissionCheckHandler(()=>false);
  protocol.handle('ajosh-audio',media);
  register();
  const {validateStartup,assertStartup}=require('./startup-check');
  const loaded=createWindow();
  const rendererErrors=[],consoleErrors=[];
  win.webContents.on('preload-error',(_event,_path,error)=>rendererErrors.push(String(error)));
  win.webContents.on('render-process-gone',(_event,details)=>rendererErrors.push('Renderer terminated: '+details.reason));
  win.webContents.on('console-message',(_event,details,message,line,source)=>{
    // Electron versions differ in their event signature; capture both for diagnostics.
    const error=typeof details==='object'?details.level==='error':details===3;
    if(error&&consoleErrors.length<12)consoleErrors.push(typeof details==='object'?`${details.message} (${details.sourceId}:${details.lineNumber})`:`${message} (${source}:${line})`);
  });
  try{
    await loaded;
    const result=await win.webContents.executeJavaScript('('+validateStartup.toString()+')()');
    if(rendererErrors.length)throw Error('Preload/renderer failed: '+rendererErrors.join('; '));
    assertStartup(result,count);
  }catch(error){throw Error(String(error.message||error)+'; renderer diagnostics: '+JSON.stringify({preload:rendererErrors,console:consoleErrors}));}
  return {ok:true,electron:process.versions.electron,events:count,renderer:true,ipc:true,playerNavigation:true,setupNavigation:true};
}
if(setupSmoke){
  let finished=false;
  function finishSmoke(error,result){
    if(finished)return;finished=true;clearTimeout(deadline);
    const outcome=error?{ok:false,error:String(error.stack||error),electron:process.versions.electron}:result;
    try{if(smokeResult)fs.writeFileSync(smokeResult,JSON.stringify(outcome));}catch(e){console.error(e);app.exit(1);return;}
    console.log(JSON.stringify(outcome));
    app.exit(error?1:0);
  }
  const deadline=setTimeout(()=>finishSmoke(Error('AJOSH startup smoke test timed out')),45000);
  app.whenReady().then(smokeTest).then(r=>finishSmoke(null,r),e=>finishSmoke(e));
}else if(!app.requestSingleInstanceLock())app.quit();else{app.on('second-instance',()=>{win?.show();win?.focus();});app.whenReady().then(async()=>{file=path.join(app.getPath('userData'),'library.json');await fsp.mkdir(path.dirname(file),{recursive:true});try{const old=JSON.parse(fs.readFileSync(file,'utf8'));if(old.schema!==2){const backup=file+'.v01.bak';if(!fs.existsSync(backup))fs.copyFileSync(file,backup);}if(!old.wizard&&!fs.existsSync(file+'.v050-safety.bak'))fs.copyFileSync(file,file+'.v050-safety.bak');state=up.migrate(old);}catch(e){if(e.code!=='ENOENT'){dialog.showErrorBox('AJOSH Music Agent','Library could not be read; no data overwritten. '+e.message);app.exit(1);return;}state=up.migrate(core.defaults(path.join(app.getPath('music'),'Music Agent')));}for(const j of Object.values(state.jobs))if(['downloading','enhancing'].includes(j.status))j.status='interrupted';for(const q of Object.values(state.youtubeQueue))if(q.status==='downloading'){q.status='retry';q.nextTry='';}save();session.defaultSession.setPermissionRequestHandler((w,p,cb)=>cb(false));session.defaultSession.setPermissionCheckHandler(()=>false);protocol.handle('ajosh-audio',media);register();createWindow().catch(e=>{log('Window failed to load: '+e.message);save();dialog.showErrorBox('AJOSH Music Agent',e.message);app.exit(1);});try{tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'icon.png')));tray.setToolTip('AJOSH Music Agent');tray.setContextMenu(Menu.buildFromTemplate([{label:'Open AJOSH Music Agent',click:()=>win.show()},{label:'Run automation',click:()=>background('Scheduled automation',()=>runCycle(true))},{label:'Pause automation',click:()=>{for(const t of tasks.list())tasks.stop(t.id,true);state.settings.master=false;save();update(true);}},{label:'Quit',click:()=>app.quit()}]));tray.on('double-click',()=>win.show());}catch(e){log('Tray unavailable: '+e.message);}startBridge();ffmpeg=await up.ffStatus();ytStatus=await acquisition.status();update(true);timer=setInterval(()=>{if(state.settings.master&&state.wizard.pendingAutomation){background('Resuming history automation',()=>runCycle(true,{guided:true}));return;}if(state.settings.master&&(state.settings.auto||state.settings.aiAuto||state.settings.discover||state.settings.enhance)&&(!state.lastRun||Date.now()-Date.parse(state.lastRun)>=state.settings.interval*60000))background('Scheduled automation',()=>runCycle());if(state.settings.master&&(state.settings.youtubeAuto||state.settings.youtubeHistoryAuto))background('Download queue',()=>runYouTubeQueue());},30000);});app.on('before-quit',()=>{quitting=true;for(const t of tasks.list())tasks.stop(t.id,true);clearInterval(timer);server?.close();});app.on('window-all-closed',()=>{if(!tray)app.quit();});}

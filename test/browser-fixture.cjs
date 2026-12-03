'use strict';
const titles=[['Midnight Signals','Coastal Static'],['Paper Skies','The Quiet Maps'],['Blue Hour','Juniper Coast'],['Evening Express','Analog North'],['Frames of Light','Low Meridian'],['Outside the Lines','Chromatic Field']];
const tracks=titles.map(([title,artist],i)=>({id:(i+1).toString(16).padStart(64,'0'),videoIds:[(i+1).toString().padStart(11,'0')],
 kind:'music',title,artist,plays:18-i,review:[],method:'rules',
 uploads:[{title,channel:artist,plays:18-i,method:'rules'}],last:'2026-12-01',favorite:i===0||i===2,download:i<4?{path:'fixture.wav',bytes:32000}:null,
 enhanced:i===0?{path:'enhanced.wav'}:null}));
tracks.push({id:'unclear0001',videoIds:['unclear0001'],kind:'unknown',title:'Track 01',artist:'Unknown artist',
 plays:6,review:['Song title is unclear','Artist is missing'],reviewState:'pending',uploads:[{title:'Track 01',plays:6}]});
exports.fixture={version:'0.5.0',total:484,tracks,aiStats:{},aiFailures:[],playlists:{},
 settings:{folder:'C:\\Users\\Demo\\Music\\Music Agent',minPlays:2,interval:60,master:true,aiAuto:false,auto:false,performanceMode:'balanced',quality:'best',maxStorage:20,
  languages:[],genres:[],modelChoice:'auto',aiModel:'qwen2.5:3b',preset:'balanced',excludeUncertain:true},
 youtubeTools:{available:true,version:'fixture'},ffmpeg:true,resources:{ram:16*1024**3,free:8*1024**3},
 system:{cpu:'12th Gen Intel Core',cores:12,ram:16*1024**3,gpus:['NVIDIA GeForce RTX'],storage:400*1024**3,recommendation:'balanced',ollamaInstalled:true},
 runtime:{available:true,models:['qwen2.5:3b'],suggested:'qwen2.5:3b',processor:'qwen2.5:3b · 100% GPU model allocation'},
 effectivePolicy:{batch:8,parallel:1},logs:[],youtubeCounts:{total:6,saved:4,waiting:2},youtubeQueue:[],
 analytics:{artists:titles.slice(0,4).map(([,a],i)=>[a,18-i]),genres:[['Instrumental',58]],languages:[]},
 tasks:[],listening:{rules:6,atMinimum:6,groupedUploads:2,reviewed:0,needsReview:1},
 downloadPreview:{approved:{ready:0,alreadySaved:4,noSource:2},'permitted-history':{ready:2,alreadySaved:4}},selection:{music:6,saved:4,review:0},
 wizard:{current:1,completed:['welcome','history'],evidence:{welcome:'checked'},finished:false}
};
exports.audioFixture=function(){
 const n=16000*4,b=Buffer.alloc(44+2*n);
 b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);
 b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);
 b.write('data',36);b.writeUInt32LE(n*2,40);
 for(let i=0;i<n;i++)b.writeInt16LE(Math.round(1500*Math.sin(i*.14)),44+i*2);
 return b;
};
exports.installFixture=function(s){
 const update=[],taskEvents=[];
 const saved=localStorage.getItem('browser-fixture-wizard');
 if(saved)s.wizard=JSON.parse(saved);
 const steps=['welcome','history','ai','performance','test','audio','criteria','automation','sync','finish'];
 let holdImport, holdDownload, mode='error';
 const replace=t=>{s.tasks=[t,...s.tasks.filter(a=>a.id!==t.id)];taskEvents.forEach(fn=>fn(structuredClone(s.tasks)));};
 window.testFixture={
  release(){holdImport?.();},
  finishDownload(){holdDownload?.();},
  openReview(){
   s.wizard.current=4;
   s.settings.aiProvider='chatgpt';
   s.reviewAvailable=true;
   s.wizard.completed=s.wizard.completed.filter(step=>step!=='test');
   emit();
  },
  openPreview(){
   s.wizard.current=7;
   s.wizard.evidence.automation={summary:{saved:0,alreadySaved:4,noSource:2}};
   emit();
  },
  nextImport(value){mode=value;},
  runBackground(){replace({id:'fixture-background',name:'Download queue',stage:'Downloading audio',current:68,total:100,user:false,status:'running'});}
 };
 const emit=()=>update.forEach(fn=>fn(structuredClone(s)));
 const task=async(id,name,operation)=>{
  const base={id,name,stage:name,user:true,status:'running',current:null,total:null,cancellable:true,startedAt:new Date().toISOString()};
  const progress=(stage,current,total,details={})=>replace({...base,stage,current,total,...details});replace(base);
  try{
   const value=await operation(progress);replace({...base,status:value?.status||'completed',endedAt:new Date().toISOString()});return value;
  }catch(error){replace({...base,status:'failed',reason:error.message,endedAt:new Date().toISOString()});throw error;}
 };
 const bridge={
  snapshot:async()=>structuredClone(s),onUpdate:fn=>update.push(fn),onTasks:fn=>taskEvents.push(fn),
  wizardMove:async action=>{
   if(action==='previous')s.wizard.current--;
   if(action==='next'){if(!s.wizard.completed.includes(steps[s.wizard.current]))throw Error('Step incomplete');s.wizard.current++;}
   if(action==='skip'){s.wizard.completed.push(steps[s.wizard.current]);s.wizard.current++;}
   if(action==='finish'){s.wizard.finished=true;s.wizard.completed.push('finish');}
   localStorage.setItem('browser-fixture-wizard',JSON.stringify(s.wizard));emit();return structuredClone(s.wizard);
  },
  systemCheck:id=>task(id,'Checking your computer',async()=>s.system),
  useLocalRules:id=>task(id,'Using local rules',async()=>{s.settings.aiProvider='rules';s.wizard.completed.push('ai','test');emit();}),
  historyStart:(id,scope)=>task(id,'Saving selected music',async report=>{
   if(scope!=='permitted-history')throw Error('Unexpected test acquisition scope');
   report('Downloading audio',50,100,{batch:{label:'Permitted downloads',done:1,total:2}});
   await new Promise(resolve=>{holdDownload=resolve;});
   return {summary:{saved:2,alreadySaved:4}};
  }),
  aiStatus:id=>task(id,'Checking local AI',async()=>s.runtime),
  import:id=>task(id,'Importing listening history',async report=>{
   await new Promise(resolve=>{holdImport=resolve;});report('Import',200,240);
   if(mode==='error')throw Error('Expected a Takeout JSON array.');
   return {added:0};
  }),
  favorite:(id,trackId)=>task(id,'Saving favorite',async()=>{const t=s.tracks.find(t=>t.id===trackId);t.favorite=!t.favorite;emit();return t.favorite;})
 };
 for(const name of ['download','audioCheck','audioSetup','playlist','settings','youtubeRetry','queueRun','resume','syncCheck','backup','enhance','aiTest','aiTrack','youtubeSingle','extensionFolder','copyToken','takeout','manifest','startup','openFolder','folder','source','classify','youtube','aiSetup','aiBatch','retryAIFailures','pause','run']){
  bridge[name]=id=>task(id,name,async()=>({added:0,saved:0}));
 }
 bridge.selectionPreview=async()=>s.selection;
 bridge.stopTask=async()=>true;
 Object.defineProperty(window,'music',{value:Object.freeze(bridge),writable:false});
 const mediaSrc=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');
  const logicalSrc=new WeakMap();
 Object.defineProperty(HTMLMediaElement.prototype,'src',{...mediaSrc,get(){return logicalSrc.get(this)||mediaSrc.get.call(this);},set(value){
  if(value.startsWith('ajosh-audio:'))logicalSrc.set(this,value);else logicalSrc.delete(this);
  mediaSrc.set.call(this,value.startsWith('ajosh-audio:')?'/test-tone.wav':value);
 }});
};

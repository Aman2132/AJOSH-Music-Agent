'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {createTasks}=require('../tasks');
const wizard=require('../wizard');
const core=require('../core');
const selection=require('../selection');
const {migrate}=require('../upgrades');
const ai=require('../ai');
const engine=require('../ai-engine');
const gig=1024**3;

test('setup checks audio first, preserves progress, and direct review skips AI',()=>{
 const s=migrate(core.defaults('/music')),tools={ffmpeg:true,youtubeTools:{available:true}};
 assert.equal(wizard.steps[0],'prepare');assert.throws(()=>wizard.navigate(s,tools,'next'));
 s.wizard.evidence.welcome='checked';assert.throws(()=>wizard.navigate(s,tools,'next'));
 s.wizard.evidence.audio='verified';wizard.navigate(s,tools,'next');
 s.events.one={};wizard.navigate(s,tools,'next');assert.equal(s.wizard.current,2);
 assert.throws(()=>wizard.navigate(s,tools,'direct'));
 s.wizard.evidence.criteria='saved';wizard.navigate(s,tools,'direct');assert.equal(s.wizard.current,4);
 const restored=migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(restored.wizard.path,'direct');assert.equal(wizard.confirmed('ai',restored,tools),true);
 assert.throws(()=>wizard.navigate(restored,tools,'next'));
 restored.wizard.evidence.playlist='approved';wizard.navigate(restored,tools,'next');assert.equal(restored.wizard.current,5);
 assert.throws(()=>wizard.navigate(restored,tools,'next'));
 restored.wizard.evidence.automation={summary:{saved:1}};restored.wizard.pendingAutomation=true;
 assert.throws(()=>wizard.navigate(restored,tools,'next'));
 restored.wizard.pendingAutomation=false;wizard.navigate(restored,tools,'next');wizard.navigate(restored,tools,'finish');assert.equal(restored.wizard.finished,true);
});

test('AI setup requires verified inference and finished taste analysis; old progress migrates by step',()=>{
 const s=migrate(core.defaults('/music')),tools={ffmpeg:true,youtubeTools:{available:true}};
 s.wizard.current=2;s.wizard.evidence.criteria='saved';wizard.navigate(s,tools,'ai');assert.equal(s.wizard.current,3);
 s.settings.aiModel='qwen2.5:3b';assert.throws(()=>wizard.navigate(s,tools,'next'));
 s.wizard.evidence.ai={model:s.settings.aiModel};assert.throws(()=>wizard.navigate(s,tools,'next'));
 s.wizard.evidence.taste={sample:20};wizard.navigate(s,tools,'next');assert.equal(s.wizard.current,4);
 s.settings.aiModel='different';assert.equal(wizard.confirmed('ai',s,tools),false);
 const old={current:7,evidence:{automation:{saved:4}},finished:false};
 const migrated=wizard.migrate(old);assert.equal(migrated.current,4);assert.equal(migrated.version,2);assert.deepEqual(migrated.evidence,old.evidence);
 assert.equal(old.version,undefined);
});

test('task progress, errors, cancellation and concurrent read operations keep independent identities',async()=>{
 const snapshots=[],manager=createTasks(tasks=>snapshots.push(tasks));
 let reached;
 const ready=new Promise(resolve=>{reached=resolve;});
 const long=manager.run('Processing',{id:'main',group:'work'},({signal,progress})=>{
  progress('Retrieving audio',32,100);reached();
  return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
 });
 await ready;
 assert.throws(()=>manager.run('Duplicate',{id:'second',group:'work'},()=>{}),/Another music task/);
 await assert.rejects(()=>manager.run('System check',{id:'other',user:false},()=>{throw Error('Unavailable');}),/Unavailable/);
 assert.equal(manager.list().find(t=>t.id==='main').current,32);
 assert.equal(manager.list().find(t=>t.id==='other').status,'failed');
 assert.equal(manager.stop('main'),true);assert.equal((await long).status,'cancelled');
 assert.equal(manager.stop('main'),false);
 const result=await manager.run('Resuming',{id:'resume',group:'work'},()=>({status:'completed-with-failures',reason:'One unavailable source'}));
 assert.equal(result.status,'completed-with-failures');
 assert.ok(snapshots.some(items=>items.some(t=>t.id==='main'&&t.status==='queued')));
 assert.ok(manager.list().every(t=>!Object.hasOwn(t,'abort')));
});
test('filters and preview share the same criteria; storage counts unique managed files',()=>{
 const state=migrate(core.defaults('/music'));
 const config=selection.preferences({minPlays:2,languages:'Nepali, Nepali',genres:'Folk',maxStorage:.5,quality:'compact'},state.settings);
 const tracks=[{kind:'music',plays:3,language:'NEPALI',genre:'folk',download:{path:'one'}},
  {kind:'music',plays:5,language:'Hindi',genre:'folk'},{kind:'unknown',plays:10},{kind:'music',plays:1,language:'Nepali',genre:'folk'}];
 assert.deepEqual(config.languages,['Nepali']);
 assert.deepEqual(selection.preview(tracks,config),{music:1,saved:1,uncertain:0,review:1});
 assert.equal(selection.budget(config,[{path:'one',bytes:350000000},{path:'one',bytes:350000000}],null),Math.floor(.5*gig-350000000));
 assert.equal(selection.budget(config,[],{bavail:0,bsize:4096}),-32*1024**2);
});
test('automatic model reuse and performance caps honor detected hardware and runtime availability',()=>{
 assert.equal(ai.recommend(['qwen2.5:1.5b'],'auto','',16*gig),'qwen2.5:1.5b');
 assert.equal(ai.recommend(['qwen2.5:7b'],'auto','',16*gig),'qwen2.5:3b');
 assert.equal(ai.recommend(['qwen2.5:3b'],'auto','',5*gig),'');
 assert.equal(engine.policy('turbo',{free:8*gig,total:16*gig,parallelCap:1,batchLimit:4}).parallel,1);
 assert.equal(engine.policy('turbo',{free:8*gig,total:16*gig,parallelCap:1,batchLimit:4}).batch,4);
 assert.equal(engine.policy('turbo',{free:1*gig,total:16*gig,parallelCap:2}).paused,true);
});

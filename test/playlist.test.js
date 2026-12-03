'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const playlist=require('../playlist'),selection=require('../selection'),core=require('../core'),{migrate}=require('../upgrades'),discovery=require('../discovery'),ai=require('../ai');
test('excluded songs stay excluded after regrouping and restart, and cannot enter bulk downloads',()=>{
 const state=migrate(core.defaults('/music'));
 const track={id:'old',videoIds:['aaaaaaaaaaa','bbbbbbbbbbb'],kind:'music',plays:8};
 playlist.choose(state,[track],['old'],false);
 const restored=migrate(JSON.parse(JSON.stringify(state)));
 const regrouped={...track,id:'new',excluded:playlist.isExcluded(restored,{...track,id:'new'})};
 assert.equal(regrouped.excluded,true);assert.equal(selection.matches(regrouped,restored.settings),false);
 playlist.choose(restored,[regrouped],['new'],true);
 assert.equal(playlist.isExcluded(restored,regrouped),false);
 assert.throws(()=>playlist.choose(restored,[track],['old','missing'],false));
 assert.equal(playlist.isExcluded(restored,track),false);
});
test('pending recommendations are cataloged only after explicit addition and pass the history play minimum',()=>{
 const s=migrate(core.defaults('/music'));const id='1'.repeat(64);
 s.recommendations=[{id,title:'New song',artist:'Artist',reason:'A suggestion'}];
 assert.equal(core.tracks(s).length,0);
 s.recommendedLibrary={[id]:{id,title:'New song',artist:'Artist'}};
 const [row]=core.tracks(s);assert.equal(row.method,'recommendation');assert.equal(row.plays,0);
 assert.equal(selection.matches(row,s.settings),true);assert.equal(row.download,null);
});
test('queue moves saved songs out of Waiting and retains active and failed songs with transfer identities',()=>{
 const settings={minPlays:2,excludeUncertain:true};
 const tracks=[{id:'a',title:'Active',videoIds:['aaaaaaaaaaa'],kind:'music',plays:3},
  {id:'b',title:'Saved',videoIds:['bbbbbbbbbbb'],kind:'music',plays:4,download:{path:'song'}},
  {id:'c',title:'Retry',videoIds:['ccccccccccc'],kind:'music',plays:5},
  {id:'d',title:'Excluded',videoIds:['ddddddddddd'],kind:'music',plays:5,excluded:true},
  {id:'e',title:'Direct',videoIds:[],kind:'music',plays:5,source:{url:'https://example.org/music'},job:{status:'downloading'}}];
 const q={aaaaaaaaaaa:{status:'downloading'},ccccccccccc:{status:'retry',message:'Interrupted'}};
 const list=playlist.queue(tracks,q,settings,'permitted-history');
 assert.deepEqual(list.map(t=>t.status),['active','completed','attention','active']);
 assert.equal(list[0].transferId,'aaaaaaaaaaa');assert.equal(list[3].transferId,'e');assert.equal(list[2].message,'Interrupted');
 const missing=playlist.queue([{id:'f',title:'Suggestion',videoIds:[],kind:'music',plays:0,method:'recommendation'}],{},settings,'approved');
 assert.equal(missing[0].status,'attention');assert.equal(missing[0].canRetry,false);assert.match(missing[0].message,/approved audio source/);
});
test('taste prompts sort songs by play count and include frequency without sending source URLs or IDs',()=>{
 const prompt=discovery.prompt([{kind:'music',title:'Less',artist:'A',plays:2,url:'private'},
  {kind:'music',title:'More',artist:'B',plays:30,id:'private-id'}, {kind:'other',title:'Interview',plays:100}]);
 assert.ok(prompt.indexOf('More')<prompt.indexOf('Less'));assert.match(prompt,/"plays":30/);
 assert.doesNotMatch(prompt,/private|Interview/);
 assert.equal(ai.normalizeBatch([{id:'aaaaaaaaaaa',title:'Song',plays:8}])[0].plays,8);
});
test('local recommendations require completed valid JSON and use the same play-count prompt',async()=>{
 const prompt=discovery.prompt([{kind:'music',title:'Song',artist:'Artist',plays:10}]);
 const result=await ai.recommendations('model',prompt,{fetcher:async(_url,init)=>{
  assert.equal(JSON.parse(init.body).prompt,prompt);
  return Response.json({done:true,response:'{"recommendations":[{"title":"Next","artist":"Other","reason":"Similar"}]}'});
 }});
 assert.equal(result.recommendations[0].title,'Next');
 await assert.rejects(ai.recommendations('model',prompt,{fetcher:async()=>Response.json({done:false,response:'{}'})}),/did not finish/);
});

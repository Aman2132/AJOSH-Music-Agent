'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const discovery=require('../discovery'),ai=require('../ai');
const songs=size=>Array.from({length:size},(_,i)=>({kind:'music',title:'Existing '+i,artist:'Artist',plays:i+1}));
test('recommendation target scales with the full eligible library, not the 40-song listening sample',()=>{
 for(const [size,target] of [[1,20],[99,20],[100,20],[101,30],[200,30],[201,40],[400,40],[401,50],[1000,50]]){
  const tracks=songs(size),prompt=discovery.prompt(tracks);
  assert.equal(discovery.count(tracks),target);assert.match(prompt,new RegExp('Recommend '+target+' distinct real songs'));
  assert.equal(JSON.parse(prompt.split('Sample: ')[1]).length,Math.min(40,size));
 }
 const tracks=songs(100).concat([{kind:'other',plays:10},{kind:'music',plays:0},{kind:'music',plays:8,excluded:true}]);
 assert.equal(discovery.count(tracks),20);
});
test('parser accepts the requested tier, skips duplicates and existing songs, and caps excess suggestions',()=>{
 const recommendations=Array.from({length:60},(_,i)=>({title:'Suggested '+i,artist:'Other',reason:'Similar music'}));
 for(const [size,target] of [[100,20],[200,30],[400,40],[401,50]]){
  const tracks=songs(size);
  const output=discovery.read({recommendations:[{title:'Existing 0',artist:'Artist',reason:'Already known'},recommendations[0],...recommendations]},tracks);
  assert.equal(output.length,target);assert.equal(new Set(output.map(t=>t.id)).size,target);
 }
 assert.equal(discovery.read({recommendations},songs(401),20).length,20);
});
test('local AI gets a larger output budget for a 50-song request',async()=>{
 await ai.recommendations('model',discovery.prompt(songs(401)),{count:50,fetcher:async(_url,init)=>{
  assert.equal(JSON.parse(init.body).options.num_predict,8000);
  return Response.json({done:true,response:'{"recommendations":[]}'});
 }});
});

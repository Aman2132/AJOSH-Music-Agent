const test=require('node:test'),assert=require('node:assert/strict');
const {plan,enqueue,counts,availability}=require('../history-automation');
const row=(id,props={})=>({id,videoIds:[id],plays:3,kind:'music',...props});
const tracks=[row('aaaaaaaaaaa'),row('bbbbbbbbbbb',{plays:1}),row('ccccccccccc',{kind:'unknown'}),row('ddddddddddd',{kind:'other'}),row('eeeeeeeeeee',{download:{path:'saved'}}),row('fffffffffff',{source:{url:'approved'}}),row('ggggggggggg',{videoIds:['ggggggggggg','hhhhhhhhhhh']})];
test('history plan respects threshold, music, saved files, existing authorized sources and grouped duplicates',()=>{const p=plan(tracks,{hhhhhhhhhhh:{status:'pending'}},2);assert.deepEqual(p.eligible,['aaaaaaaaaaa']);assert.equal(p.unknown,1);assert.equal(p.alreadySaved,1);assert.equal(p.approvedSource,1);assert.equal(p.queued,1);});
test('bulk opt-in required separately and repeated scans are idempotent; newly classified tracks become eligible',()=>{const s={settings:{minPlays:2,youtubePermission:false,youtubeHistoryAuto:true},youtubeQueue:{}};assert.equal(enqueue(tracks,s),0);s.settings.youtubePermission=true;s.settings.youtubeHistoryAuto=false;assert.equal(enqueue(tracks,s),0);s.settings.youtubeHistoryAuto=true;assert.equal(enqueue(tracks,s),2);assert.equal(enqueue(tracks,s),0);assert.equal(enqueue([...tracks,row('iiiiiiiiiii')],s),1);assert.equal(s.youtubeQueue.iiiiiiiiiii.origin,'history');assert.equal(counts(s.youtubeQueue).waiting,3);});
test('queue summary counts all entries rather than the visible recent slice',()=>{const q=Object.fromEntries(Array.from({length:70},(_,i)=>[i,{status:i<50?'saved':'failed'}]));assert.deepEqual(counts(q),{total:70,saved:50,waiting:0,failed:20,skipped:0,review:0});});

test('availability reflects source scope and separates existing files from pending retries',()=>{
 const settings={minPlays:2,excludeUncertain:true};
 const queue={aaaaaaaaaaa:{status:'retry',nextTry:'2026-12-03T10:01:00Z'},hhhhhhhhhhh:{status:'failed'}};
 const now=Date.parse('2026-12-03T10:00:00Z');
 assert.deepEqual(availability(tracks,queue,settings,'approved',now),
  {ready:1,alreadySaved:1,noSource:2,needsLookup:0,waiting:0,needsAttention:0,review:1,filtered:0});
 assert.deepEqual(availability(tracks,queue,settings,'permitted-history',now),
  {ready:1,alreadySaved:1,noSource:0,needsLookup:0,waiting:1,needsAttention:1,review:1,filtered:0});
 assert.equal(availability(tracks,queue,settings,'permitted-history',now+60000).ready,2);
});

const test=require('node:test');
const assert=require('node:assert/strict');
const {validateResponse,analyzeBatch,AIError}=require('../ai');
const {policy,classifyQueue}=require('../ai-engine');
const GB=1024**3;
const t=id=>({id:id.repeat(64),title:'Song '+id,artist:'Artist',kind:'unknown',videoIds:['abcdefghijk']});
const classification=t=>({kind:'music',title:t.title,artist:t.artist,genre:'',mood:'',language:''});
test('mode selection lowers concurrency and pauses under memory pressure',()=>{
 assert.deepEqual({batch:12,parallel:2,paused:false},policy('turbo',{free:8*GB,total:16*GB}));
 assert.equal(policy('turbo',{free:2*GB,total:16*GB}).parallel,1);
 assert.equal(policy('balanced',{free:0.8*GB,total:16*GB}).paused,true);
});
test('validates exact result IDs and refuses duplicates',()=>{
 const inputs=[t('a'),t('b')];
 const r=validateResponse({items:[{id:inputs[0].id,...classification(inputs[0])},{id:inputs[0].id,...classification(inputs[0])}]},inputs);
 assert.equal(r.valid.size,1);assert.equal(r.errors.has(inputs[1].id),true);
});
test('detects truncated and malformed Ollama JSON responses',async()=>{
 const input=t('a');
 const request=async (_url,options)=>({ok:true,text:async()=>JSON.stringify({response:'{"items": [',done_reason:'stop'})});
 await assert.rejects(()=>analyzeBatch('qwen2.5:3b',[input],{fetcher:request}),e=>e.code==='INNER_JSON');
 const clipped=async()=>({ok:true,text:async()=>JSON.stringify({response:'{}',done_reason:'length'})});
 await assert.rejects(()=>analyzeBatch('qwen2.5:3b',[input],{fetcher:clipped}),e=>e.code==='TRUNCATED');
});
test('returns HTTP 500 details without leaking unbounded server messages',async()=>{
 const input=t('a'),request=async()=>({ok:false,status:500,text:async()=> 'server trouble '.repeat(200)});
 await assert.rejects(()=>analyzeBatch('qwen2.5:3b',[input],{fetcher:request}),e=>e.code==='HTTP'&&e.message.length<500);
});
test('one invalid AI track does not block later items; completed commits stay',async()=>{
 const items=[t('a'),t('b'),t('c')];let committed=[];
 const infer=async(group)=>{if(group.length>1)throw new AIError('INNER_JSON','truncated');if(group[0].id===items[1].id)throw new AIError('INNER_JSON','bad response');return {valid:new Map([[group[0].id,classification(group[0])]]),errors:new Map(),metrics:{eval_count:13}};};
 const result=await classifyQueue(items,{mode:'balanced',infer,commit:async records=>{committed.push(...records.map(x=>x.item.id));},resource:()=>({free:8*GB,total:16*GB}),retry:1});
 assert.equal(result.completed,2);assert.equal(result.failed,1);assert.equal(result.remaining,0);
 assert.deepEqual(committed,[items[0].id,items[2].id]);
});
test('bounded parallel pool never has more than two in-flight calls',async()=>{
 const items='abcdefgh'.split('').map(t);let active=0,peak=0;const saved=[];
 const result=await classifyQueue(items,{mode:'turbo',resource:()=>({free:8*GB,total:16*GB}),infer:async(group)=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,20));active--;return {valid:new Map(group.map(x=>[x.id,classification(x)])),errors:new Map()};},commit:async records=>{saved.push(...records);}});
 assert.equal(result.completed,8);assert.ok(peak<=2);assert.equal(saved.length,8);
});
test('cancelled inference does not mark incomplete items as successful',async()=>{
 const controller=new AbortController();controller.abort();const r=await classifyQueue([t('a')],{signal:controller.signal,infer:async()=>{throw Error('Should never be called');},commit:async()=>{}});
 assert.equal(r.cancelled,true);assert.equal(r.completed,0);
});
test('repeated systemic HTTP 500 pauses instead of marking the entire remaining library failed',async()=>{
 const items='abcdef'.split('').map(t);let committed=0,calls=0;
 const r=await classifyQueue(items,{mode:'balanced',resource:()=>({free:8*GB,total:16*GB}),retry:0,infer:async group=>{calls++;if(group.length===1&&group[0].id===items[0].id)return {valid:new Map([[group[0].id,classification(group[0])]]),errors:new Map()};throw new AIError('HTTP','Ollama HTTP 500');},commit:async records=>{committed+=records.length;}});
 assert.equal(r.paused,true);assert.ok(calls<=4);assert.equal(r.failed,0);assert.ok(r.remaining>=1);assert.equal(committed,0);
});

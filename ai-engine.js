'use strict';
// Standalone, testable inference dispatcher. Only the caller commits results to disk.
const os=require('node:os');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MODES={eco:{batch:3,parallel:1},balanced:{batch:8,parallel:1},turbo:{batch:12,parallel:2}};
function policy(mode='balanced',{free=os.freemem(),total=os.totalmem(),batchLimit,parallelLimit=2,parallelCap=2,cloud=false}={}){
 if(cloud)return {batch:Math.min(20,batchLimit||20),parallel:1,paused:false};
 const preset=MODES[mode]||MODES.balanced;
 const base={batch:Math.min(preset.batch,batchLimit||12),parallel:Math.min(preset.parallel,parallelLimit||2,parallelCap||2)};
 if(free<1.5*1024**3||free/total<0.09)return {...base,batch:1,parallel:1,paused:true,reason:'Low available RAM'};
 if(free<3*1024**3)return {...base,batch:Math.min(3,base.batch),parallel:1,paused:false};
 if(free<5*1024**3)return {...base,batch:Math.min(5,base.batch),parallel:1,paused:false};
 return {...base,paused:false};
}
async function classifyQueue(items,{mode='balanced',infer,commit,onProgress=()=>{},signal,resource=()=>({free:os.freemem(),total:os.totalmem()}),maxItems=Infinity,retry=2}={}){
 if(typeof infer!=='function'||typeof commit!=='function')throw Error('Inference and commit callbacks are required');
 const pending=items.slice(0,maxItems),total=pending.length;
 let cursor=0,completed=0,failed=0,skipped=0,attempts=0,evalTokens=0,evalSeconds=0,unresolved=0,inFlight=0,paused=false,reason='',done=0,systemicErrors=0;
 const started=Date.now();const failures=[];
 const update=()=>onProgress({total,done,completed,failed,skipped,attempts,evalTokens,evalSeconds,inFlight,unresolved,elapsedSeconds:(Date.now()-started)/1000,paused,reason});
 async function request(group){inFlight++;update();try{return await infer(group,signal);}finally{inFlight--;}}
 async function classifySubgroup(group){
  if(signal?.aborted)throw Error('Cancelled');
  let results,missing=[];
  try{results=await request(group);systemicErrors=0;evalTokens+=results.metrics?.eval_count||0;evalSeconds+=(results.metrics?.eval_duration||0)/1e9;
   const valid=[...results.valid].map(([id,value])=>({item:group.find(t=>t.id===id),value})).filter(x=>x.item);
   if(valid.length){await commit(valid);unresolved+=valid.filter(r=>r.value.kind==='unknown').length;completed+=valid.length;done+=valid.length;}
   missing=group.filter(t=>!results.valid.has(t.id));
  }catch(e){if(signal?.aborted||['CANCELLED','SYSTEMIC'].includes(e.code))throw e;if(['HTTP','NETWORK','TIMEOUT'].includes(e.code)&&++systemicErrors>=3){const fatal=new Error('Ollama is repeatedly failing; classification paused without losing earlier work. '+e.message);fatal.code='SYSTEMIC';throw fatal;}missing=group;reason=String(e.message||e).slice(0,250);}
  update();
  if(!missing.length)return;
  if(group.length>1){const middle=Math.ceil(missing.length/2);for(const chunk of [missing.slice(0,middle),missing.slice(middle)])if(chunk.length)await classifySubgroup(chunk);return;}
  const item=missing[0];for(let i=0;i<retry;i++){
   if(signal?.aborted)throw Error('Cancelled');
   attempts++;await sleep(Math.min(1500,250*2**i));
   try{const answer=await request([item]);evalTokens+=answer.metrics?.eval_count||0;evalSeconds+=(answer.metrics?.eval_duration||0)/1e9;
    systemicErrors=0;if(answer.valid.has(item.id)){await commit([{item,value:answer.valid.get(item.id)}]);completed++;unresolved+=answer.valid.get(item.id).kind==='unknown'?1:0;done++;update();return;}
    reason=answer.errors.get(item.id)||'Invalid AI response';
   }catch(e){if(signal?.aborted||['CANCELLED','SYSTEMIC'].includes(e.code))throw e;if(['HTTP','NETWORK','TIMEOUT'].includes(e.code)&&++systemicErrors>=3){const fatal=new Error('Ollama is repeatedly failing; retry after the runtime recovers.');fatal.code='SYSTEMIC';throw fatal;}reason=String(e.message||e).slice(0,250);if(e.code==='HTTP'||e.code==='TIMEOUT')await sleep(1000*(i+1));}
  }
  failed++;done++;failures.push({item,reason:reason||'Invalid AI response'});update();
 }
 async function worker(){while(cursor<pending.length){if(signal?.aborted)throw Error('Cancelled');const p=policy(mode,resource());if(p.paused){paused=true;reason=p.reason;update();return;}const block=pending.slice(cursor,cursor+p.batch);cursor+=block.length;await classifySubgroup(block);}}
 const n=policy(mode,resource()).parallel;
 const settled=await Promise.allSettled(Array.from({length:Math.min(n,total)},worker));
 const cancelled=settled.some(x=>x.status==='rejected'&&/cancel/i.test(String(x.reason?.message||'')))||!!signal?.aborted;
 const error=settled.find(x=>x.status==='rejected'&&!/cancel/i.test(String(x.reason?.message||'')));
 if(error){reason=String(error.reason?.message||error.reason);paused=true;}
 const result={total,completed,failed,skipped,unresolved,remaining:total-done,paused,cancelled,reason,failures,elapsedSeconds:(Date.now()-started)/1000,evalTokens,evalSeconds};update();return result;
}
module.exports={MODES,policy,classifyQueue};

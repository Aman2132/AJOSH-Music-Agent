'use strict';
// Bulk opt-in is separate from new playback. Only use with permission for the selected scope.
function plan(rows,queue,minPlays,match=()=>true){
 const result={total:rows.length,music:0,unknown:0,alreadySaved:0,approvedSource:0,queued:0,eligible:[]};
 for(const t of rows){
  if(t.plays<minPlays)continue;
  if(t.kind==='unknown'){result.unknown++;continue;}
  if(t.kind!=='music'||!match(t))continue;
  result.music++;
  if(t.download){result.alreadySaved++;continue;}
  if(t.source){result.approvedSource++;continue;}
  if(t.videoIds.some(v=>queue[v])){result.queued++;continue;}
  const id=t.videoIds.find(v=>/^[\w-]{11}$/.test(v));
  if(id)result.eligible.push(id);
 }
 return result;
}
function enqueue(rows,state,now=new Date().toISOString()){
 if(!state.settings.youtubePermission||!state.settings.youtubeHistoryAuto)return 0;
 const p=plan(rows,state.youtubeQueue,state.settings.minPlays,t=>require('./selection').matches(t,state.settings));
 for(const id of p.eligible)state.youtubeQueue[id]={status:'pending',origin:'history',attempts:0,time:now,message:'Eligible history song'};
 return p.eligible.length;
}
function counts(queue){const c={total:0,saved:0,waiting:0,failed:0,skipped:0,review:0};for(const q of Object.values(queue)){c.total++;if(q.status==='saved')c.saved++;else if(q.status==='failed')c.failed++;else if(q.status==='skipped')c.skipped++;else if(q.status==='waiting-review')c.review++;else c.waiting++;}return c;}
module.exports={plan,enqueue,counts};

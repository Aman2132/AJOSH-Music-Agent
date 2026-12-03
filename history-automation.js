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
function canProcess(entry, track, matches, now=Date.now()) {
 if(entry.status==='waiting-review')return track?.kind==='music'&&matches(track);
 if(entry.status==='skipped')return ['Outside current selection','Below current minimum play count'].includes(entry.message)&&matches(track);
 return ['pending','retry'].includes(entry.status)&&(!entry.nextTry||now>=Date.parse(entry.nextTry));
}
function availability(rows, queue, settings, scope, now=Date.now()) {
 const {matches,needsReview}=require('./selection');
 const selected=track=>!!track&&matches(track,settings);
 const result={ready:0,alreadySaved:0,noSource:0,needsLookup:0,waiting:0,needsAttention:0,review:0,filtered:0};
 for(const track of rows){
  if(track.excluded||track.kind==='other'||(track.method!=='recommendation'&&track.plays<settings.minPlays))continue;
  if(track.kind==='unknown'||(settings.excludeUncertain&&needsReview(track))){result.review++;continue;}
  if(!selected(track)){result.filtered++;continue;}
  if(track.download){result.alreadySaved++;continue;}
  if(track.source){result.ready++;continue;}
  const videos=track.videoIds.filter(id=>/^[\w-]{11}$/.test(id));
  if(scope==='permitted-history'&&videos.length){
   const queued=videos.map(id=>queue[id]).filter(Boolean);
   if(!queued.length||queued.some(entry=>canProcess(entry,track,selected,now)))result.ready++;
   else if(queued.some(entry=>['pending','retry','downloading'].includes(entry.status)))result.waiting++;
   else result.needsAttention++;
  }else if(settings.discover&&settings.jamendoId&&track.job?.status!=='unavailable')result.needsLookup++;
  else result.noSource++;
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
module.exports={plan,enqueue,counts,availability,canProcess};

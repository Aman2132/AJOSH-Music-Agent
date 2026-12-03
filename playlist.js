'use strict';
const selection=require('./selection');
const keys=track=>track.videoIds.length?track.videoIds:[track.id];
const isExcluded=(state,track)=>keys(track).some(id=>state.downloadExcluded?.[id]===true);
function choose(state,tracks,ids,included){
 if(!Array.isArray(ids)||ids.length>10000||typeof included!=='boolean')throw Error('Choose songs to include or exclude.');
 const found=ids.map(id=>tracks.find(t=>t.id===id));
 if(found.some(t=>!t))throw Error('A selected song is no longer available. Refresh the playlist.');
 state.downloadExcluded??={};
 for(const t of found)for(const id of keys(t)){
  if(included)delete state.downloadExcluded[id];else state.downloadExcluded[id]=true;
 }
 delete state.wizard.evidence.playlist;
 delete state.wizard.evidence.automation;
}
function queue(tracks,youtube,settings,scope){
 return tracks.filter(t=>selection.matches(t,settings)&&t.kind==='music').flatMap(t=>{
  const video=t.videoIds.find(id=>youtube[id]?.status==='downloading')||t.videoIds.find(id=>youtube[id])||t.videoIds[0];
  const entry=t.source?t.job:youtube[video];
  const available=!!t.source||scope==='permitted-history'&&!!video;
  const status=t.download?'completed':entry?.status==='downloading'?'active':
   !available||['failed','retry','waiting-review'].includes(entry?.status)||t.job?.status==='failed'?'attention':'waiting';
  const message=entry?.message||(!available?(video?'Choose the permitted YouTube scope or add an approved source.':'Add an approved audio source in track details.'):'');
  return [{id:t.id,videoId:video,title:t.title,artist:t.artist,status,message,thumbnail:t.thumbnail,canRetry:!!t.source||scope==='permitted-history'&&!!youtube[video],
   transferId:t.source?t.id:video,retryId:t.source?null:video,direct:!!t.source}];
 });
}
module.exports={isExcluded,choose,queue};

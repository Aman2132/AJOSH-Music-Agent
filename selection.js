'use strict';
const {norm} = require('./core');
const GiB = 1024**3;
function matches(track, settings) {
  if (track.excluded) return false;
  if (track.method!=='recommendation' && track.plays < settings.minPlays) return false;
  if (track.kind === 'other' || (settings.excludeUncertain && needsReview(track))) return false;
  return [['languages','language'],['genres','genre']].every(([key, field]) => {
    const choices = settings[key] || [];
    return !choices.length || choices.some(value => norm(value) === norm(track[field]));
  });
}
function needsReview(track) {
  return track.kind === 'unknown' || !!(track.review?.length && !track.source && !track.download);
}
function listeningSummary(tracks, settings) {
  const summary = {groupedUploads:0, atMinimum:0, rules:0, reviewed:0, needsReview:0, other:0};
  for (const track of tracks) {
    if (track.kind === 'music') summary.groupedUploads += Math.max(0, track.videoIds.length-1);
    if (track.plays < settings.minPlays) continue;
    if (track.kind === 'other') {summary.other++;continue;}
    summary.atMinimum++;
    if (needsReview(track)) summary.needsReview++;
    else if (track.method === 'rules') summary.rules++;
    else summary.reviewed++;
  }
  return summary;
}
function preview(tracks, settings) {
  const eligible = tracks.filter(t => matches(t,settings));
  return {music:eligible.filter(t=>t.kind==='music').length, uncertain:eligible.filter(t=>t.kind==='unknown').length,
    saved:eligible.filter(t=>t.download).length, review:tracks.filter(t=>needsReview(t)&&t.plays>=settings.minPlays).length};
}
function preferences(input, previous) {
  const s = {...previous};
  if ('minPlays' in input) s.minPlays=Math.max(1,Math.min(1000,Math.floor(Number(input.minPlays)||2)));
  for (const k of ['languages','genres']) if (typeof input[k]==='string') s[k]=[...new Set(input[k].split(',').map(x=>x.trim().slice(0,60)).filter(x=>norm(x)))].slice(0,15);
  if ('maxStorage' in input) s.maxStorage = Math.max(0, Math.min(10000, Number(input.maxStorage)||0));
  if (['best','compact'].includes(input.quality)) s.quality=input.quality;
  for (const k of ['excludeUncertain','auto','aiAuto','master','discover','enhance','youtubeAuto','youtubePermission']) if(typeof input[k]==='boolean')s[k]=input[k];
  if (!s.youtubePermission) {s.youtubeAuto=false;s.youtubeHistoryAuto=false;}
  if ([15,60,1440].includes(Number(input.interval))) s.interval=Number(input.interval);
  if (['eco','balanced','turbo'].includes(input.performanceMode)) s.performanceMode=input.performanceMode;
  for (const [key,max] of [['batchLimit',12],['parallelLimit',2]]) if(key in input)s[key]=Math.max(0,Math.min(max,Math.floor(Number(input[key])||0)));
  if (['auto','qwen2.5:1.5b','qwen2.5:3b','qwen2.5:7b'].includes(input.modelChoice)) s.modelChoice=input.modelChoice;
  if (typeof input.jamendoId==='string') s.jamendoId=input.jamendoId.slice(0,100);
  return s;
}
function budget(settings, downloads, filesystem) {
  const unique = new Map(downloads.filter(x=>x?.path).map(x=>[x.path,Number(x.bytes)||0]));
  const used = [...unique.values()].reduce((a,b)=>a+b,0);
  const limit = settings.maxStorage ? settings.maxStorage*GiB - used : Infinity;
  const disk = filesystem ? filesystem.bavail * filesystem.bsize - 32*1024**2 : Infinity;
  return Math.floor(Math.min(limit,disk,250*1024**2));
}
module.exports = {matches, needsReview, listeningSummary, preview, preferences, budget};

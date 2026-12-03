const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const hash = s => crypto.createHash('sha256').update(s).digest('hex');
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const cleanName = s => String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,110) || 'Unknown';
const clean = s => {const name=cleanName(s);return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)?'_'+name:name;};
function videoId(raw){try{const u=new URL(raw); if(u.protocol!=='https:')return null; if(u.hostname==='youtu.be')return /^[\w-]{11}$/.test(u.pathname.slice(1))?u.pathname.slice(1):null; if(!['www.youtube.com','youtube.com','music.youtube.com','m.youtube.com'].includes(u.hostname))return null; const id=u.searchParams.get('v')||u.pathname.match(/^\/shorts\/([\w-]{11})$/)?.[1];return /^[\w-]{11}$/.test(id||'')?id:null;}catch{return null;}}
function classify(title,channel,url){const t=title.toLowerCase(); if(/\b(reaction|tutorial|review|interview|gameplay|news|podcast|trailer|vlog|explained)\b/.test(t))return 'other'; if(/music\.youtube\.com/.test(url)||/\s-\sTopic$/i.test(channel)||/\b(official (music )?video|official audio|lyric(s| video)?|music video|audio song|full song|visualizer|remix|ost|unplugged)\b/.test(t))return 'music'; return 'unknown';}
function legacyTitle(title,channel=''){let t=title.replace(/^Watched\s+/i,'').replace(/\s*[([][^\])]*(?:official|lyrics?|audio|video|visualizer|hd|4k)[^\])]*[\])]/gi,'').trim(); let a=channel.replace(/\s*-\s*Topic$/i,''); const parts=t.split(/\s+[-–—]\s+/); if(parts.length>=2){a=parts.shift().trim();t=parts.join(' - ').trim();}return {artist:a||'Unknown artist',title:t||title};}
function knownTitle(value){
 const name=norm(value);
 return !!name&&!/^(?:unknown(?: track| title| song)?|untitled(?: recording| track| song)?|track(?: [0-9]+)?|audio|official audio|official video|music video|video|song)$/.test(name);
}
function knownArtist(value){
 const name=norm(value);
 return !!name&&!/^(?:unknown(?: artist)?|various artists|official|youtube|music)$/.test(name);
}
function parseTitle(title,channel='',url=''){
 let cleaned=title.replace(/^Watched\s+/i,'').trim();
 // Strip upload labels but retain words that distinguish covers, edits or mixes.
 const label=/\s*[([]\s*(?:(?:official\s+)?(?:music\s+video|video|audio|lyrics?(?:\s+video)?|visualizer)|hd|4k)\s*[\])]\s*$/i;
 while(label.test(cleaned))cleaned=cleaned.replace(label,'').trim();
 const separator=cleaned.match(/\s+[-–—]\s+/);
 if(separator){
  return {artist:cleaned.slice(0,separator.index).trim(),title:cleaned.slice(separator.index+separator[0].length).trim()};
 }
 const artist=/\s-\sTopic$/i.test(channel)||url.startsWith('https://music.youtube.com/')
  ? channel.replace(/\s*-\s*Topic$/i,'').trim():'';
 return {artist:artist||'Unknown artist',title:cleaned||title};
}
function makeEvent(raw){const url=String(raw.titleUrl||raw.url||'');const id=videoId(url);const time=Date.parse(raw.time);const title=String(raw.title||'').replace(/^Watched\s+/i,'').trim().slice(0,500);if(!id||!Number.isFinite(time)||!title||/^https?:\/\//.test(title))return null;const channel=String(raw.subtitles?.[0]?.name||raw.channel||'').slice(0,300);return {key:hash(`${id}|${new Date(time).toISOString()}`),id,time:new Date(time).toISOString(),title,channel,url:`https://${url.includes('music.youtube.com')?'music.youtube.com':'www.youtube.com'}/watch?v=${id}`};}
function parseHistory(data){if(!Array.isArray(data))throw Error('Expected a JSON array from Google Takeout.');return data.map(makeEvent).filter(Boolean);}
function defaults(folder){return {events:{},overrides:{},sources:{},downloads:{},settings:{folder,minPlays:2,auto:false,interval:60,aiModel:'',aiAuto:false},lastRun:null,logs:[],token:crypto.randomBytes(32).toString('hex')};}
function importEvents(state,events){let added=0; for(const e of events){if(!state.events[e.key]){state.events[e.key]=e;added++;}}return added;}
function tracks(state){
 const byVideo=new Map();
 for(const event of Object.values(state.events)){
  const stored=byVideo.get(event.id);
  if(!stored){byVideo.set(event.id,{...event,plays:1});continue;}
  stored.plays++;
  if(event.time>stored.time)Object.assign(stored,{time:event.time,title:event.title,channel:event.channel,url:event.url});
 }
 // Retain legacy identifiers where saved files, sources or user collections rely on them.
 const linked=new Set([
  ...Object.keys(state.downloads),...Object.keys(state.sources),...Object.keys(state.enhanced||{}),
  ...Object.keys(state.favorites||{}),...Object.values(state.playlists||{}).flatMap(list=>list.tracks||[]),
 ]);
 const videos=[...byVideo.values()].map(video=>{
  const override=state.overrides[video.id]||{};
  const kind=override.kind||classify(video.title,video.channel,video.url);
  const local=parseTitle(video.title,video.channel,video.url);
  const title=knownTitle(override.title)?override.title:local.title;
  const artist=knownArtist(override.artist)?override.artist:local.artist;
  const identity=knownTitle(title)&&knownArtist(artist)?hash(norm(artist)+'|'+norm(title)):'';
  return {video,override,kind,title,artist,identity};
 });
 const knownSongs=new Set(videos.filter(entry=>entry.kind==='music'&&entry.identity).map(entry=>entry.identity));
 const grouped=new Map();
 for(const {video,override,kind,title,artist,identity} of videos){
  const exactMatch=kind==='unknown'&&!override.kind&&identity&&knownSongs.has(identity);
  const resolvedKind=exactMatch?'music':kind;
  const review=[];
  if(resolvedKind==='unknown')review.push('Music status is unclear');
  if(resolvedKind!=='other'&&!knownTitle(title))review.push('Song title is unclear');
  if(resolvedKind!=='other'&&!knownArtist(artist))review.push('Artist is missing');
  let id=resolvedKind==='music'&&identity?identity:video.id;
  if(kind==='unknown'&&linked.has(video.id))id=video.id;
  if(kind==='music'){
   const legacy={...legacyTitle(video.title,video.channel),...override};
   const legacyId=hash(norm(legacy.artist)+'|'+norm(legacy.title));
   if(linked.has(legacyId))id=legacyId;
  }
  const method=override.classificationSource==='manual'?'manual':override.classificationSource==='ai'?'ai':'rules';
  let row=grouped.get(id);
  if(!row){
   row={id,videoIds:[],uploads:[],title,artist,kind:resolvedKind,review,method,
    genre:override.genre||'',language:override.language||'',mood:override.mood||'',plays:0,last:video.time,url:video.url};
   grouped.set(id,row);
  }
  row.videoIds.push(video.id);
  row.uploads.push({id:video.id,title:video.title,channel:video.channel,plays:video.plays,method});
  row.plays+=video.plays;
  if(video.time>row.last)row.last=video.time;
  if(row.method!==method)row.method='mixed';
  for(const key of ['genre','language','mood'])if(!row[key]&&override[key])row[key]=override[key];
 }
 for(const entry of Object.values(state.recommendedLibrary||{})){
  const {id,title,artist}=entry;
  if(!grouped.has(id)&&state.downloads[id])grouped.set(id,{id,title,artist,kind:'music',review:[],method:'recommendation',
   videoIds:[],uploads:[],plays:0,last:state.downloads[id].time||'',url:'',genre:'',language:'',mood:''});
 }
 return [...grouped.values()].sort((a,b)=>b.plays-a.plays||b.last.localeCompare(a.last)).map(track=>({
  ...track,source:state.sources[track.id]||null,
  download:state.downloads[track.id]||track.videoIds.map(video=>state.videoDownloads?.[video]).find(Boolean)||null,
 }));
}
function chooseModel(bytes=os.totalmem()){const gb=bytes/1024**3;return gb<7?'':gb<14?'qwen2.5:1.5b':'qwen2.5:3b';}
function validateSource(s){const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname==='localhost'||!u.hostname.includes('.')||/youtube\.com$|youtu\.be$|googlevideo\.com$/i.test(u.hostname))throw Error('Use an authorized direct HTTPS audio link, not a YouTube link.');return u.href;}
const audioTypes={'audio/mpeg':'.mp3','audio/mp3':'.mp3','audio/flac':'.flac','audio/x-flac':'.flac','audio/mp4':'.m4a','audio/x-m4a':'.m4a','audio/wav':'.wav','audio/x-wav':'.wav','audio/ogg':'.ogg','audio/aac':'.aac','audio/webm':'.webm'};
async function download(track,folder,fetcher=fetch,options={}){const url=validateSource(track.source.url);const response=await fetcher(url,{redirect:'error',signal:options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(180000)]):AbortSignal.timeout(180000),headers:{Accept:'audio/*'}});if(!response.ok)throw Error(`HTTP ${response.status}`);const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();const ext=audioTypes[type];if(!ext||!response.body)throw Error('Source did not return a supported audio file.');const max=options.maxBytes??250*1024*1024;const total=Number(response.headers.get('content-length'))||0;const started=Date.now();if(Number(response.headers.get('content-length'))>max)throw Error('Audio exceeds 250 MB limit.');const dir=path.join(folder,clean(track.artist));await fsp.mkdir(dir,{recursive:true});const name=clean(track.title)+' ['+track.id.slice(0,8)+']'+ext;const target=path.join(dir,name);const tmp=target+'.'+crypto.randomUUID()+'.part';let bytes=0;try{await pipeline(Readable.fromWeb(response.body),new Transform({transform(chunk,enc,cb){bytes+=chunk.length;options.progress?.({bytes,total,speed:Math.round(bytes/Math.max(1,(Date.now()-started)/1000))});cb(bytes>max?Error('Audio exceeds limit'):null,chunk);}}),fs.createWriteStream(tmp,{flags:'wx'}));if(!bytes)throw Error('Empty audio');await options.validate?.(tmp);await fsp.copyFile(tmp,target,fs.constants.COPYFILE_EXCL);return {path:target,bytes,time:new Date().toISOString()};}catch(e){if(e.code==='EEXIST'&&fs.existsSync(target)){const bytes=(await fsp.stat(target)).size;if(!bytes||bytes>max)throw Error('Saved audio exceeds available library storage.');await options.validate?.(target);return {path:target,bytes,time:new Date().toISOString()};}throw e;}finally{await fsp.rm(tmp,{force:true});}}
module.exports={hash,norm,clean,videoId,classify,parseTitle,knownTitle,knownArtist,makeEvent,parseHistory,defaults,importEvents,tracks,chooseModel,validateSource,download};

'use strict';
// Uses external yt-dlp only for media the user has permission to download.
const fs=require('node:fs'),fsp=require('node:fs/promises'),path=require('node:path');
const {spawn}=require('node:child_process');
const {videoId,clean}=require('./core');
const tools=require('./tools-windows');
function locate(){return tools.locate('yt-dlp');}
function command(args,{signal,onLine=()=>{},timeout=10*60*1000}={}){return new Promise((resolve,reject)=>{
 let done=false,text='',failure;const p=spawn(locate(),args,{windowsHide:true,stdio:['ignore','pipe','pipe'],signal});
 const timer=setTimeout(()=>{failure=Error('Music retrieval timed out');p.kill();},timeout);
 function finish(error,result){if(done)return;done=true;clearTimeout(timer);error?reject(error):resolve(result);}
 function listen(stream){
  let pending='';stream.setEncoding('utf8');stream.on('data',chunk=>{
   text=(text+chunk).slice(-20000);const lines=(pending+chunk).split(/\r?\n/);pending=lines.pop().slice(-20000);
   for(const line of lines)if(line)onLine(line);
  });stream.on('end',()=>{if(pending)onLine(pending);});
 }
 listen(p.stdout);listen(p.stderr);
 p.on('error',e=>{failure=signal?.aborted?signal.reason:Error('yt-dlp unavailable or could not start: '+e.message);});
 p.on('close',code=>finish(failure||(code===0?null:Error('yt-dlp failed ('+code+'): '+text.slice(-450))),text));
 });}
async function status(){try{return {available:true,version:(await command(['--version'],{timeout:10000})).trim()};}catch(e){return {available:false,version:'',reason:e.message};}}
async function install(report=()=>{},signal){
 if((await status()).available)return;report('Installing yt-dlp with Windows Package Manager');
 await tools.install('yt-dlp',async()=> (await status()).available,signal);
}
async function downloadYouTube(t,video,folder,{signal,progress=()=>{},maxBytes=250*1024**2,quality='best',validate}={}){
 if(!/^[\w-]{11}$/.test(video)||!t.videoIds?.includes(video))throw Error('Invalid video association');
 const dir=path.join(folder,clean(t.artist));
 const outputDir=validate?path.join(dir,'.ajosh-downloads'):dir;
 await fsp.mkdir(outputDir,{recursive:true});
 const pattern=clean(t.title).replace(/%/g,'%%')+' ['+video+'].%(ext)s';
 const reported=[];
 await command(['--ignore-config','--no-playlist','--no-overwrites','--continue','--max-filesize',String(maxBytes),'--no-warnings','--no-simulate','--format',quality==='compact'?'bestaudio[abr<=128]':'bestaudio','--progress','--paths',outputDir,'--output',pattern,'--print','after_move:filepath','--newline','--progress-template','download:%(progress.downloaded_bytes)s|%(progress.total_bytes,progress.total_bytes_estimate)s','https://www.youtube.com/watch?v='+video],{signal,timeout:12*60*1000,onLine:line=>{
  const m=line.match(/^(?:\[download\]\s*)?(\d+)\|(\d+|NA)$/);if(m)progress({bytes:Number(m[1]),total:Number(m[2])||0});else if(path.isAbsolute(line.trim()))reported.push(line.trim());
 }});
 const allowed=new Set(['.mp3','.m4a','.mp4','.ogg','.opus','.webm','.aac','.flac','.wav']);
 const existing=reported.filter(file=>fs.existsSync(file));
 const candidate=existing.at(-1);if(!candidate)throw Error('Downloader exited without reporting a saved file');
 const realDir=await fsp.realpath(outputDir),real=await fsp.realpath(candidate);
 if(path.dirname(real)!==realDir||!allowed.has(path.extname(real).toLowerCase()))throw Error('Unexpected output file location or format');
 let saved=real;
 try {
  const stat=await fsp.stat(real);
  if(!stat.isFile()||!stat.size||stat.size>maxBytes)throw Error('Downloaded audio exceeds the size limit or is empty.');
  if(validate){
   await validate(real);
   signal?.throwIfAborted();
   saved=path.join(dir,path.basename(real));
   try{await fsp.copyFile(real,saved,fs.constants.COPYFILE_EXCL);}
   catch(e){if(e.code!=='EEXIST')throw e;await validate(saved);}
  }
  const bytes=(await fsp.stat(saved)).size;
  if(!bytes||bytes>maxBytes)throw Error('Saved audio exceeds available library storage.');
  return {path:saved,bytes,time:new Date().toISOString(),provider:'YouTube',videoId:video,format:path.extname(saved).slice(1)};
 }finally{
  if(validate&&!signal?.aborted)await fsp.rm(real,{force:true});
 }
}
module.exports={locate,command,status,install,downloadYouTube};

'use strict';
const fs=require('node:fs'),fsp=require('node:fs/promises'),path=require('node:path');
const {pipeline}=require('node:stream/promises');

function filenamePart(value){
 return String(value||'Unknown').replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/g,'').slice(0,65)||'Unknown';
}

async function exportLibrary(tracks,destination,{signal,progress=()=>{},includeArtwork=true,fetcher=fetch}={}){
 const saved=tracks.filter(t=>t.download?.path);
 if(!saved.length)throw Error('Save some songs offline before exporting your library.');
 signal?.throwIfAborted();
 // A fresh directory prevents overwriting an earlier export or the originals.
 const folder=await fsp.mkdtemp(path.join(path.resolve(destination),'AJOSH Music-'));
 const seen=new Set(),skipped=[],artworkWarnings=[];
 let copied=0,duplicates=0,withArtwork=0;
 for(let i=0;i<saved.length;i++){
  signal?.throwIfAborted();
  const t=saved[i];
  let source;
  try{
   source=await fsp.realpath(t.download.path);
   if(!(await fsp.stat(source)).isFile())throw Error('Saved audio is not a file');
  }catch(error){
   skipped.push({title:t.title,reason:error.code==='ENOENT'?'Saved audio is missing':error.message});
   progress('Exporting library',i+1,saved.length,t.title);continue;
  }
  const key=process.platform==='win32'?source.toLowerCase():source;
  if(seen.has(key)){duplicates++;progress('Exporting library',i+1,saved.length,t.title);continue;}
  seen.add(key);
  const name=String(copied+1).padStart(String(saved.length).length,'0')+' - '+filenamePart(t.artist)+' - '+filenamePart(t.title);
  const base=path.join(folder,name),target=base+path.extname(source);
  let artwork;
  if(includeArtwork){
   progress('Adding cover art',i,saved.length,t.title);
   artwork=await require('./export-artwork').exportWithArtwork(t,source,base,{signal,fetcher});
   if(artwork.warning)artworkWarnings.push({title:t.title,reason:artwork.warning});
   if(artwork.artwork)withArtwork++;
  }
  try{
   if(!artwork?.target)await pipeline(fs.createReadStream(source),fs.createWriteStream(target,{flags:'wx'}),{signal});
  }catch(error){
   await fsp.rm(target,{force:true});
   throw Error('Export stopped. '+copied+' tracks remain in '+folder+'. '+error.message,{cause:error});
  }
  copied++;progress('Exporting library',i+1,saved.length,t.title);
 }
 if(skipped.length||artworkWarnings.length){
  await fsp.writeFile(path.join(folder,'Export notes.txt'),[...skipped,...artworkWarnings].map(t=>t.title+': '+t.reason).join('\r\n'));
 }
 const reason=copied+' tracks exported to '+folder+'. '+withArtwork+' with embedded cover art.'+
  (skipped.length?' '+skipped.length+' unavailable files skipped.':'')+
  (artworkWarnings.length?' '+artworkWarnings.length+' cover art warnings.':'')+
  (skipped.length||artworkWarnings.length?' See Export notes.txt.':'');
 return {folder,copied,duplicates,withArtwork,artworkWarnings:artworkWarnings.length,skipped:skipped.length,status:skipped.length||artworkWarnings.length?'completed-with-failures':'completed',reason};
}
module.exports={exportLibrary};

'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const up=require('./upgrades');

async function thumbnailBytes(url,{signal,fetcher=fetch}={}){
 const parsed=new URL(url);
 if(parsed.protocol!=='https:'||parsed.hostname!=='i.ytimg.com'||parsed.username||parsed.password||parsed.port)throw Error('Thumbnail URL is not supported');
 const response=await fetcher(parsed.href,{redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});
 if(!response.ok||!response.body)throw Error('Thumbnail could not be downloaded');
 const max=5*1024*1024;
 if(Number(response.headers.get('content-length'))>max){await response.body.cancel();throw Error('Thumbnail is too large');}
 const reader=response.body.getReader(),chunks=[];let bytes=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>max)throw Error('Thumbnail is too large');chunks.push(value);}
 }finally{await reader.cancel();reader.releaseLock();}
 if(!bytes)throw Error('Thumbnail is empty');
 return Buffer.concat(chunks);
}

// Remuxing changes the container and tags, without re-encoding the audio.
// Android documents Opus in an Ogg container with the .ogg extension.
const containers={mp3:'.mp3',aac:'.m4a',alac:'.m4a',flac:'.flac',opus:'.ogg',vorbis:'.ogg'};
function pictureBlock(jpeg,width,height){
 const integer=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
 const mime=Buffer.from('image/jpeg');
 return Buffer.concat([integer(3),integer(mime.length),mime,integer(0),integer(width),integer(height),integer(24),integer(0),integer(jpeg.length),jpeg]).toString('base64');
}
function metadataValue(value){return String(value).replace(/[\\=;#\n\r]/g,c=>'\\'+c);}
async function exportWithArtwork(track,source,base,{signal,fetcher=fetch}={}){
 if(!track.thumbnail)return {warning:'No thumbnail is available; existing audio and artwork were preserved.'};
 let temp,target,coverReady=false;
 try{
  signal?.throwIfAborted();
  const bytes=await thumbnailBytes(track.thumbnail,{signal,fetcher});
  temp=await fs.mkdtemp(path.join(os.tmpdir(),'ajosh-cover-'));
  const raw=path.join(temp,'thumbnail'),cover=path.join(temp,'cover.jpg');
  await fs.writeFile(raw,bytes);
  await up.exec('ffmpeg',['-nostdin','-v','error','-i',raw,'-vf','scale=600:600:force_original_aspect_ratio=decrease','-frames:v','1','-update','1',cover],{signal,timeout:30000});
  coverReady=true;
  const info=await up.probe(source,signal),extension=containers[info.codec];
  if(!extension)throw Error('This audio format cannot carry embedded cover art without audio conversion');
  target=base+extension;
  let inputs=['-i',source,'-i',cover],mapping=['-map','0:a:0','-map','1:v:0','-map_metadata','0','-c','copy',
   '-metadata:s:v','title=Album cover','-metadata:s:v','comment=Cover (front)','-disposition:v','attached_pic'];
  if(['opus','vorbis'].includes(info.codec)){
   // Ogg stores artwork in a Vorbis comment, rather than a video stream.
   // Use a metadata file to avoid Windows command-line length limits.
   const image=JSON.parse(await up.exec('ffprobe',['-v','error','-show_streams','-of','json',cover],{signal,timeout:30000})).streams[0];
   const sourceInfo=JSON.parse(await up.exec('ffprobe',['-v','error','-show_streams','-show_format','-of','json',source],{signal,timeout:30000}));
   const tags={...sourceInfo.format?.tags,...sourceInfo.streams?.find(s=>s.codec_type==='audio')?.tags};
   for(const key of Object.keys(tags))if(key.toUpperCase()==='METADATA_BLOCK_PICTURE')delete tags[key];
   tags.METADATA_BLOCK_PICTURE=pictureBlock(await fs.readFile(cover),image.width,image.height);
   const metadata=path.join(temp,'cover-metadata.txt');
   await fs.writeFile(metadata,';FFMETADATA1\n'+Object.entries(tags).map(([key,value])=>metadataValue(key)+'='+metadataValue(value)).join('\n')+'\n');
   inputs=['-i',source,'-f','ffmetadata','-i',metadata];
   mapping=['-map','0:a:0','-map_metadata','0','-map_metadata:s:a:0','1','-c:a','copy'];
  }
  await up.exec('ffmpeg',['-nostdin','-v','error','-n',...inputs,...mapping,
   '-metadata','title='+String(track.title||''),'-metadata','artist='+String(track.artist||''),
   '-metadata:s:a:0','title='+String(track.title||''),'-metadata:s:a:0','artist='+String(track.artist||''),target],{signal,timeout:300000});
  const result=JSON.parse(await up.exec('ffprobe',['-v','error','-show_streams','-of','json',target],{signal,timeout:30000}));
  if(!result.streams?.some(s=>s.disposition?.attached_pic===1))throw Error('The exported file did not retain its cover art');
  return {target,artwork:true};
 }catch(error){
  if(target)await fs.rm(target,{force:true});
  signal?.throwIfAborted();
  // Keep a matching JPEG beside the original-format copy when embedding fails.
  if(coverReady)await fs.copyFile(path.join(temp,'cover.jpg'),base+'.jpg');
  return {warning:(coverReady?'Cover saved as a separate JPEG. ':'Cover unavailable. ')+error.message};
 }finally{
  if(temp)await fs.rm(temp,{recursive:true,force:true});
 }
}
module.exports={exportWithArtwork,thumbnailBytes};

'use strict';
// Electron runs this function inside the sandboxed window after load.
async function validateStartup(){
 const $=id=>document.getElementById(id);
 const root=document.documentElement;
 const deadline=Date.now()+10000;
 const api=window.music;
 if(typeof api?.snapshot!=='function'||typeof api?.onUpdate!=='function'||typeof api?.onTasks!=='function')throw Error('Desktop API is not available');
 const snap=await api.snapshot();
 while(root.dataset.ajoshReady!=='true'&&Date.now()<deadline){
  if(root.dataset.ajoshError)throw Error(root.dataset.ajoshError);
  await new Promise(resolve=>setTimeout(resolve,30));
 }
 function open(id){
  document.querySelector('.nav[data-page="'+id+'"]')?.click();
  return !$(id)?.hidden&&document.querySelectorAll('main > section:not([hidden])').length===1;
 }
 const initialHome=!$('home').hidden;
 const homeCards=document.querySelectorAll('#homeTracks .track-card').length;
 const pages=['library','player','setup','automation','downloads','settings','diagnostics','insights','favorites','playlists','home'];
 const navigation=Object.fromEntries(pages.map(id=>[id,open(id)]));
 open('library');
 $('listView').click();
 const trackRows=document.querySelectorAll('#libraryRows .track-row:not(.head)').length;
 const listVisible=$('listView').getAttribute('aria-pressed')==='true'&&trackRows>0;
 $('gridView').click();
 const gridVisible=$('gridView').getAttribute('aria-pressed')==='true'&&document.querySelectorAll('#libraryRows .track-card').length===trackRows;
 open('setup');
 const wizardSteps=$('wizardSteps').children.length;
 return {ready:root.dataset.ajoshReady==='true',error:root.dataset.ajoshError||null,initialHome,bridgePreserved:window.music===api,
  total:snap.total,homeCards,expectedHome:Math.min(5,snap.tracks.filter(t=>t.kind==='music').length),
  trackRows,listVisible,gridVisible,wizardSteps,statusVisible:!!$('activityText')?.textContent,navigation};
}
function assertStartup(result,expectedEvents){
 if(!result.ready||result.error||!result.initialHome||!result.bridgePreserved||result.total!==expectedEvents||
  result.homeCards!==result.expectedHome||!result.trackRows||!result.listVisible||!result.gridVisible||
  result.wizardSteps!==10||!result.statusVisible||!['library','player','setup','automation','downloads','settings','diagnostics','insights','favorites','playlists','home'].every(k=>result.navigation[k])){
  throw Error('AJOSH startup validation failed: '+JSON.stringify(result));
 }
 return result;
}
module.exports={validateStartup,assertStartup};

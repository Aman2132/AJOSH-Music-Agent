'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const api={};
for (const name of [
 'chatgptConnect','chatgptModels','chatgptVerify','chatgptDisconnect','chatgptManage',
 'chatgptCopy','chatgptImport','chatgptDiscard','recommend','recommendCopy','recommendImport','recommendSave',
 'snapshot','systemCheck','import','folder','settings','selectionPreview','wizardMove','chooseDownloads','confirmPlaylist','analyzeTaste','addRecommendation','recommendSource',
 'useLocalRules','reviewTracks','aiStatus','aiSetup','aiTest','aiBatch','retryAIFailures','aiTrack','audioCheck','audioSetup',
 'run','historyStart','resume','stopTask','pause','queueRun','youtubeRetry','youtubeSingle',
 'download','enhance','classify','source','manifest','backup','exportLibrary','startup','favorite','playlist',
 'openFolder','extensionFolder','youtube','takeout','copyToken','syncCheck'
]) api[name]=(...args)=>ipcRenderer.invoke(name,...args);
function subscribe(channel,callback){
 if(typeof callback!=='function')throw TypeError('Expected a callback');
 const listener=(_event,value)=>callback(value);
 ipcRenderer.on(channel,listener);
 return ()=>ipcRenderer.removeListener(channel,listener);
}
api.onUpdate=callback=>subscribe('update',callback);
api.onTasks=callback=>subscribe('tasks',callback);
contextBridge.exposeInMainWorld('music',Object.freeze(api));

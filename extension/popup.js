'use strict';
const token=document.getElementById('token'),status=document.getElementById('status'),save=document.getElementById('save');
async function show(){
 const s=await chrome.storage.local.get(['token','events','lastSync','pairedAt']);
 token.value=s.token||'';
 status.textContent=(s.events?.length||0)+' queued · '+(s.lastSync?'Last sync '+new Date(s.lastSync).toLocaleString():s.pairedAt?'Paired · play a video for 30 seconds':'Waiting to pair');
}
show();
save.onclick=async()=>{
 const value=token.value.trim();
 if(!/^[a-f0-9]{64}$/.test(value)){status.textContent='Enter the 64-character pairing code from AJOSH.';return;}
 save.disabled=true;save.textContent='Pairing…';status.textContent='Connecting to AJOSH…';
 try{
  const response=await fetch('http://127.0.0.1:47831/pair',{method:'POST',headers:{Authorization:'Bearer '+value}});
  if(!response.ok)throw Error(response.status===401?'The pairing code was rejected. Copy it again from AJOSH.':'AJOSH pairing returned HTTP '+response.status);
  await chrome.storage.local.set({token:value,pairedAt:new Date().toISOString()});
  const result=await chrome.runtime.sendMessage({type:'sync'});
  await show();
  if(!result?.ok)status.textContent+=' · '+result?.error;
 }catch(error){status.textContent=error.message==='Failed to fetch'?'Open the AJOSH desktop app, then retry pairing.':error.message;}
 finally{save.disabled=false;save.textContent='Pair browser';}
};

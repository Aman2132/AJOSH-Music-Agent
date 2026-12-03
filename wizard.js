"use strict";
const steps = ['prepare', 'history', 'criteria', 'ai', 'playlist', 'downloads', 'finish'];
function defaults() {return {version:2,current:0,evidence:{},finished:false,path:null};}
function migrate(value) {
 if(value?.version===2)return {...defaults(),...value,current:Math.max(0,Math.min(6,Number(value.current)||0)),evidence:{...value.evidence}};
 const old=value||{};
 const mapping=[0,1,3,3,3,0,2,4,6,6];
 return {...defaults(),...old,version:2,current:old.finished?6:mapping[old.current]||0,evidence:{...old.evidence},path:old.finished?'ai':null};
}
function activeModel(settings) {
 if(settings.aiProvider==='rules')return '';
 if(settings.aiProvider==='chatgpt')return 'chatgpt-plan';
 if(settings.aiProvider==='chatgpt-json')return 'chatgpt-json';
 return settings.aiModel;
}
function confirmed(step,state,live) {
 const e=state.wizard.evidence,model=activeModel(state.settings);
 switch(step){
  case 'prepare':return !!e.welcome&&!!e.audio&&!!live.ffmpeg&&!!live.youtubeTools?.available;
  case 'history':return Object.keys(state.events).length>0;
  case 'criteria':return !!e.criteria&&!!state.wizard.path;
  case 'ai':return state.wizard.path==='direct'||!!model&&e.ai?.model===model&&!!e.taste;
  case 'playlist':return !!e.playlist;
  case 'downloads':return !!e.automation&&!state.wizard.pendingAutomation;
  case 'finish':return !!state.wizard.finished;
  default:return false;
 }
}
function view(state,live){return {...state.wizard,completed:steps.filter(s=>confirmed(s,state,live))};}
function navigate(state,live,action){
 const w=state.wizard,step=steps[w.current];
 if(action==='previous')w.current=w.current===4&&w.path==='direct'?2:Math.max(0,w.current-1);
 else if(['direct','ai'].includes(action)&&step==='criteria'&&w.evidence.criteria){
  w.path=action;delete w.evidence.playlist;delete w.evidence.automation;w.current=action==='direct'?4:3;
 }else if(action==='next'&&confirmed(step,state,live)&&step!=='finish')w.current++;
 else if(action==='finish'&&step==='finish'&&steps.slice(0,-1).every(s=>confirmed(s,state,live)))w.finished=true;
 else throw Error('Complete the requirement shown for this step before continuing.');
 return view(state,live);
}
module.exports={steps,defaults,migrate,activeModel,confirmed,view,navigate};

'use strict';
const steps = ['welcome', 'history', 'ai', 'performance', 'test', 'audio', 'criteria', 'automation', 'sync', 'finish'];
function defaults() {
  return {current:0, evidence:{}, finished:false};
}
function confirmed(step, state, live) {
  const e = state.wizard.evidence;
  switch (step) {
    case 'welcome': return !!e.welcome;
    case 'history': return Object.keys(state.events).length > 0;
    case 'ai': return !!state.settings.aiModel && e.ai?.model === state.settings.aiModel;
    case 'performance': return e.performance === state.settings.performanceMode;
    case 'test': return e.test?.model === state.settings.aiModel && e.test.usable > 0;
    case 'audio': return !!live.ffmpeg && !!live.youtubeTools?.available && !!e.audio;
    case 'criteria': return !!e.criteria;
    case 'automation': return !!e.automation;
    case 'sync': return !!state.extensionLastSync || e.sync === 'skipped';
    case 'finish': return !!state.wizard.finished;
    default: return false;
  }
}
function view(state, live) {
  return {...state.wizard, completed:steps.filter(s=>confirmed(s,state,live))};
}
function navigate(state, live, action) {
  const wizard = state.wizard;
  const step = steps[wizard.current];
  if (action === 'previous') wizard.current = Math.max(0, wizard.current - 1);
  else if (action === 'skip' && step === 'sync') {wizard.evidence.sync='skipped'; wizard.current++;}
  else if (action === 'next' && confirmed(step, state, live) && step !== 'finish') wizard.current++;
  else if (action === 'finish' && step === 'finish' && steps.slice(0,-1).every(s=>confirmed(s,state,live))) wizard.finished=true;
  else throw Error('Complete the requirement shown for this step before continuing.');
  return view(state, live);
}
module.exports = {steps, defaults, confirmed, view, navigate};

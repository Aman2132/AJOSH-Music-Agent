'use strict';
const { randomUUID } = require('node:crypto');
const active = new Set(['queued', 'initializing', 'running', 'retrying']);
const terminal = new Set(['paused', 'completed', 'completed-with-failures', 'failed', 'cancelled']);

function createTasks(publish) {
  const entries = new Map();
  function list() { return [...entries.values()].reverse().map(({ abort, stop, group, ...task }) => ({...task})); }
  function run(name, options, work) {
    const {id = randomUUID(), user = true, cancellable = true, group = null} = options;
    if (!/^[\w-]{1,80}$/.test(id) || entries.has(id)) throw Error('Invalid or duplicate activity ID');
    if (group && [...entries.values()].some(t => t.group === group && active.has(t.status))) {
      throw Error('Another music task is running. Check Activity for its progress.');
    }
    while (entries.size >= 32) {
      const old = [...entries.values()].find(t => terminal.has(t.status));
      if (!old) throw Error('Too many active tasks');
      entries.delete(old.id);
    }
    const abort = new AbortController();
    const task = {id, name, user, cancellable, group, abort, status:'queued', startedAt:new Date().toISOString()};
    entries.set(id, task);
    function progress(stage, current, total, status = 'running', detail = '', details = {}) {
      Object.assign(task, {stage, current, total, status, detail, ...details});
      publish(list());
    }
    publish(list());
    return (async () => {
      progress(name, null, null, 'initializing');
      try {
        const value = await work({signal:abort.signal, progress});
        const status = task.stop || (terminal.has(value?.status) ? value.status : 'completed');
        Object.assign(task, {status, reason:value?.reason || '', endedAt:new Date().toISOString()});
        return task.stop ? {...value, status} : value;
      } catch (error) {
        Object.assign(task, {status:task.stop || 'failed', reason:String(error.message).slice(0, 400), endedAt:new Date().toISOString()});
        if (task.stop) return {status:task.stop, reason:task.reason};
        throw error;
      } finally { publish(list()); }
    })();
  }
  function stop(id, pause = false) {
    const t = entries.get(id);
    if (!t?.cancellable || !active.has(t.status)) return false;
    t.stop = pause ? 'paused' : 'cancelled';
    t.abort.abort(Object.assign(Error(pause?'Paused by user.':'Cancelled by user.'),{code:pause?'TASK_PAUSED':'TASK_CANCELLED'}));
    return true;
  }
  return {list, run, stop};
}
module.exports = {createTasks, active};

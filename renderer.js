(() => {
  'use strict';
  const api = window.music;
  const $ = id => document.getElementById(id);
  const text = (id, value) => { const n = $(id); if (n && n.textContent !== String(value)) n.textContent = value; };
  const iconPaths = {
    brand: 'M4 13v-2m4 6V7m4 13V4m4 13V7m4 6v-2',
    home: 'M3 10l9-7 9 7v10H4V10m5 10v-6h6v6',
    library: 'M4 4v16m5-16v16m5-15 5 14',
    heart: 'M20.8 9c0 3.6-4.2 6.5-8.8 10-4.6-3.5-8.8-6.4-8.8-10 0-2.4 1.8-4 4-4 1.9 0 3.4 1.2 4.8 2.7C13.4 6.2 15 5 16.8 5c2.2 0 4 1.6 4 4z',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    music: 'M9 18V6l11-2v12M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0zm11-2a3 2 0 1 1-6 0 3 2 0 1 1 6 0z',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    chart: 'M4 20h16M7 16v-5m5 5V5m5 11V8',
    bolt: 'M13 2 5 13h6l-1 9 9-12h-6l1-8z',
    settings: 'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4',
    sparkles: 'M12 3c0 5-3 8-8 8 5 0 8 3 8 8 0-5 3-8 8-8-5 0-8-3-8-8zm6 13v6m-3-3h6',
    search: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5-2 5 5',
    activity: 'M3 12h5l3-6 3 12 3-6h4',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    left: 'M20 12H5m6-6-6 6 6 6',
    chevron: 'm6 15 6-6 6 6',
    play: 'M8 5l12 7-12 7z',
    pause: 'M9 5v14m6-14v14',
    previous: 'M6 5v14m13-13-10 6 10 6z',
    next: 'M18 5v14M5 6l10 6-10 6z',
    repeat: 'm16 3 4 4-4 4m4-4H7a3 3 0 0 0-3 3m4 11-4-4 4-4m-4 4h13a3 3 0 0 0 3-3',
    shuffle: 'M4 7h2c4 0 7 10 11 10h3m-4-4 4 4-4 4M4 17h2c1.6 0 2.8-1.2 4-3m3-4c1.3-2 2.5-3 4-3h3m-4-4 4 4-4 4',
    volume: 'M4 9v6h4l5 4V5L8 9zm13-1a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14',
    mute: 'M4 9v6h4l5 4V5L8 9zm13 1 5 5m0-5-5 5',
    grid: 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
    plus: 'M12 5v14M5 12h14',
    x: 'm6 6 12 12M18 6 6 18',
    check: 'm5 12 4 4L19 6',
    more: 'M5 12h.01m7 0h.01m7 0h.01',
    chip: 'M6 6h12v12H6zm4 4h4v4h-4zM9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3',
    file: 'M6 3h8l4 4v14H6zm8 0v5h4M9 12h6m-6 4h6',
    shield: 'M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6zm-4 9 3 3 5-5'
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const n = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    n.setAttribute('viewBox', '0 0 24 24'); n.setAttribute('fill', 'none'); n.setAttribute('stroke', 'currentColor'); n.setAttribute('stroke-width', name === 'brand' ? 2.1 : 1.65);
    n.setAttribute('stroke-linecap', 'round'); n.setAttribute('stroke-linejoin', 'round'); n.setAttribute('aria-hidden', 'true'); p.setAttribute('d', iconPaths[name] || iconPaths.music);
    if (name === 'play') p.setAttribute('fill', 'currentColor');
    n.append(p); return n;
  }
  function el(tag, className, ...children) {
    const n = document.createElement(tag); if (className) n.className = className;
    n.append(...children.filter(v => v !== null && v !== undefined)); return n;
  }
  function button(label, callback, className = '', image = '', accessible = label) {
    const b = el('button', 'button ' + className, image ? icon(image) : null, label);
    b.type = 'button'; if (accessible) { b.setAttribute('aria-label', accessible); if (!label) b.title = accessible; }
    b.onclick = callback; return b;
  }
  const actionRow = (...nodes) => el('div', 'actions', ...nodes);
  const number = n => Number(n || 0).toLocaleString();
  const gib = n => Number(n || 0) / 1024 ** 3;
  const size = n => gib(n).toFixed(1) + ' GB';
  function infoList(pairs) {
    const n = el('dl', 'data-list');
    for (const [key, value] of pairs) n.append(el('dt', '', key), el('dd', '', String(value ?? '—')));
    return n;
  }
  const activeStatuses = new Set(['queued', 'initializing', 'running', 'retrying']);
  const names = { home: 'Home', library: 'Music library', favorites: 'Favorites', playlists: 'Playlists', player: 'Now playing', downloads: 'Downloads', insights: 'Music insights', automation: 'Automation', settings: 'Settings', diagnostics: 'Diagnostics', setup: 'Guided setup' };
  const wizardNames = ['PC and audio tools', 'Listening history', 'Choose your music', 'Music taste with AI', 'Review playlist', 'Download queue', 'Setup complete'];
  const keys = ['prepare', 'history', 'criteria', 'ai', 'playlist', 'downloads', 'finish'];
  let guideProvider = null, playlistPage = 0, playlistSearch = '', playlistSort = 'plays', queueTab = 'waiting', queuePage = 0;
  const pending = new Map(), feedback = new Map(), cache = new Map();
  let state, tracks = [], byId = new Map(), tasks = [], page = 'home', pinned = null, localStatus = null, search = '', filter = 'All tracks', libraryPage = 0, libraryPageSize = 12, favoritesPage = 0, downloadsPage = 0, libraryView = 'list';
  let currentId = null, variant = 'original', queue = [], customQueue = false, shuffle = false, repeat = false, pendingRoute = null, viewScheduled = false;
  let first = true, lastWizardStep = null, previewTimer, previewRequest = 0, fallbackId = 0;
  const audio = $('audio');
  function activityItem(id) { return tasks.find(t => t.id === id); }
  function reportText(t) {
    if (!t) return 'Ready to use';
    if (t.status === 'failed') return t.name + ' failed' + (t.reason ? ' · ' + t.reason : '');
    if (t.status === 'paused') return 'Processing paused' + (t.reason ? ' · ' + t.reason : '');
    if (t.status === 'cancelled') return 'Operation cancelled';
    if (t.status === 'completed-with-failures') return 'Completed with issues' + (t.reason ? ' · ' + t.reason : '');
    if (t.status === 'completed') return t.reason || 'Completed · ' + t.name;
    if (!t.stage) return t.name + '…';
    const unit = t.stage === 'Downloading audio' || t.stage === 'Downloading local model';
    if (t.total > 0) return t.stage + ' · ' + (unit ? Math.min(100, Math.round(100 * t.current / t.total)) + '%' : number(t.current) + ' of ' + number(t.total)) + (t.detail ? ' · ' + t.detail : '');
    return t.stage + (t.detail ? ' · ' + t.detail : '…');
  }
  function tone(t) {
    return t?.status === 'failed' ? 'error' : activeStatuses.has(t?.status) ? 'busy' : ['paused', 'cancelled', 'completed-with-failures'].includes(t?.status) ? 'warn' : 'good';
  }
  function local(message, error = false) { pinned = null; localStatus = { message, tone: error ? 'error' : 'good' }; paintActivity(); }
  function paintActivity() {
    const running = tasks.filter(t => activeStatuses.has(t.status));
    const pin = activityItem(pinned);
    const start = [...pending.values()].findLast(p => p.id === pinned);
    const selected = (pin || start) ? pin : running.find(t => t.user) || (!localStatus ? running[0] : null);
    text('activityText', selected ? reportText(selected) : start ? start.loading : localStatus?.message || (state ? 'Ready to use' : 'Opening your music library…'));
    const n = running.filter(t => t.id !== selected?.id).length;
    text('activityExtra', n ? '+ ' + n + ' active' : '');
    $('activityLight').dataset.tone = selected ? tone(selected) : start ? 'busy' : localStatus?.tone || 'good';
    const bar = $('activityProgress');
    bar.hidden = !(selected && activeStatuses.has(selected.status) && selected.total > 0);
    if (!bar.hidden) bar.value = Math.min(100, 100 * selected.current / selected.total);
    paintActivityList();
  }
  function paintActivityList() {
    if ($('activityDetails').hidden) return;
    const k = JSON.stringify(tasks);
    if (cache.get('taskList') === k) return; cache.set('taskList', k);
    $('taskList').replaceChildren(...(tasks.length ? tasks.slice(0, 20).map(t => {
      const r = el('div', 'task-row', el('strong', '', t.name), el('p', '', reportText(t)));
      if (activeStatuses.has(t.status)) r.append(...taskBars(t));
      if (t.cancellable && activeStatuses.has(t.status)) {
        r.append(actionRow(prepare(button('Pause', () => stop(t, 'pause')), 'pause-' + t.id, 'Pausing…'), prepare(button('Cancel', () => stop(t, 'cancel'), 'danger'), 'cancel-' + t.id, 'Cancelling…')));
      } else if (t.status === 'paused' && /automation|downloading music/i.test(t.name)) {
        r.append(opButton('Resume', 'Resuming…', 'resume', 'activity', api.resume, 'primary'));
      }
      return r;
    }) : [el('p', '', 'No activity yet.')]));
  }
  async function stop(t, mode) {
    const key = mode + '-' + t.id;
    const operation = (_id) => api.stopTask(t.id, mode);
    await invoke(key, null, mode === 'pause' ? 'Pausing…' : 'Cancelling…', operation, { success: ok => ok ? 'Stop requested · ' + t.name : 'This task has already ended.' });
  }
  function progressBar(current, total) {
    const p = el('progress');
    if (total > 0) { p.max = total; p.value = Math.min(current, total); }
    p.setAttribute('aria-label', 'Operation progress'); return p;
  }
  function taskBars(task) {
    if (!task) return [progressBar(0, 0)];
    const bars = [];
    if (task.batch && task.batch.total > 1) {
      const { label, done, total } = task.batch;
      bars.push(el('span', 'batch-caption', label + ' · ' + number(done) + ' of ' + number(total) + ' processed'),
        progressBar(done, total));
    }
    bars.push(progressBar(task.current, task.total));
    return bars;
  }
  function transferSlot(id) {
    const slot = el('div', 'transfer-progress'); slot.dataset.transfer = id; slot.hidden = true; return slot;
  }
  function paintTransfers() {
    for (const slot of document.querySelectorAll('[data-transfer]')) {
      const task = tasks.find(t => t.trackId === slot.dataset.transfer && activeStatuses.has(t.status));
      const summary = task ? reportText(task) : '';
      const detailKey = JSON.stringify([summary, task?.current, task?.total]);
      if (slot.dataset.summary === detailKey) continue;
      slot.dataset.summary = detailKey; slot.hidden = !task;
      slot.replaceChildren(...(task ? [el('span', '', summary), progressBar(task.current, task.total)] : []));
    }
  }
  function paintFeedback() {
    for (const parent of document.querySelectorAll('[data-group]')) {
      const name = parent.dataset.group;
      const out = parent.firstElementChild;
      const running = [...pending.values()].findLast(p => p.group === name);
      const done = feedback.get(name);
      const t = running && activityItem(running.id);
      const message = running ? (t ? reportText(t) : running.loading) : done?.message;
      const style = running ? (t ? tone(t) : 'busy') : done?.tone;
      const active = running && (!t || activeStatuses.has(t.status));
      const k = JSON.stringify([message, style, t?.current, t?.total, t?.batch, !!active]);
      if (out.dataset.last === k) continue;
      out.dataset.last = k; out.hidden = !message; out.dataset.tone = style || 'good';
      out.replaceChildren(message || '');
      if (active) out.append(...taskBars(t));
    }
    paintTransfers();
  }
  function paintButtons() {
    for (const b of document.querySelectorAll('[data-op]')) {
      const busy = pending.has(b.dataset.op);
      b.disabled = busy || b.dataset.disabled === 'true';
      b.setAttribute('aria-busy', busy ? 'true' : 'false');
    }
  }
  function prepare(b, key, loading, original, image, disabled = false) {
    b.classList.add('operation'); b.dataset.op = key; b.dataset.disabled = String(disabled);
    const children = original === undefined ? [...b.childNodes] : [image ? icon(image) : null, original];
    b.replaceChildren(el('span', 'operation-label', el('span', 'operation-original', ...children), el('span', 'operation-busy', el('span', 'spinner'), loading)));
    b.disabled = disabled || pending.has(key); b.setAttribute('aria-busy', String(pending.has(key)));
    return b;
  }
  function opButton(label, loading, key, group, fn, className = '', options = {}) {
    const b = button('', () => invoke(key, group, loading, fn, options), className, '', label);
    const prepared = prepare(b, key, loading, label, options.icon, options.disabled);
    return options.help ? el('span', 'action-help', prepared, info(options.help)) : prepared;
  }
  async function invoke(key, group, loading, fn, { args = [], success = 'Done.', after } = {}) {
    if (pending.has(key)) return;
    const id = globalThis.crypto?.randomUUID?.() || 'activity-' + Date.now() + '-' + (++fallbackId);
    const operation = { id, group, loading }; pending.set(key, operation); pinned = id; localStatus = null;
    if (group) feedback.delete(group);
    paintButtons(); paintFeedback(); paintActivity();
    try {
      const result = await fn(id, ...args);
      const t = activityItem(id);
      const status = result?.status || t?.status;
      const special = ['failed', 'paused', 'cancelled', 'completed-with-failures'].includes(status);
      const msg = special ? (t ? reportText(t) : reportText({ ...result, name: loading })) : typeof success === 'function' ? success(result) : success;
      if (group) feedback.set(group, { message: msg, tone: special ? (status === 'failed' ? 'error' : 'warn') : 'good' });
      if (pinned === id) localStatus = { message: msg, tone: special ? 'warn' : 'good' };
      if (after && !['failed', 'cancelled', 'paused'].includes(status)) after(result);
      return result;
    } catch (error) {
      const message = String(error.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
      if (group) feedback.set(group, { message, tone: 'error' });
      if (pinned === id) { pinned = null; localStatus = { message, tone: 'error' }; }
    } finally {
      pending.delete(key);
      if (pinned === id) pinned = null;
      paintButtons(); paintFeedback(); paintActivity(); scheduleDraw();
    }
  }
  function group(name, box) {
    const msg = el('div', 'feedback'); msg.hidden = true; msg.setAttribute('role', 'status');
    const n = el('div', 'action-group', msg, box); n.dataset.group = name;
    return n;
  }
  const panel = (title, ...body) => el('div', 'panel', title ? el('h3', '', title) : null, ...body);
  function mount(id, key, render) {
    if (cache.get(id) === key) return;
    cache.set(id, key); $(id).replaceChildren(...[].concat(render()));
  }
  function scheduleDraw() {
    if (!state || viewScheduled) return;
    viewScheduled = true; requestAnimationFrame(() => { viewScheduled = false; draw(); });
  }
  function settingsSnapshot(s) { return JSON.stringify(s); }
  function inPage(id) {
    if (page !== id && ['automation', 'settings', 'diagnostics'].includes(id)) cache.delete(id === 'diagnostics' ? 'diagnosticContent' : id + 'Content');
    page = id; for (const section of $('body').querySelectorAll(':scope > section')) section.hidden = section.id !== id;
    for (const b of document.querySelectorAll('.nav[data-page]')) {
      if (b.dataset.page === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    text('heading', names[id]); $('body').scrollTop = 0;
    if (state) { draw(); if (id === 'setup') maybeCheckStep(); }
  }
  function recordTracks(snapshot) {
    state = snapshot; tracks = state.tracks || []; byId = new Map(tracks.map(t => [t.id, t]));
    if (!tasks.length) tasks = state.tasks || [];
    if (first) {
      first = false; inPage(pendingRoute || (state.wizard?.finished || state.total ? 'home' : 'setup'));
      document.documentElement.dataset.ajoshReady = 'true';
    } else scheduleDraw();
    paintActivity();
  }
  function empty(title, description, action, label) {
    return el('div', 'empty', el('h3', '', title), el('p', '', description), action ? button(label, action) : null);
  }
  function art(identifier) {
    const n = el('img', 'artwork'); n.alt = ''; n.decoding = 'async'; n.draggable = false;
    const k = Array.from(String(identifier)).reduce((sum, c) => ((sum * 17 + c.charCodeAt(0)) >>> 0), 0);
    const fallback = 'assets/cover-' + (k % 6) + '.webp';
    n.loading = 'lazy'; n.referrerPolicy = 'no-referrer'; n.onerror = () => { n.onerror = null; n.src = fallback; };
    n.src = byId.get(identifier)?.thumbnail || fallback; return n;
  }
  function stat(image, value, label) {
    return el('div', 'stat', el('span', '', icon(image)), el('div', '', el('strong', '', String(value)), el('small', '', label)));
  }
  const known = () => tracks.filter(t => t.kind === 'music');
  const offline = () => tracks.filter(t => t.download);
  function card(t) {
    const open = () => t.download ? play(t.id) : openTrack(t.id);
    const cover = button(' ', open, 'card-art', '', t.download ? 'Play ' + t.title : 'Details for ' + t.title);
    cover.className = 'card-art';
    cover.replaceChildren(art(t.id)); if (t.download) cover.append(el('span', 'card-play', icon('play')));
    return el('article', 'track-card', cover, el('div', 'card-meta', titleButton(t), button('', () => openTrack(t.id), 'icon-button', 'more', 'Track details'), el('small', '', t.artist)));
  }
  function titleButton(t) {
    const b = el('button', 'title-button', t.title); b.title = t.title; b.onclick = () => openTrack(t.id); return b;
  }
  function trackName(t) { return el('div', 'track-name', art(t.id), el('div', 'text-info', titleButton(t), el('small', '', t.artist))); }
  function favButton(t) {
    const b = opButton('', '', 'favorite-' + t.id, 'track-' + t.id, api.favorite, 'icon-button', { args: [t.id], icon: 'heart', success: v => v ? 'Added to favorites.' : 'Removed from favorites.' });
    b.setAttribute('aria-pressed', String(t.favorite)); b.setAttribute('aria-label', t.favorite ? 'Remove from favorites' : 'Add to favorites'); b.title = b.getAttribute('aria-label'); return b;
  }
  function statusText(t) { return t.download ? 'Saved offline' : t.source ? 'Approved source' : t.reviewState || t.kind === 'unknown' ? 'Needs review' : t.kind === 'other' ? 'Other video' : 'No saved audio'; }
  function trackRow(t) {
    return el('div', 'track-row', trackName(t), el('span', '', number(t.plays)), el('span', 'track-kind ' + (t.download ? 'saved' : ''), statusText(t)),
      actionRow(t.download ? button('Play', () => play(t.id), 'compact', 'play') : null, favButton(t), button('', () => openTrack(t.id), 'icon-button', 'more', 'Track details')));
  }
  function trackTable(items) {
    return el('div', 'track-table', el('div', 'track-row head', el('span', '', 'Song'), el('span', '', 'Plays'), el('span', '', 'Audio'), el('span', '', 'Actions')), ...items.map(t => group('track-' + t.id, trackRow(t))));
  }
  function pagination(id, index, total, step, callback) {
    mount(id, [index, total, step].join(':'), () => {
      if (total <= step) return [];
      return numberedPages(index, total, callback, { step, label: id === 'libraryPager' ? 'Music library' : 'Favorites' });
    });
  }
  function drawHome() {
    const k = known(), d = offline();
    mount('homeStats', [state.total, k.length, d.length].join(':'), () => [stat('activity', number(state.total), 'Watch events'), stat('music', number(k.length), 'Identified songs'), stat('download', number(d.length), 'Saved offline')]);
    mount('homeTracks', JSON.stringify(k.slice(0, 5)), () => k.length ? k.slice(0, 5).map(card) : empty('Your most-played songs will appear here', 'Import your listening history to start building a collection.', () => inPage('setup'), 'Open guided setup'));
    const b = $('heroAction'); const dest = state.wizard?.finished ? 'library' : 'setup';
    if (b.dataset.page !== dest || b.dataset.variation !== String(state.total > 0)) {
      b.dataset.page = dest; b.dataset.variation = String(state.total > 0);
      const label = dest === 'library' ? 'Open my music library' : state.total ? 'Continue guided setup' : 'Start guided setup';
      b.replaceChildren(icon('arrow'), el('span', '', label)); b.setAttribute('aria-label', label);
    }
  }
  function drawLibrary() {
    mount('libraryExport', String(offline().length), () => group('library-export', el('div', 'library-export',
      opButton('export your library', 'Exporting audio…', 'export-library', 'library-export', api.exportLibrary, '', {
        icon: 'download', disabled: !offline().length,
        success: r => number(r.copied) + ' tracks exported to ' + r.folder + ' with ' + number(r.withArtwork) + ' embedded covers. Copy this folder to your phone’s Music folder using File Explorer.'
      }),
      el('p', '', 'Export original audio with song thumbnails as cover art. Copy the exported folder to your phone by USB. Internet is needed to fetch thumbnails.'))));
    const options = ['All tracks', 'Offline', 'Identified music', 'Needs review'];
    mount('filters', filter, () => options.map(f => {
      const b = button(f, () => { filter = f; libraryPage = 0; drawLibrary(); }); b.setAttribute('aria-pressed', String(f === filter)); return b;
    }));
    const query = search.trim().toLowerCase();
    const hits = tracks.filter(t => (!query || (t.title + ' ' + t.artist).toLowerCase().includes(query)) &&
      (filter === 'All tracks' || (filter === 'Offline' && t.download) || (filter === 'Identified music' && t.kind === 'music' && !t.reviewState) || (filter === 'Needs review' && (t.reviewState || t.kind === 'unknown'))));
    libraryPage = Math.min(libraryPage, Math.max(0, Math.ceil(hits.length / libraryPageSize) - 1));
    const visible = hits.slice(libraryPage * libraryPageSize, (libraryPage + 1) * libraryPageSize);
    text('libraryRange', hits.length ? number(libraryPage * libraryPageSize + 1) + '–' + number(libraryPage * libraryPageSize + visible.length) + ' of ' + number(hits.length) + ' tracks' : '0 tracks');
    $('libraryPageSize').value = String(libraryPageSize);
    text('libraryCount', number(hits.length) + ' tracks · ' + number(offline().length) + ' available offline');
    $('listView').setAttribute('aria-pressed', String(libraryView === 'list')); $('gridView').setAttribute('aria-pressed', String(libraryView === 'grid'));
    mount('libraryRows', JSON.stringify([libraryView, visible]), () => {
      if (!visible.length) return empty(query ? 'No matching tracks' : 'No tracks in this view', query ? 'Try a different song or artist.' : 'Import your history or choose another filter.', query ? null : () => inPage('setup'), 'Guided setup');
      return libraryView === 'grid' ? el('div', 'cover-grid', ...visible.map(card)) : trackTable(visible);
    });
    pagination('libraryPager', libraryPage, hits.length, libraryPageSize, i => { libraryPage = i; drawLibrary(); $('body').scrollTop = 0; });
  }
  function drawFavorites() {
    const list = known().filter(t => t.favorite), shown = list.slice(favoritesPage * 40, (favoritesPage + 1) * 40);
    if (!shown.length && favoritesPage > 0) { favoritesPage--; drawFavorites(); return; }
    mount('favoriteRows', JSON.stringify(shown), () => shown.length ? trackTable(shown) : empty('No favorites yet', 'Use the heart beside a song to keep it here.', () => inPage('library'), 'Browse library'));
    pagination('favoritesPager', favoritesPage, list.length, 40, i => { favoritesPage = i; drawFavorites(); });
  }
  function drawPlaylists() {
    const saved = offline();
    const automatic = [
      { id: 'most', name: 'Most played', tracks: saved.map(t => t.id) },
      { id: 'liked', name: 'Favorites', tracks: saved.filter(t => t.favorite).map(t => t.id) },
      { id: 'recent', name: 'Recently listened', tracks: [...saved].sort((a, b) => String(b.last).localeCompare(a.last)).map(t => t.id) }
    ];
    const custom = Object.values(state.playlists || {}).map(p => ({ ...p, custom: true }));
    mount('playlistRows', JSON.stringify([automatic, custom]), () => [...automatic, ...custom].map(p => {
      const list = p.tracks.filter(id => byId.get(id)?.download);
      const start = button('Play', () => { customQueue = true; queue = list; play(list[0], true); inPage('player'); }, '', 'play'); start.disabled = !list.length;
      const remove = p.custom ? button('Delete', async () => {
        if (await confirmAction('Delete this playlist?', 'The songs will remain in your library.')) invoke('delete-' + p.id, 'playlist-' + p.id, 'Deleting…', api.playlist, { args: ['remove', p.id], success: 'Playlist deleted.' });
      }, 'danger') : null;
      const details = p.custom && list.length ? el('details', 'details', el('summary', '', 'Playlist tracks'), ...list.map(id => el('div', 'queue-row', titleButton(byId.get(id)), opButton('Remove', 'Removing…', 'list-remove-' + p.id + id, 'playlist-' + p.id, api.playlist, 'text', { args: ['remove-track', p.id, id] })))) : null;
      const box = el('article', 'playlist-card', art(p.id), el('h3', '', p.name), el('p', '', number(list.length) + ' offline tracks'), actionRow(start, remove), details);
      return p.custom ? group('playlist-' + p.id, box) : box;
    }));
  }
  function drawInsights() {
    mount('insightRows', JSON.stringify([state.analytics, state.recommendations, state.settings.aiProvider, state.settings.jamendoId, offline().map(t => t.id)]), () => [recommendationsPanel(), ...Object.entries(state.analytics || {}).map(([name, items]) => panel(name[0].toUpperCase() + name.slice(1),
      ...items.flatMap(([title, count]) => [el('div', 'chart-row', el('span', '', title), el('span', '', number(count))), progressBar(count, items[0][1])]),
      items.length ? null : el('p', '', 'No listening data available.')))]);
  }
  function control(label, name, value, options = {}) {
    const n = options.choices ? el('select') : el('input'); n.name = name;
    n.setAttribute('aria-label', label);
    if (options.choices) {
      for (const [v, title] of options.choices) { const option = el('option', '', title); option.value = v; n.append(option); }
      n.value = value;
    } else {
      n.type = options.type || 'text'; n.value = value ?? '';
      for (const k of ['min', 'max', 'step', 'placeholder', 'maxLength']) if (options[k] != null) n[k] = options[k];
    }
    return el('label', '', label, n);
  }
  const checkHelp = {
    excludeUncertain: 'Keep tracks that still need review out of your download selection.',
    aiAuto: 'Use your selected AI provider to classify eligible tracks on the schedule.',
    auto: 'Save matching recordings with approved direct sources during scheduled runs.',
    youtubePermission: 'Allow automatic retrieval only for recordings you have permission to save.',
    youtubeAuto: 'Queue eligible songs from new listening events after browser sync.',
    consent: 'Send track titles, artist or channel names, and play counts to this AI provider when analyzing music.',
    approved: 'Confirm you have permission to save the recordings covered by the selected scope.',
    enhance: 'Create a separate enhanced copy of each saved recording.',
    discover: 'Look for a uniquely matching recording with explicit download permission on Jamendo.',
    confirmed: 'Confirm that the direct audio link allows you to download this recording.',
  };
  let helpId = 0;
  function info(message) {
    const id = 'control-help-' + (++helpId);
    const hint = el('span', 'help-content', message); hint.id = id; hint.setAttribute('role', 'tooltip');
    const trigger = el('button', 'help-trigger', 'i'); trigger.type = 'button';
    trigger.setAttribute('aria-label', 'More information'); trigger.setAttribute('aria-describedby', id);
    return el('span', 'control-help', trigger, hint);
  }
  function check(label, name, checked) {
    const input = el('input'); input.type = 'checkbox'; input.name = name; input.checked = !!checked;
    input.disabled = name === 'aiAuto' && state?.settings.aiProvider === 'chatgpt-json';
    const help = input.disabled ? 'Copy and import batches in the ChatGPT browser panel.' : checkHelp[name];
    return el('div', 'check-line', el('label', 'check', input, label), help ? info(help) : null);
  }

  function formValues(form) {
    const values = {};
    for (const field of form.querySelectorAll('input,select')) {
      if (field.type === 'radio' && !field.checked) continue;
      values[field.name] = field.type === 'checkbox' ? field.checked : field.value;
    }
    return values;
  }
  function formAction(form, key, groupName, buttonText, loading, fn, args, success) {
    const b = button(buttonText, null, 'primary'); b.type = 'submit';
    prepare(b, key, loading);
    form.onsubmit = e => { e.preventDefault(); invoke(key, groupName, loading, fn, { args: args(formValues(form)), success }); };
    return actionRow(b);
  }
  function confirmAction(title, message) {
    const d = $('confirmDialog');
    text('confirmTitle', title); text('confirmText', message);
    if (d.open) return Promise.resolve(false);
    d.returnValue = 'cancel'; d.showModal();
    return new Promise(resolve => d.addEventListener('close', () => resolve(d.returnValue === 'yes'), { once: true }));
  }
  function liveField(name, tag = 'p') { const n = el(tag); n.dataset.live = name; return n; }
  function paintLive(name, value) {
    for (const n of document.querySelectorAll('[data-live="' + name + '"]')) if (n.textContent !== value) n.textContent = value;
  }
  function systemDetails() {
    return el('dl', 'data-list', el('dt', '', 'Processor'), liveField('cpu', 'dd'), el('dt', '', 'Memory'), liveField('memory', 'dd'),
      el('dt', '', 'Graphics'), liveField('graphics', 'dd'), el('dt', '', 'Storage available'), liveField('storage', 'dd'),
      el('dt', '', 'Recommended mode'), liveField('recommendation', 'dd'));
  }
  function installButton(name, loading, key, groupName, fn, verifyWithoutInstall) {
    const b = button(name, async () => {
      if (pending.has(key)) return;
      const ready = verifyWithoutInstall();
      const approved = ready || await confirmAction(name, 'AJOSH will reuse working tools and models. It may install or download the missing components through WinGet or Ollama.');
      if (!approved) return;
      invoke(key, groupName, loading, fn, { args: [!ready], success: r => r?.model ? 'Local inference verified with ' + r.model + '.' : 'Audio tools verified.' });
    }, 'primary');
    return prepare(b, key, loading);
  }
  function criteriaForm(groupName) {
    const s = state.settings;
    const form = el('form', 'panel', el('h3', '', 'Choose which tracks to save'),
      el('div', 'form-grid', control('Minimum recorded plays', 'minPlays', s.minPlays, { type: 'number', min: 1, max: 1000 }),
        control('Audio quality', 'quality', s.quality, { choices: [['best', 'Best available original'], ['compact', 'Smaller original (up to 128 kbps)']] }),
        control('Preferred languages', 'languages', (s.languages || []).join(', '), { placeholder: 'Any language', maxLength: 400 }),
        control('Preferred genres', 'genres', (s.genres || []).join(', '), { placeholder: 'Any genre', maxLength: 400 }),
        control('Storage limit in GB', 'maxStorage', s.maxStorage, { type: 'number', min: 0, max: 10000, step: 'any' }),
        control('Performance mode', 'performanceMode', s.performanceMode, { choices: [['eco', 'Eco'], ['balanced', 'Balanced'], ['turbo', 'Turbo']] })),
      el('p', '', 'Separate languages or genres with commas. A storage limit of 0 uses available disk space.'),
      check('Exclude tracks with uncertain classifications', 'excludeUncertain', s.excludeUncertain),
      check('Automatically classify eligible tracks during scheduled processing', 'aiAuto', s.aiAuto),
      check('Automatically download approved audio during scheduled processing', 'auto', s.auto),
      liveField('criteria-preview'));
    form.append(formAction(form, 'save-' + groupName, groupName, 'Save selection', 'Saving selection…', api.settings, v => [v, 'criteria'], 'Selection saved.'));
    const preview = form.querySelector('[data-live="criteria-preview"]');
    const show = r => number(r.music) + ' identified songs match · ' + number(r.saved) + ' already saved · ' + number(r.uncertain) + ' uncertain matches · ' + number(r.review) + ' tracks to review';
    preview.textContent = show(state.selection || {});
    form.oninput = () => {
      clearTimeout(previewTimer); const request = ++previewRequest;
      previewTimer = setTimeout(async () => {
        try { const v = await api.selectionPreview(formValues(form)); if (request === previewRequest && form.isConnected) preview.textContent = show(v); }
        catch (error) { if (form.isConnected) preview.textContent = error.message; }
      }, 140);
    };
    return group(groupName, form);
  }
  function performanceForm(groupName) {
    const s = state.settings;
    const modeBox = el('div', 'modes');
    for (const [key, name, description] of [['eco', 'Eco', 'Least resource use'], ['balanced', 'Balanced', 'Steady background work'], ['turbo', 'Turbo', 'More work in flight when the runtime supports it']]) {
      const r = el('input'); r.type = 'radio'; r.name = 'performanceMode'; r.value = key; r.checked = s.performanceMode === key;
      modeBox.append(el('label', 'mode', el('strong', '', r, name), el('small', '', description)));
    }
    const form = el('form', 'panel', el('h3', '', 'Choose a processing mode'), liveField('perf-recommend'), modeBox, liveField('allocation'),
      el('details', 'details', el('summary', '', 'Advanced limits'), el('p', '', 'Use 0 for automatic limits. AJOSH lowers these limits if available memory drops.'),
        el('div', 'form-grid', control('Maximum tracks per request', 'batchLimit', s.batchLimit, { type: 'number', min: 0, max: 12 }), control('Maximum parallel requests', 'parallelLimit', s.parallelLimit, { type: 'number', min: 0, max: 2 })), liveField('policy')));
    form.append(formAction(form, 'save-performance', groupName, 'Apply performance mode', 'Applying mode…', api.settings, v => [v, 'performance'], 'Performance mode saved.'));
    return group(groupName, form);
  }
  function syncPanel(groupName) {
    const s = state.settings;
    const form = el('form', 'panel', el('h3', '', 'Pair Chrome or Edge'), liveField('sync-state'),
      el('ol', 'sync-steps', el('li', '', 'In Chrome open chrome://extensions. In Edge open edge://extensions.'),
        el('li', '', 'Turn on Developer mode and choose Load unpacked. Select the extension folder opened by AJOSH.'),
        el('li', '', 'Open AJOSH Listening Sync from the browser toolbar. Paste the pairing code and select Pair browser.'),
        el('li', '', 'Play an eligible YouTube or YouTube Music video for at least 30 seconds. Return here to check the connection.')),
      actionRow(opButton('Open extension folder', 'Opening folder…', 'extension-folder', groupName, api.extensionFolder, '', { success: 'Extension folder opened.' }),
        opButton('Copy pairing code', 'Copying code…', 'copy-token', groupName, api.copyToken, '', { success: 'Pairing code copied.' }),
        opButton('Check connection', 'Checking connection…', 'sync-check', groupName, api.syncCheck, '', { success: v => v.received ? 'Playback event received.' : v.paired ? 'Browser paired. Play a video to verify event delivery.' : 'Waiting for browser pairing.' })),
      el('details', 'details', el('summary', '', 'Optional future audio downloads'),
        check('I have permission to acquire the recordings I enable for automatic audio downloads', 'youtubePermission', s.youtubePermission),
        check('Automatically acquire permitted audio from future listening', 'youtubeAuto', s.youtubeAuto)));
    form.lastElementChild.append(formAction(form, 'save-future', groupName, 'Save future listening preferences', 'Saving preferences…', api.settings, v => [v], 'Future listening preferences saved.'));
    return group(groupName, form);
  }
  function drawWizard() {
    const w = state.wizard || { current: 0, completed: [], evidence: {} };
    const index = w.current;
    text('wizardProgressLabel', w.completed.length + ' of ' + keys.length + ' steps complete');
    $('wizardProgress').value = w.completed.length;
    mount('wizardSteps', JSON.stringify([index, w.completed]), () => wizardNames.map((title, i) => {
      const done = w.completed.includes(keys[i]);
      const label = i === 3 && w.path === 'direct' ? title + ' (skipped)' : title;
      const row = el('li', '', el('span', 'step-num' + (done ? ' done' : ''), done ? icon('check') : String(i + 1)), label);
      if (i === index) row.setAttribute('aria-current', 'step');
      if (done) row.setAttribute('aria-label', title + ', complete');
      return row;
    }));
    mount('wizardBody', index + '-' + (index === 3 ? JSON.stringify([guideProvider || state.settings.aiProvider, w.evidence.ai, w.evidence.taste]) : ''), () => wizardPage(index));
    $('previousStep').disabled = index === 0 || pending.has('wizard-move');
    const skip = $('skipStep'); skip.hidden = true;
    const next = $('nextStep'); next.hidden = index === 2;
    next.disabled = (index !== 6 && !w.completed.includes(keys[index]) && index !== 4) || pending.has('wizard-move');
    const label = index === 6 ? 'Open my music library' : index === 4 ? 'Confirm playlist and continue' : index === 3 ? 'Review playlist' : 'Continue';
    if (next.dataset.label !== label) { next.dataset.label = label; next.replaceChildren(label, icon('arrow')); }
  }
  function stepHeading(index, title, description) {
    return el('div', 'wizard-step-title', el('div', 'eyebrow', 'STEP ' + (index + 1) + ' OF ' + keys.length), el('h3', '', title), el('p', '', description));
  }
  function chatgptPanel() {
    const account = state.chatgpt || {};
    const accounts = (account.accounts || []).map((item, index) => [item.id, (item.email || 'ChatGPT') + ' · Account ' + (index + 1)]);
    const form = el('form', 'panel', el('h3', '', 'ChatGPT'),
      el('p', '', 'Use an eligible ChatGPT plan to classify tracks and discover music.'),
      el('p', '', account.connected
        ? (account.email ? account.email + ' · ' : '') + (state.settings.aiProvider === 'chatgpt' ? 'Using ChatGPT plan' : 'Connected. Verify a model to use your plan.')
        : 'Connect your account in your browser.'),
      accounts.length ? el('div', 'form-grid', control('Account', 'account', account.active, { choices: [...accounts, ['', 'Add a different account']] })) : null,
      check('Allow AJOSH to send track titles, artist or channel names, and play counts to ChatGPT', 'consent', false));
    form.append(formAction(form, 'chatgpt-connect', 'chatgpt', 'Continue with ChatGPT', 'Waiting for browser sign-in…', api.chatgptConnect,
      v => [v.consent, v.account || ''], 'ChatGPT connected. Verify a model to start.'));
    const content = [form];
    if (account.connected) {
      const choices = (account.models || []).map(model => [model.id, model.name]);
      const modelForm = el('form', 'panel', el('h3', '', 'ChatGPT model'),
        choices.length ? el('div', 'form-grid', control('Model', 'model', choices.some(x => x[0] === state.settings.chatgptModel) ? state.settings.chatgptModel : choices[0][0], { choices })) : null);
      if (choices.length) modelForm.append(formAction(modelForm, 'chatgpt-verify', 'chatgpt', 'Verify and use ChatGPT', 'Testing song classification…', api.chatgptVerify,
        v => [v.model], 'ChatGPT returned a valid test result.'));
      content.push(modelForm, actionRow(
        opButton('Refresh models', 'Loading models…', 'chatgpt-models', 'chatgpt', api.chatgptModels, '', { success: 'ChatGPT models loaded.' }),
        opButton('Manage usage', 'Opening ChatGPT…', 'chatgpt-manage', 'chatgpt', api.chatgptManage, '', { success: 'Opened ChatGPT settings.' }),
        opButton('Disconnect', 'Disconnecting…', 'chatgpt-disconnect', 'chatgpt', api.chatgptDisconnect, '', { success: r => r.revoked ? 'ChatGPT disconnected.' : 'Disconnected here. To remove remaining access, open ChatGPT settings.' })));
    }
    return group('chatgpt', el('div', 'stack', ...content));
  }
  function responseBox(label) {
    const input = el('textarea'); input.rows = 4; input.maxLength = 500000;
    return [el('label', 'response-box', label, input), input];
  }
  function chatgptJsonPanel() {
    const [field, input] = responseBox('Paste the ChatGPT JSON reply');
    return group('chatgpt-json', panel('ChatGPT in your browser',
      el('p', '', 'Copy a prompt, paste it into ChatGPT, then paste the JSON reply here. Start with a sample to use this method in Guided setup.'),
      liveField('chatgpt-json-status'),
      actionRow(opButton('Copy sample prompt', 'Opening ChatGPT…', 'chatgpt-copy-test', 'chatgpt-json', api.chatgptCopy, '', {
        args: [true],
        success: 'Sample prompt copied. Paste it into ChatGPT.'
      }),
        opButton('Copy track batch', 'Opening ChatGPT…', 'chatgpt-copy-batch', 'chatgpt-json', api.chatgptCopy, '', {
          args: [false],
          success: 'Batch prompt copied. Paste it into ChatGPT.'
        })),
      field, actionRow(button('Import JSON', () => invoke('chatgpt-import', 'chatgpt-json', 'Importing classifications…', api.chatgptImport, {
        args: [input.value], success: r => r.test ? 'Sample verified. ChatGPT browser mode is ready.' : r.applied + ' classifications saved · ' + r.unresolved + ' unresolved.',
        after: () => { input.value = ''; },
      }), 'primary'), opButton('Clear pending batch', 'Clearing batch…', 'chatgpt-discard', 'chatgpt-json', api.chatgptDiscard, '', { success: 'Pending batch cleared.' }))));
  }
  function recommendationsPanel() {
    const [field, input] = responseBox('Paste recommendations from ChatGPT');
    const saved = new Set(offline().map(t => t.id));
    return group('recommendations', panel('Discover new songs',
      el('p', '', 'Get recommendations based on your most-played music. Save a song when Jamendo has a unique match with download permission.'),
      actionRow(state.settings.aiProvider === 'chatgpt' ? opButton('Suggest songs', 'Getting recommendations…', 'recommend', 'recommendations', api.recommend, 'primary', { success: n => n + ' new songs suggested.' }) : null,
        opButton('Copy recommendation prompt', 'Opening ChatGPT…', 'recommend-copy', 'recommendations', api.recommendCopy, '', { success: 'Prompt copied. Paste it into ChatGPT.' })),
      el('details', 'details', el('summary', '', 'Import recommendations'), field, actionRow(button('Import suggestions', () => invoke(
        'recommend-import', 'recommendations', 'Importing suggestions…', api.recommendImport, { args: [input.value], success: n => n + ' new songs suggested.', after: () => { input.value = ''; } })))),
      ...(state.recommendations || []).map(item => group('recommend-' + item.id, el('div', 'queue-item',
        el('div', 'queue-row', el('strong', '', item.title + ' · ' + item.artist),
          saved.has(item.id) ? button('Play', () => play(item.id), '', 'play') :
            opButton('Save licensed audio', 'Finding licensed audio…', 'recommend-' + item.id, 'recommend-' + item.id, api.recommendSave, '', {
              args: [item.id], disabled: !state.settings.jamendoId, success: 'Song saved to your offline library.'
            })), el('p', '', item.reason)))),
      (state.recommendations || []).length && !state.settings.jamendoId ? el('p', '', 'Add a Jamendo client ID in Settings to look for licensed audio.') : null));
  }
  function wizardPage(index) {
    switch (index) {
      case 0: return [stepHeading(index, 'Prepare your PC', 'Check your computer, install the audio tools, and choose where to save music.'),
      group('welcome', panel('Your computer', systemDetails(), liveField('existing-tools'), actionRow(opButton('Check my computer', 'Checking computer...', 'system-check', 'welcome', api.systemCheck, 'primary', { success: 'System check complete.' })))),
      audioPanel('audio'), group('audio-folder', panel('Music storage', liveField('folder'), actionRow(opButton('Choose music folder', 'Choosing folder...', 'choose-folder', 'audio-folder', api.folder, '', { success: 'Music folder saved.' }))))];
      case 1: return [stepHeading(index, 'Import listening history', 'Import once. Your history and play counts are saved for your next visit.'),
      group('history', panel('YouTube and YouTube Music', liveField('import-count'),
        state.total ? el('p', '', 'Existing history is ready. Continue to use it, or import more events below.') : null,
        actionRow(opButton('Import history', 'Importing history...', 'history-import', 'history', api.import, 'primary', { success: v => number(v.added) + ' new plays imported. Existing history kept.' }),
          opButton('Open Google Takeout', 'Opening Takeout...', 'takeout', 'history', api.takeout, '', { success: 'Google Takeout opened.' })),
        el('details', 'details', el('summary', '', 'How to export history'), el('p', '', 'In Google Takeout select YouTube and YouTube Music, include history in JSON format, extract the export, and choose watch-history.json.')))),
      panel('Imported plays', liveField('local-counts'), el('details', 'details', el('summary', '', 'See songs and their contributing uploads'), guideCountList()))];
      case 2: {
        const content = criteriaForm('criteria'), form = content.querySelector('form');
        for (const name of ['aiAuto', 'auto']) form.querySelector('[name=' + name + ']')?.closest('label')?.remove();
        for (const [path, label] of [['direct', 'Review download list'], ['ai', 'Explore my taste with AI']]) {
          const b = button(label, () => invoke('criteria-' + path, 'criteria', 'Saving music criteria...', api.settings, { args: [formValues(form), 'criteria'], success: 'Music criteria saved.', after: () => wizardMove(path) }), path === 'direct' ? 'primary' : '');
          form.append(actionRow(b));
        }
        return [stepHeading(index, 'Choose your music', 'Set the minimum recorded plays, then review the playlist directly or explore your taste with AI.'), content];
      }
      case 3: {
        const provider = guideProvider || (['chatgpt', 'ollama'].includes(state.settings.aiProvider) ? state.settings.aiProvider : 'chatgpt');
        const picker = control('AI provider', 'guideProvider', provider, { choices: [['chatgpt', 'Connect ChatGPT'], ['ollama', 'Run locally with Ollama']] });
        picker.querySelector('select').onchange = e => { guideProvider = e.target.value; cache.delete('wizardBody'); drawWizard(); updateWizardResults(); };
        const account = el('div'); account.id = 'chatgptAccount'; cache.delete('chatgptAccount');
        const local = group('local-ai', panel('Local AI', liveField('runtime'), liveField('model-choice'),
          actionRow(installButton('Set up or verify local AI', 'Setting up local AI...', 'ai-setup', 'local-ai', api.aiSetup, () => state.runtime?.available && state.runtime.models.includes(recommendedModel())),
            opButton('Check local AI', 'Checking local AI...', 'runtime-check', 'local-ai', api.aiStatus, '', { success: r => r.available ? 'Ollama responded. Verify inference to continue.' : 'Ollama is offline.' }))));
        const selected = state.settings.aiProvider === provider && state.wizard.evidence.ai;
        return [stepHeading(index, 'Explore your music taste', 'Choose a provider and verify it. Analysis uses eligible titles, artists/channels and play counts. Recommendations use up to 40 of your most-played identified songs. The AI will be asked for ' + (state.recommendationTarget || 20) + ' suggestions based on your eligible library size.'), picker,
        provider === 'chatgpt' ? account : local,
        provider === 'ollama' ? el('details', 'details panel', el('summary', '', 'Advanced performance settings'), performanceForm('performance')) : null,
        group('taste', panel('Analyze and suggest', el('p', '', state.wizard.evidence.taste ? 'Analysis saved. Continue to review the playlist and suggestions.' : 'Identify unclear songs, then generate suggestions. This does not download audio.'),
          actionRow(opButton('Analyze my taste and suggest songs', 'Analyzing music taste...', 'analyze-taste', 'taste', api.analyzeTaste, 'primary', { disabled: !selected, success: n => number(n) + ' suggestions ready. Continue to review your playlist.' }))))];
      }
      case 4: return [stepHeading(index, 'Review your download playlist', 'Include or exclude songs before downloading. Changes are saved across pages and restarts.'), playlistPanel(), suggestionChoices()];
      case 5: return [stepHeading(index, 'Download your playlist', 'Confirm the source scope, then watch each song move from Waiting to Completed. Failures remain available to retry.'), bulkPanel('guided-bulk'), downloadQueuePanel()];
      case 6: return [stepHeading(index, 'Your music is ready', 'Open your library. Browser sync and scheduled processing are available later in Automation.'), panel('What is ready', el('div', 'finish-summary'))];
      default: return [];
    }
  }
  function recommendedModel() {
    const r = state.runtime || {}, s = state.settings;
    if (s.modelChoice && s.modelChoice !== 'auto') return s.modelChoice;
    return r.recommended || r.suggested || s.aiModel || 'Hardware check pending';
  }
  function audioPanel(groupName) {
    return group(groupName, panel('Video and audio tools', liveField('audio-tools'), el('p', '', 'yt-dlp retrieves permitted audio. FFmpeg and FFprobe validate recordings and support optional enhancement.'),
      actionRow(installButton('Install missing audio tools', 'Installing audio tools…', 'audio-setup', groupName, api.audioSetup, () => state.ffmpeg && state.youtubeTools?.available),
        opButton('Check audio tools', 'Checking audio tools…', 'audio-check', groupName, api.audioCheck, '', { success: r => r.ffmpeg && r.youtubeTools.available ? 'Audio tools verified.' : 'One or more audio tools are missing.' }))));
  }
  function guideCountList() { const list = el('div', 'guide-items'); list.dataset.guideList = 'counts'; return list; }
  function localPreviewPanel() {
    const form = el('form', 'panel', el('h3', '', 'Play-count preview'),
      control('Minimum plays', 'minPlays', state.settings.minPlays, { type: 'number', min: 1, max: 1000 }),
      liveField('local-counts'),
      el('details', 'details', el('summary', '', 'See songs and their contributing uploads'), el('div', 'guide-items')));
    form.querySelector('.guide-items').dataset.guideList = 'counts';
    form.append(formAction(form, 'guide-minimum', 'local-preview', 'Apply minimum', 'Updating play-count preview…', api.settings, v => [v, 'criteria'], 'Play-count preview updated.'));
    return group('local-preview', form);
  }
  function selectedProvider() {
    return { chatgpt: 'ChatGPT', ollama: 'Ollama', 'chatgpt-json': 'ChatGPT in your browser', rules: 'Local rules' }[state.settings.aiProvider] || 'Ollama';
  }
  const pendingReview = () => tracks.filter(t => t.plays >= state.settings.minPlays && t.reviewState === 'pending');
  function aiReviewMessage(result) {
    return number(result.songs) + ' songs identified · ' + number(result.other) + ' other videos · ' + number(result.unclear) + ' still unclear · ' + number(result.failed) + ' failed' +
      (result.remaining ? ' · ' + number(result.remaining) + ' waiting' : '');
  }
  function trackReviewPanel() {
    const list = el('div', 'guide-items'); list.dataset.guideList = 'review';
    const b = button('Review with AI', async () => {
      const pending = pendingReview();
      if (!pending.length) return;
      const provider = selectedProvider();
      const fields = provider === 'Ollama' ? 'Ollama uses titles, artist or channel names, and track IDs locally.' :
        provider + ' will receive titles, artist or channel names, temporary IDs, play counts, and any known music category.';
      if (await confirmAction('Review ' + number(pending.length) + ' ' + (pending.length === 1 ? 'track' : 'tracks') + ' with ' + provider + '?', fields)) {
        invoke('review-tracks', 'track-review', 'Starting ' + provider + ' review…', api.reviewTracks, { args: [pending.map(t => t.id)], success: aiReviewMessage });
      }
    }, 'primary');
    prepare(b, 'review-tracks', 'Reviewing tracks…');
    const retry = opButton('Requeue failed reviews', 'Requeuing reviews…', 'review-requeue', 'track-review', api.retryAIFailures, '', {
      success: n => n + ' failed tracks are eligible for review again.'
    });
    return group('track-review', panel('Track review', liveField('review-counts'), liveField('review-data'), liveField('review-result'),
      actionRow(b, retry), list));
  }
  function guideList(node, items, review) {
    const method = { rules: 'Identified by rules', ai: 'Reviewed with AI', manual: 'Edited manually', mixed: 'Matched from multiple sources' };
    const reviewStatus = { pending: 'Ready for AI review', reviewed: 'Still needs manual review', failed: 'AI review failed', linked: 'Source or audio already linked' };
    const key = JSON.stringify(items.map(t => [t.id, t.title, t.artist, t.plays, t.review, t.reviewState, t.uploads]));
    if (node.dataset.rows === key) return;
    const sameList = node.dataset.rows != null;
    node.dataset.rows = key;
    let page = sameList ? Number(node.dataset.page || 0) : 0;
    function render() {
      const paginated = items.slice(page * 12, (page + 1) * 12);
      node.dataset.page = page;
      node.replaceChildren(...(paginated.length ? paginated.map(t => {
        const line = el('div', 'queue-row', el('strong', '', t.title), el('span', '', number(t.plays) + ' plays'),
          review ? button('Review details', () => openTrack(t.id)) : null);
        const detail = review ? el('p', '', [...t.review, reviewStatus[t.reviewState]].filter(Boolean).join(' · ')) :
          el('details', 'details', el('summary', '', t.artist + ' · ' + t.uploads.length + ' ' + (t.uploads.length === 1 ? 'upload' : 'uploads')),
            ...t.uploads.map(upload => el('div', 'guide-upload', el('span', '', upload.title),
              el('small', '', number(upload.plays) + ' plays' + (upload.channel ? ' · ' + upload.channel : '') + ' · ' + (method[upload.method] || 'Counted locally')))));
        return el('div', 'queue-item', line, detail);
      }) : [el('p', '', review ? 'No tracks need review at this minimum.' : 'No identified songs meet this minimum yet.')]));
      if (items.length > 12) node.append(numberedPages(page, items.length, p => { page = p; render(); }));
    }
    page = Math.min(page, Math.max(0, Math.ceil(items.length / 12) - 1));
    render();
  }
  function downloadBreakdown(summary, completed) {
    if (!summary) return '';
    const fields = completed ? {
      saved: 'saved this run', alreadySaved: 'already offline', ready: 'ready to save', noSource: 'without a permitted source',
      needsLookup: 'awaiting a source search', waiting: 'awaiting retry', needsAttention: 'need download review', review: 'need song identification', filtered: 'outside language or genre selection', failed: 'failed attempts'
    } :
      {
        ready: 'ready to attempt', alreadySaved: 'already offline', noSource: 'without a permitted source',
        needsLookup: 'awaiting a source search', waiting: 'awaiting retry', needsAttention: 'need download review', review: 'need song identification', filtered: 'outside language or genre selection'
      };
    return Object.entries(fields).filter(([key]) => summary[key] || key === (completed ? 'saved' : 'ready'))
      .map(([key, label]) => number(summary[key]) + ' ' + label).join(' · ');
  }
  function numberedPages(page, total, onChange, { step = 12, label = 'Playlist' } = {}) {
    const max = Math.max(1, Math.ceil(total / step)); page = Math.min(page, max - 1);
    const controlButton = (label, target) => { const b = button(label, () => onChange(target), '', '', /^\d+$/.test(label) ? 'Page ' + label : label + ' page'); b.disabled = target < 0 || target >= max || target === page; return b; };
    const pages = el('nav', 'pagination'); pages.setAttribute('aria-label', label + ' pages');
    pages.append(controlButton('First', 0), controlButton('Previous', page - 1));
    const start = Math.max(0, Math.min(page - 2, max - 5));
    for (let i = start; i < Math.min(max, start + 5); i++) {
      const b = controlButton(String(i + 1), i); b.setAttribute('aria-label', 'Page ' + (i + 1)); if (i === page) b.setAttribute('aria-current', 'page'); pages.append(b);
    }
    pages.append(controlButton('Next', page + 1), controlButton('Last', max - 1));
    const jump = control('Go to page', label.toLowerCase().replaceAll(' ', '-') + '-jump', page + 1, { type: 'number', min: 1, max });
    jump.querySelector('input').onchange = e => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= max) onChange(n - 1); };
    pages.append(jump); return pages;
  }
  function playlistItems() {
    const s = state.settings;
    return tracks.filter(t => t.kind === 'music' && (t.method === 'recommendation' || t.plays >= s.minPlays))
      .filter(t => (!s.excludeUncertain || !t.review?.length || t.source || t.download) && [['languages', 'language'], ['genres', 'genre']].every(([key, field]) => !s[key]?.length || s[key].some(x => x.toLowerCase() === String(t[field] || '').toLowerCase())))
      .filter(t => (t.title + ' ' + t.artist).toLowerCase().includes(playlistSearch.toLowerCase()))
      .sort((a, b) => playlistSort === 'title' ? a.title.localeCompare(b.title) : playlistSort === 'artist' ? a.artist.localeCompare(b.artist) : b.plays - a.plays || a.title.localeCompare(b.title));
  }
  function playlistPanel() {
    const searchBox = control('Search playlist', 'playlistSearch', playlistSearch, { type: 'search' });
    searchBox.querySelector('input').oninput = e => { playlistSearch = e.target.value; playlistPage = 0; renderPlaylist(); };
    const sort = control('Sort playlist', 'playlistSort', playlistSort, { choices: [['plays', 'Most played'], ['title', 'Song title'], ['artist', 'Artist']] });
    sort.querySelector('select').onchange = e => { playlistSort = e.target.value; playlistPage = 0; renderPlaylist(); };
    const list = el('div'); list.id = 'playlistReviewRows';
    const counts = el('p'); counts.id = 'playlistReviewCount';
    const unclear = el('div', 'guide-items'); unclear.id = 'unclearPlaylistRows';
    const choose = (pageOnly, included) => {
      const all = playlistItems(), items = pageOnly ? all.slice(playlistPage * 12, playlistPage * 12 + 12) : all;
      invoke('choose-playlist', 'playlist', 'Saving selection…', api.chooseDownloads, { args: [items.map(t => t.id), included], success: 'Download selection saved.' });
    };
    return group('playlist', panel('Download playlist', el('div', 'form-grid', searchBox, sort), counts,
      actionRow(button('Select this page', () => choose(true, true)), button('Exclude this page', () => choose(true, false)), button('Select all matching songs', () => choose(false, true)), button('Exclude all matching songs', () => choose(false, false))),
      list, el('p', '', 'Unclear tracks are kept out of the download list when Exclude uncertain classifications is enabled.'),
      el('details', 'details', el('summary', '', 'Review unclear tracks manually'), unclear)));
  }
  function renderPlaylist() {
    const node = $('playlistReviewRows'); if (!node) return;
    const items = playlistItems(); playlistPage = Math.min(playlistPage, Math.max(0, Math.ceil(items.length / 12) - 1));
    const view = items.slice(playlistPage * 12, playlistPage * 12 + 12);
    text('playlistReviewCount', number(state.selection?.music || 0) + ' songs selected · ' + number(items.length) + ' matching this view');
    const key = JSON.stringify([items.map(t => [t.id, t.excluded, t.download, t.source, t.title, t.artist]), playlistPage]);
    if (node.dataset.rows === key) return; node.dataset.rows = key;
    node.replaceChildren(...view.map(t => {
      const include = check('Include ' + t.title, 'include-' + t.id, !t.excluded);
      include.querySelector('input').onchange = e => invoke('choose-' + t.id, 'playlist', 'Saving selection…', api.chooseDownloads, { args: [[t.id], e.target.checked], success: 'Download selection saved.' });
      const availability = t.download ? 'Already offline' : t.source ? 'Approved source ready' : t.videoIds.length ? 'YouTube recording available; permission required' : 'Add an authorized audio source in track details';
      return el('div', 'queue-item', el('div', 'queue-row', trackName(t), include), el('p', '', t.method === 'recommendation' ? 'Added recommendation' : number(t.plays) + ' recorded plays'), el('p', '', availability),
        t.method === 'recommendation' && !t.source && !t.download && state.settings.jamendoId ? opButton('Find audio source', 'Finding audio...', 'recommend-source-' + t.id, 'playlist', api.recommendSource, '', { args: [t.id], success: 'Downloadable source found. Audio has not been downloaded.' }) : null);
    }));
    if (!view.length) node.append(el('p', '', 'No matching identified songs. Adjust your criteria or review unclear tracks.'));
    if (items.length > 12) node.append(numberedPages(playlistPage, items.length, p => { playlistPage = p; renderPlaylist(); }));
    const unclear = $('unclearPlaylistRows'); if (unclear) guideList(unclear, tracks.filter(t => t.reviewState && t.plays >= state.settings.minPlays), true);
  }
  function suggestionChoices() { const list = el('div'); list.id = 'guideSuggestions'; return panel('AI suggestions', el('p', '', 'Suggestions are separate from your history. Add only the songs you want to review for download.'), list); }
  function renderSuggestions() {
    const node = $('guideSuggestions'); if (!node) return;
    const key = JSON.stringify([state.recommendations, tracks.filter(t => t.method === 'recommendation').map(t => t.id)]);
    if (node.dataset.rows === key) return; node.dataset.rows = key;
    node.replaceChildren(...(state.recommendations || []).map(t => el('div', 'queue-item', el('div', 'queue-row', el('strong', '', t.title + ' · ' + t.artist),
      byId.has(t.id) ? el('span', '', 'Added to playlist') : opButton('Add to playlist', 'Adding song…', 'add-recommend-' + t.id, 'playlist', api.addRecommendation, '', { args: [t.id], success: 'Recommendation added. Review its source before downloading.' })), el('p', '', t.reason))));
    if (!state.recommendations?.length) node.append(el('p', '', 'No AI suggestions requested. Your history playlist is ready to review.'));
  }
  function downloadQueuePanel(location = 'guide') {
    const list = el('div'); list.id = location === 'guide' ? 'guidedDownloadQueue' : 'downloadsLiveQueue'; list.dataset.downloadQueue = 'true';
    const tabs = actionRow(...[['waiting', 'Waiting'], ['completed', 'Completed'], ['attention', 'Needs attention']].map(([key, label]) => button(label, () => { queueTab = key; queuePage = 0; renderDownloadQueue(); })));
    return group('visible-queue', panel('Download queue', el('div', 'queue-overall'), tabs,
      actionRow(opButton('Pause downloads', 'Pausing…', 'pause-downloads', 'visible-queue', api.pause, '', { success: 'Downloads paused. Use Resume to continue.' }), opButton('Resume downloads', 'Resuming…', 'resume-downloads', 'visible-queue', api.resume, '', { success: 'Download run finished.' })), list));
  }
  function renderDownloadQueue() { for (const node of document.querySelectorAll('[data-download-queue]')) renderQueueNode(node); }
  function renderQueueNode(node) {
    const all = state.downloadQueue || [], done = all.filter(t => t.status === 'completed').length;
    const total = node.closest('.panel').querySelector('.queue-overall');
    total.textContent = done + ' of ' + all.length + ' completed · ' + all.filter(t => t.status === 'active').length + ' active · ' + all.filter(t => t.status === 'attention').length + ' need attention';
    const items = all.filter(t => queueTab === 'waiting' ? ['waiting', 'active'].includes(t.status) : t.status === queueTab).sort((a, b) => (a.status === 'active' ? -1 : 0) - (b.status === 'active' ? -1 : 0));
    queuePage = Math.min(queuePage, Math.max(0, Math.ceil(items.length / 12) - 1));
    const key = JSON.stringify([items, queuePage, queueTab]); if (node.dataset.rows === key) return; node.dataset.rows = key;
    node.replaceChildren(...items.slice(queuePage * 12, queuePage * 12 + 12).map(t => el('div', 'queue-item', el('div', 'queue-row', trackName(byId.get(t.id) || { ...t, videoIds: [] }), el('strong', '', t.status === 'active' ? 'Downloading now' : t.status === 'attention' ? 'Needs attention' : t.status === 'completed' ? 'Completed' : 'Waiting')),
      el('p', '', t.message), transferSlot(t.transferId), t.status === 'attention' ? (t.canRetry ? opButton('Retry', 'Retrying…', 'queue-retry-' + t.id, 'visible-queue', t.direct ? api.download : api.youtubeRetry, '', { args: [t.direct ? t.id : t.retryId], success: 'Download retry finished.' }) : button('Track details', () => openTrack(t.id))) : null)));
    if (!items.length) node.append(el('p', '', 'No songs in this queue view.'));
    if (items.length > 12) node.append(numberedPages(queuePage, items.length, p => { queuePage = p; renderDownloadQueue(); }));
  }
  function bulkPanel(groupName) {
    const s = state.settings;
    const form = el('form', 'panel', el('h3', '', 'Download preview'), liveField('bulk-plan'), liveField('last-download'),
      el('p', '', 'Use approved direct sources by default. Expand the scope only when you have permission to download all eligible YouTube recordings in your selection.'),
      el('div', 'form-grid', control('Acquisition scope', 'scope', state.wizard?.scope || 'approved', { choices: [['approved', 'Approved sources only'], ['permitted-history', 'Include permitted YouTube recordings']] })),
      check('I have the required download permissions for the selected scope', 'approved', false));
    const b = button('Download selected songs', null, 'primary'); b.type = 'submit'; prepare(b, 'history-start', 'Preparing downloads…');
    form.dataset.downloadPreview = 'true';
    form.querySelector('[name=scope]').addEventListener('change', () => updateDownloadPreview());
    form.append(actionRow(b, info('Saves eligible recordings in the permitted scope shown above.'), opButton('Resume', 'Resuming automation…', 'resume', groupName, api.resume, '', { success: r => r?.summary ? downloadBreakdown(r.summary, true) : number(r?.saved) + ' new tracks saved.' })));
    form.onsubmit = e => {
      e.preventDefault(); const v = formValues(form);
      if (!v.approved) { feedback.set(groupName, { message: 'Confirm permissions for the selected scope before starting.', tone: 'warn' }); local('Waiting for acquisition scope confirmation'); paintFeedback(); return; }
      invoke('history-start', groupName, 'Starting automation…', api.historyStart, { args: [v.scope, true], success: r => downloadBreakdown(r.summary, true) });
    };
    return group(groupName, form);
  }
  function maybeCheckStep() {
    if (page !== 'setup' || !state) return;
    const index = state.wizard?.current ?? 0;
    if (lastWizardStep === index) return; lastWizardStep = index;
    if (index === 0 && !state.system && !state.wizard.evidence?.welcome) invoke('system-check', 'welcome', 'Checking your computer…', api.systemCheck, { success: 'System check complete.' });
    if (index === 3 && state.settings.aiProvider === 'ollama' && !state.runtime) invoke('runtime-check', 'local-ai', 'Checking local AI…', api.aiStatus, { success: r => r.available ? 'Ollama is running. Verify inference to continue.' : 'Ollama is offline. Use guided setup to continue.' });
    if (index === 0 && !state.wizard.completed.includes('prepare')) invoke('audio-check', 'audio', 'Checking audio tools…', api.audioCheck, { success: r => r.ffmpeg && r.youtubeTools.available ? 'Audio tools verified.' : 'Install the missing audio tools to continue.' });
  }
  function wizardMove(action) {
    if (pending.has('wizard-move')) return;
    invoke('wizard-move', null, 'Saving setup progress…', async (id) => { if (action === 'next' && state.wizard.current === 4) await api.confirmPlaylist(id + '-playlist'); return api.wizardMove(action); }, {
      success: 'Setup progress saved.', after: () => {
        if (action === 'finish') inPage('library');
        else { $('body').scrollTop = 0; maybeCheckStep(); }
      }
    });
  }
  function updateDownloadPreview() {
    for (const form of document.querySelectorAll('[data-download-preview]')) {
      const scope = form.querySelector('[name=scope]').value;
      const preview = form.querySelector('[data-live="bulk-plan"]');
      const last = form.querySelector('[data-live="last-download"]');
      const previous = (state.wizard?.lastDownload || state.wizard?.evidence?.automation)?.summary;
      const previewText = downloadBreakdown(state.downloadPreview?.[scope], false);
      const action = form.querySelector('[data-op=history-start] .operation-original');
      if (action) action.textContent = 'Download ' + number(state.downloadPreview?.[scope]?.ready || 0) + ' songs';
      const lastText = previous ? 'Last run · ' + downloadBreakdown(previous, true) : '';
      if (preview.textContent !== previewText) preview.textContent = previewText;
      if (last.textContent !== lastText) last.textContent = lastText;
    }
  }
  function updateWizardResults() {
    const w = state.wizard || { evidence: {} };
    renderPlaylist(); renderSuggestions(); renderDownloadQueue();
    if (document.getElementById('chatgptAccount')) mount('chatgptAccount', JSON.stringify([state.chatgpt, state.settings.aiProvider, state.settings.chatgptModel]), chatgptPanel);
    const listening = state.listening || {};
    const min = state.settings.minPlays;
    const minimum = tracks.filter(t => t.plays >= min);
    for (const node of document.querySelectorAll('[data-guide-list]')) {
      const review = node.dataset.guideList === 'review';
      guideList(node, minimum.filter(t => review ? !!t.reviewState : t.kind === 'music' && !t.reviewState), review);
    }
    const canReview = state.reviewAvailable && state.settings.aiProvider !== 'chatgpt-json' && state.settings.aiProvider !== 'rules';
    const review = document.querySelector('[data-op="review-tracks"]');
    if (review) {
      const paused = state.aiStats?.status === 'paused' && state.aiStats.provider === selectedProvider();
      review.querySelector('.operation-original').textContent = paused ? 'Resume AI review' : 'Review with AI';
      review.closest('.actions').hidden = !canReview;
      review.dataset.disabled = String(!pendingReview().length);
    }
    paintLive('rules-state', state.settings.aiProvider === 'rules' ? 'Selected. Track counts and clear matches are processed on this computer.' : 'Use the local workflow and review unclear tracks yourself.');
    paintLive('local-counts', number(state.total) + ' plays imported · ' + number(listening.groupedUploads) + ' repeat uploads grouped · ' +
      number(listening.atMinimum) + ' songs or unclear entries meet ' + min + ' plays' + (listening.other ? ' · ' + number(listening.other) + ' other videos excluded' : ''));
    paintLive('review-counts', number(listening.rules) + ' identified by rules · ' + number(listening.reviewed) + ' previously identified · ' +
      number(listening.needsReview) + ' need review');
    paintLive('review-data', canReview ? selectedProvider() + ' · ' + number(pendingReview().length) + ' ready for AI review. Uses titles, artist or channel names, track IDs and the known music category.' :
      state.settings.aiProvider === 'chatgpt-json' ? 'Copy a batch below to review eligible tracks in ChatGPT.' : 'Open an entry to edit it, or continue with identified songs.');
    paintLive('review-result', state.aiStats?.finished ? (state.aiStats.provider || 'Last AI review') + ' · ' + aiReviewMessage({ ...state.aiStats, unclear: state.aiStats.unclear ?? state.aiStats.unresolved }) : '');
    const sample = document.querySelector('.test-list');
    const t = w.evidence?.test;
    if (sample) {
      const k = JSON.stringify(t?.rows || []);
      if (sample.dataset.rows !== k) { sample.dataset.rows = k; sample.replaceChildren(...(t?.rows || []).map(x => el('p', '', x.title + ' · ' + (x.kind === 'unknown' ? 'Unresolved' : x.kind === 'failed' ? 'Failed' : x.kind === 'music' ? 'Music' : 'Other video')))); }
      const retry = document.querySelector('[data-op="ai-test-retry"]'); retry.dataset.disabled = String(!t?.retryIds?.length);
    }
    const target = document.querySelector('.test-track');
    if (target) {
      const sample = known().filter(x => x.download || x.source).slice(0, 12);
      if (sample.length < 12) sample.push(...known().filter(x => !x.download && !x.source).slice(0, 12 - sample.length));
      const k = JSON.stringify(sample.map(t => [t.id, !!t.download, !!t.source]));
      if (target.dataset.tracks !== k) {
        target.dataset.tracks = k;
        if (!sample.length) { target.replaceChildren(el('p', '', 'An identified song is needed for a download test.')); return; }
        const choice = control('Track to test', 'sample', sample[0].id, { choices: sample.map(t => [t.id, t.title + ' — ' + t.artist]) });
        const b = button('Download or play sample', async () => {
          const t = byId.get(choice.querySelector('select').value);
          if (t.download) { play(t.id); return; }
          if (t.source) invoke('sample-download', 'audio-test', 'Validating sample audio…', api.download, { args: [t.id], success: 'Sample saved. Select it again to play.' });
          else if (await confirmAction('Download this recording?', 'Confirm you have permission to save this specific recording from YouTube.')) {
            invoke('sample-download', 'audio-test', 'Downloading sample…', api.youtubeSingle, { args: [t.id, true], success: r => r?.saved ? 'Sample saved. Select it again to play.' : 'See the download queue for the sample status.' });
          }
        }, 'primary', 'play'); prepare(b, 'sample-download', 'Downloading sample…');
        target.replaceChildren(el('div', 'form-grid', choice), actionRow(b, info('Plays an offline track or tries to save the selected permitted recording.')));
      }
    }
    const summary = document.querySelector('.finish-summary');
    if (summary) {
      const data = [['AI provider', w.path === 'direct' ? 'Local rules' : w.evidence?.ai?.model || 'Awaiting verification'], ['Music acquisition', state.ffmpeg && state.youtubeTools?.available ? 'Verified' : 'Check audio tools'],
      ['Watch events', number(state.total)], ['Identified songs', number(known().length)], ['Saved offline', number(offline().length)], ['Performance mode', state.settings.performanceMode],
      ['Schedule', state.settings.master ? 'Enabled' : 'Paused'], ['Browser sync', state.extensionLastSync ? 'Playback verified' : 'Optional setup deferred'], ['Music folder', state.settings.folder]];
      const k = JSON.stringify(data); if (summary.dataset.rows !== k) { summary.dataset.rows = k; summary.replaceChildren(infoList(data)); }
    }
  }
  function drawDownloads() {
    const saved = offline(), ready = known().filter(t => t.source && !t.download);
    mount('downloadContent', JSON.stringify([state.downloadQueue, downloadsPage, saved.map(t => t.id), ready.map(t => [t.id, t.job])]), () => {
      const combined = [...ready, ...saved], max = Math.max(0, Math.ceil(combined.length / 12) - 1);
      downloadsPage = Math.min(downloadsPage, max);
      const view = combined.slice(downloadsPage * 12, downloadsPage * 12 + 12);
      const sourceTools = group('download-tools', panel('Authorized sources', el('p', '', 'Add an authorized audio link in song details, or import a source manifest.'),
        actionRow(opButton('Import source manifest', 'Importing sources...', 'manifest', 'download-tools', api.manifest, '', { success: x => number(x.added) + ' authorized links imported.' }),
          opButton('Open music folder', 'Opening folder...', 'open-folder', 'download-tools', api.openFolder, '', { success: 'Music folder opened.' }))));
      return [downloadQueuePanel('downloads'), sourceTools,
      el('div', 'section-head', el('h2', '', 'Offline and approved audio')),
      ...view.map(t => group('download-' + t.id, el('div', 'queue-item', el('div', 'queue-row', trackName(t), t.download ? button('Play', () => play(t.id), '', 'play') :
        opButton(t.job?.status === 'failed' ? 'Retry' : 'Download', 'Downloading...', 'download-' + t.id, 'download-' + t.id, api.download, 'primary', { args: [t.id], success: 'Saved and ready for playback.' })),
        el('p', '', t.download ? 'Saved offline' : t.job?.message || 'Approved source ready'), transferSlot(t.id)))),
      !combined.length ? empty('Nothing saved yet', 'Review your playlist and start downloading in Guided setup.', () => inPage('setup'), 'Guided setup') : null,
      combined.length > 12 ? numberedPages(downloadsPage, combined.length, p => { downloadsPage = p; drawDownloads(); }) : null].filter(Boolean);
    });
    renderDownloadQueue();
  }
  function drawAutomation() {
    if (cache.get('automationContent') !== 'built') {
      mount('automationContent', 'built', () => {
        const schedule = el('form', 'panel', el('h3', '', 'Schedule'), liveField('schedule'),
          el('div', 'form-grid', control('Check for new music', 'interval', state.settings.interval, { choices: [[15, 'Every 15 minutes'], [60, 'Hourly'], [1440, 'Daily']] })),
          check('Automatically classify eligible tracks', 'aiAuto', state.settings.aiAuto));
        schedule.append(formAction(schedule, 'schedule-settings', 'schedule', 'Save schedule', 'Saving schedule…', api.settings, v => [v], 'Schedule saved.'));
        schedule.append(actionRow(opButton('Run now', 'Running automation…', 'run', 'schedule', api.run, 'primary', { success: r => number(r?.saved) + ' new tracks saved.' }),
          opButton('Pause schedule', 'Pausing schedule…', 'pause-schedule', 'schedule', api.pause, '', { success: 'Schedule paused.' }),
          opButton('Resume schedule', 'Resuming automation…', 'resume', 'schedule', api.resume, '', { success: r => number(r?.saved) + ' new tracks saved.' })));
        return [group('schedule', schedule), bulkPanel('bulk'), criteriaForm('automation-criteria'), syncPanel('future-sync')];
      });
    }
  }
  function drawSettings() {
    if (cache.get('settingsContent') === 'built') return;
    mount('settingsContent', 'built', () => {
      const s = state.settings;
      const audio = el('form', 'panel', el('h3', '', 'Audio enhancement'), el('p', '', 'Create optional FLAC copies. The original recordings stay in your music folder.'),
        el('div', 'form-grid', control('Enhancement preset', 'preset', s.preset, { choices: [['balanced', 'Balanced'], ['bass', 'Bass'], ['vocals', 'Vocals'], ['clarity', 'Clarity'], ['stereo', 'Stereo'], ['denoise', 'Denoise'], ['flat', 'Flat']] })),
        check('Automatically enhance saved recordings', 'enhance', s.enhance));
      audio.append(formAction(audio, 'enhancement-settings', 'enhancement-settings', 'Save audio settings', 'Saving audio settings…', api.settings, v => [v], 'Audio settings saved.'));
      const source = el('form', 'panel', el('h3', '', 'Licensed music discovery'), el('p', '', 'Optional Jamendo discovery uses an exact title and artist match with explicit download permission.'),
        el('div', 'form-grid', control('Jamendo client ID', 'jamendoId', s.jamendoId, { maxLength: 100, type: 'password' })), check('Enable licensed source discovery', 'discover', s.discover));
      source.append(formAction(source, 'discovery-settings', 'discovery-settings', 'Save discovery settings', 'Saving source preferences…', api.settings, v => [v], 'Discovery settings saved.'));
      return [
        group('storage', panel('Music storage', liveField('folder'), actionRow(
          opButton('Choose music folder', 'Choosing folder…', 'choose-folder', 'storage', api.folder, '', { success: 'Music storage location saved.' }),
          opButton('Open music folder', 'Opening folder…', 'open-folder', 'storage', api.openFolder, '', { success: 'Music folder opened.' })))),
        group('windows', panel('Windows integration', liveField('startup'), actionRow(
          opButton('Toggle start with Windows', 'Updating startup…', 'startup', 'windows', api.startup, '', { success: v => v ? 'AJOSH will start with Windows.' : 'Windows startup disabled.' }),
          opButton('Export library backup', 'Exporting backup…', 'backup', 'windows', api.backup, '', { success: 'Library backup exported.' })))),
        group('enhancement-settings', audio), group('discovery-settings', source), audioPanel('settings-tools'),
        panel('Guided setup', el('p', '', 'Revisit verified steps or update your music selection.'), actionRow(button('Open guided setup', () => inPage('setup'), '', 'arrow')))
      ];
    });
  }
  function drawDiagnostics() {
    if (cache.get('diagnosticContent') !== 'built') {
      mount('diagnosticContent', 'built', () => {
        const s = state.settings;
        const model = el('form', 'panel', el('h3', '', 'Local AI and classification'), liveField('runtime'), liveField('model-choice'), liveField('allocation'),
          el('div', 'form-grid', control('Model preference', 'modelChoice', s.modelChoice, { choices: [['auto', 'Automatic'], ['qwen2.5:1.5b', 'Qwen 2.5 1.5B'], ['qwen2.5:3b', 'Qwen 2.5 3B'], ['qwen2.5:7b', 'Qwen 2.5 7B']] })));
        model.append(formAction(model, 'save-model', 'diagnostic-ai', 'Save model preference', 'Saving model preference…', api.settings, v => [v], 'Model preference saved.'));
        model.append(actionRow(installButton('Verify or set up local AI', 'Setting up local AI…', 'ai-setup', 'diagnostic-ai', api.aiSetup, () => state.runtime?.available && state.runtime.models.includes(recommendedModel())),
          opButton('Check runtime', 'Checking runtime…', 'runtime-check', 'diagnostic-ai', api.aiStatus, '', { success: r => r.available ? 'Ollama responded.' : 'Ollama is not responding.' })));
        const batch = el('form', 'panel', el('h3', '', 'Classification diagnostics'), liveField('ai-metrics'), el('div', 'ai-failures'),
          el('div', 'form-grid', control('Maximum tracks in this batch', 'limit', 10, { type: 'number', min: 1, max: 100 })));
        batch.append(formAction(batch, 'batch-diagnostics', 'ai-batch', 'Run batch', 'Analyzing songs…', api.aiBatch, v => [Number(v.limit)], 'Classification batch complete.'));
        batch.append(actionRow(opButton('Requeue failed classifications', 'Requeuing failures…', 'ai-requeue', 'ai-batch', api.retryAIFailures, '', { success: r => number(r) + ' tracks are eligible for another attempt.' })));
        return [group('diagnostic-system', panel('System · AJOSH ' + state.version, systemDetails(), liveField('existing-tools'), actionRow(opButton('Refresh system details', 'Checking computer…', 'system-check', 'diagnostic-system', api.systemCheck, '', { success: 'System check complete.' })))),
        group('diagnostic-ai', model), group('ai-batch', batch), panel('Activity log', el('div', 'logs'))];
      });
    }
    const l = document.querySelector('.logs'), logKey = JSON.stringify((state.logs || []).slice(0, 80));
    if (l.dataset.items !== logKey) { l.dataset.items = logKey; l.replaceChildren(...(state.logs || []).slice(0, 80).map(x => el('div', 'task-row', el('p', '', x.message), el('small', '', new Date(x.time).toLocaleString())))); }
    const f = document.querySelector('.ai-failures'), failureKey = JSON.stringify(state.aiFailures || []);
    if (f.dataset.items !== failureKey) {
      f.dataset.items = failureKey;
      f.replaceChildren(...(state.aiFailures || []).slice(0, 15).map(x => el('p', '', x.title + ' · ' + x.reason)));
    }
  }
  function openTrack(id) {
    const t = byId.get(id); if (!t) return;
    const d = $('trackDialog');
    d.dataset.track = id; d.dataset.video = t.videoIds[0] || ''; cache.delete('trackDialogBody'); drawTrackDialog(t);
    if (!d.open) d.showModal();
  }
  function drawTrackDialog(t) {
    if (!t) return;
    mount('trackDialogBody', JSON.stringify([t, Object.keys(state.playlists || {}), state.ffmpeg]), () => {
      const close = button('', () => $('trackDialog').close(), 'icon-button', 'x', 'Close track details');
      const head = el('div', 'section-head', el('h2', '', '' + t.title), close); head.firstElementChild.id = 'trackTitle';
      const description = el('p', '', t.artist + ' · ' + number(t.plays) + ' recorded plays · ' + statusText(t));
      const getAudio = t.download ? button('Play', () => play(t.id), 'primary', 'play') :
        t.source ? opButton('Download', 'Downloading audio…', 'download-' + t.id, 'track-' + t.id, api.download, 'primary', { args: [t.id], success: 'Saved offline.' }) :
          t.kind === 'music' ? button('Download with permission', async () => {
            if (await confirmAction('Save this recording?', 'Confirm you have permission to download this specific recording.')) invoke('video-' + t.id, 'track-' + t.id, 'Downloading audio…', api.youtubeSingle, { args: [t.id, true], success: r => r?.saved ? 'Saved offline.' : 'Open Downloads for the result.' });
          }, 'primary', 'download') : null;
      if (getAudio && !t.download && !t.source) prepare(getAudio, 'video-' + t.id, 'Downloading…');
      const primary = group('track-' + t.id, panel('Playback and actions', actionRow(getAudio, favButton(t),
        t.videoIds.length ? opButton('Original on YouTube', 'Opening YouTube…', 'youtube-' + t.id, 'track-' + t.id, api.youtube, '', { args: [t.id], success: 'Opened the source video.' }) : null,
        t.download ? opButton(t.enhanced ? 'Enhance again' : 'Enhance audio', 'Creating enhanced copy…', 'enhance-' + t.id, 'track-' + t.id, api.enhance, '', { args: [t.id], disabled: !state.ffmpeg, success: 'Enhanced copy saved.' }) : null), t.download && !state.ffmpeg ? el('p', '', 'Verify FFmpeg in Settings to enhance audio.') : null));
      const stack = el('div', 'stack', primary);
      if (!t.download) {
        const form = el('form', 'panel', el('h3', '', 'Authorized direct source'),
          el('div', 'form-grid', control('Direct audio URL', 'url', t.source?.url || '', { type: 'url', placeholder: 'https://' })),
          check('I have permission to download this audio', 'confirmed', false));
        form.append(formAction(form, 'source-' + t.id, 'source-' + t.id, 'Save source', 'Saving source…', api.source, v => [t.id, v.url, v.confirmed], 'Authorized source updated.'));
        stack.append(group('source-' + t.id, form));
      }
      if (!t.download && !t.source) {
        const classify = el('form', 'panel', el('h3', '', 'Track details'),
          t.review?.length ? el('p', '', t.review.join(' · ')) : null,
          el('div', 'form-grid', control('Song title', 'title', t.title, { maxLength: 200 }),
            control('Artist', 'artist', t.artist === 'Unknown artist' ? '' : t.artist, { maxLength: 200 }),
            control('Classification', 'kind', t.kind, { choices: [['unknown', 'Needs review'], ['music', 'Music'], ['other', 'Other video']] })));
        classify.append(formAction(classify, 'manual-' + t.id, 'classify-' + t.id, 'Save track details', 'Saving track details…', api.classify, v => [t.id, v.kind, v.title, v.artist], 'Track details saved.'));
        if (t.reviewState && state.reviewAvailable && !['chatgpt-json', 'rules'].includes(state.settings.aiProvider)) classify.append(actionRow(opButton('Classify with AI', 'Classifying song…', 'track-ai-' + t.id, 'classify-' + t.id, api.aiTrack, '', { args: [t.id], success: 'AI returned a classification.' })));
        stack.append(group('classify-' + t.id, classify));
      }
      const lists = Object.values(state.playlists || {});
      if (t.download) {
        const form = el('form', 'panel', el('h3', '', 'Playlist and queue'));
        if (lists.length) {
          form.append(el('div', 'form-grid', control('Playlist', 'list', lists[0].id, { choices: lists.map(p => [p.id, p.name]) })));
          form.append(formAction(form, 'playlist-add-' + t.id, 'playlist-add-' + t.id, 'Add to playlist', 'Saving to playlist…', api.playlist, v => ['add', v.list, t.id], 'Added to playlist.'));
        } else form.append(el('p', '', 'Create a playlist to save this song in a collection.'));
        form.append(actionRow(button('Add to queue', () => { customQueue = true; if (!queue.includes(t.id)) queue.push(t.id); local('Added ' + t.title + ' to the queue'); const groupName = 'playlist-add-' + t.id; feedback.set(groupName, { message: 'Song is in your playback queue.', tone: 'good' }); draw(); })));
        stack.append(group('playlist-add-' + t.id, form));
      }
      if (t.metadata) stack.append(panel('Recording details', infoList(Object.entries(t.metadata).filter(([, v]) => v))));
      return el('div', 'dialog-body', head, description, stack);
    });
  }
  const playingTrack = () => byId.get(currentId);
  function preferredStorage(key, value) {
    try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { }
  }
  function play(id, keep = false, newVariant = 'original', restore = 0, autoplay = true) {
    const t = byId.get(id);
    if (!t?.download) { local('Choose a downloaded track to play offline.', true); return; }
    if (!keep) { customQueue = false; queue = offline().map(x => x.id); }
    currentId = id; variant = t.enhanced && newVariant === 'enhanced' ? 'enhanced' : 'original';
    const src = 'ajosh-audio://' + id + '/' + variant;
    audio.src = src;
    if (restore > 0) audio.addEventListener('loadedmetadata', () => { if (audio.src === src && Number.isFinite(audio.duration)) audio.currentTime = Math.min(restore, audio.duration); }, { once: true });
    if (autoplay) {
      local('Opening ' + t.title + '…');
      audio.play().then(() => { if (audio.src === src) local('Playing ' + t.title); }).catch(error => { if (audio.src === src && error.name !== 'AbortError') local('Playback unavailable · ' + error.message, true); });
    } else audio.load();
    draw();
  }
  function togglePlayback() {
    if (!currentId) { const first = queue[0] || offline()[0]?.id; if (first) play(first, true); return; }
    if (audio.paused) audio.play().then(() => local('Playing ' + (playingTrack()?.title || 'audio'))).catch(error => local(error.message, true));
    else { audio.pause(); local('Playback paused'); }
  }
  function advance(direction, automatic = false) {
    if (!queue.length) return;
    const old = queue.indexOf(currentId); let index = old + direction;
    if (shuffle && queue.length > 1) { index = Math.floor(Math.random() * (queue.length - 1)); if (index >= old && old >= 0) index++; }
    else if (automatic && index >= queue.length) { local('Playback queue finished'); return; }
    else index = (index + queue.length) % queue.length;
    play(queue[index], true);
  }
  function reorder(index, delta) {
    const next = index + delta; if (next < 0 || next >= queue.length) return;
    customQueue = true;[queue[index], queue[next]] = [queue[next], queue[index]]; local('Playback queue updated'); draw();
  }
  function drawPlayer() {
    const t = playingTrack();
    if (!customQueue) queue = offline().map(t => t.id); else queue = queue.filter(id => byId.get(id)?.download);
    const recordKey = JSON.stringify([t?.id, t?.favorite, t?.enhanced?.path, variant]);
    mount('miniCover', recordKey, () => t ? art(t.id) : icon('music'));
    text('miniTitle', t?.title || 'Nothing playing'); $('miniTitle').setAttribute('aria-label', t?.title || 'Nothing playing'); text('miniArtist', t?.artist || 'Offline player');
    const favorite = $('miniFavorite');
    if (favorite.dataset.current !== String(t?.id) || favorite.dataset.favorite !== String(t?.favorite)) {
      favorite.dataset.current = String(t?.id); favorite.dataset.favorite = String(t?.favorite);
      prepare(favorite, 'favorite-' + t?.id, '', '', 'heart', !t);
      favorite.setAttribute('aria-pressed', String(!!t?.favorite));
      favorite.setAttribute('aria-label', t?.favorite ? 'Remove current song from favorites' : 'Favorite current song');
    }
    $('togglePlay').disabled = !queue.length && !t;
    $('previousSong').disabled = $('nextSong').disabled = !queue.length;
    if (page !== 'player') return;
    mount('nowCover', recordKey, () => t ? art(t.id) : icon('music'));
    text('nowTitle', t?.title || 'Nothing playing');
    text('nowArtist', t ? t.artist + ' · ' + (variant === 'original' ? 'Original recording' : 'Enhanced FLAC') : 'Choose a track from your offline library.');
    mount('nowActions', recordKey, () => t ? [
      button('Track details', () => openTrack(t.id)), t.enhanced ? button(variant === 'original' ? 'Use enhanced audio' : 'Use original audio', () => play(t.id, true, variant === 'original' ? 'enhanced' : 'original', audio.currentTime, !audio.paused)) : null
    ].filter(Boolean) : [button('Browse offline music', () => { filter = 'Offline'; inPage('library'); }, 'primary', 'library')]);
    text('queueCount', number(queue.length) + ' tracks' + (queue.length > 100 ? ' · First 100 shown' : ''));
    mount('playQueue', JSON.stringify([queue.slice(0, 100), currentId]), () => queue.length ? queue.slice(0, 100).map((id, index) => {
      const row = el('div', 'queue-row' + (id === currentId ? ' current' : ''), trackName(byId.get(id)), actionRow(
        button('', () => play(id, true), 'icon-button', 'play', 'Play ' + byId.get(id).title),
        button('', () => reorder(index, -1), 'icon-button', 'chevron', 'Move up'),
        button('', () => reorder(index, 1), 'icon-button', 'download', 'Move down'),
        button('', () => { customQueue = true; queue = queue.filter(x => x !== id); local('Removed song from the playback queue'); draw(); }, 'icon-button', 'x', 'Remove from queue')));
      return row;
    }) : empty('Your queue is empty', 'Saved tracks will appear when you select music to play.', () => inPage('downloads'), 'Open Downloads'));
  }
  function time(seconds) { const n = Math.floor(Number(seconds) || 0); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); }
  function syncTransport() {
    const b = $('togglePlay'), playing = !audio.paused;
    if (b.dataset.playing !== String(playing)) { b.dataset.playing = String(playing); b.replaceChildren(icon(playing ? 'pause' : 'play')); b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); b.title = playing ? 'Pause' : 'Play'; }
    const valid = Number.isFinite(audio.duration) && audio.duration > 0;
    $('seek').disabled = !valid; if (valid) $('seek').value = Math.round(1000 * audio.currentTime / audio.duration); else $('seek').value = 0;
    text('elapsed', time(audio.currentTime)); text('duration', time(valid ? audio.duration : 0));
    $('shuffle').setAttribute('aria-pressed', String(shuffle)); $('repeat').setAttribute('aria-pressed', String(repeat));
    const mute = $('mute');
    if (mute.dataset.muted !== String(audio.muted)) { mute.dataset.muted = String(audio.muted); mute.replaceChildren(icon(audio.muted ? 'mute' : 'volume')); mute.title = audio.muted ? 'Unmute' : 'Mute'; mute.setAttribute('aria-label', mute.title); }
  }
  function updateLive() {
    const sys = state.system, s = state.settings, r = state.runtime, w = state.wizard || { evidence: {} }, q = state.selection || {}, a = state.aiStats || {};
    paintLive('cpu', sys ? sys.cpu + ' · ' + sys.cores + ' logical cores' : 'Check pending');
    paintLive('memory', sys ? size(sys.ram) + ' total · ' + size(state.resources.free) + ' available' : state.resources ? size(state.resources.ram) + ' installed' : 'Check pending');
    paintLive('graphics', sys?.gpus.length ? sys.gpus.join(', ') : sys ? 'No GPU adapter reported' : 'Check pending');
    paintLive('storage', sys ? size(sys.storage) + ' free' : 'Check pending');
    paintLive('recommendation', sys ? sys.recommendation[0].toUpperCase() + sys.recommendation.slice(1) : 'Check pending');
    paintLive('existing-tools', sys ? 'Ollama ' + (sys.ollamaInstalled ? 'detected' : 'unavailable') + ' · yt-dlp ' + (state.youtubeTools?.available ? 'detected' : 'unavailable') + ' · FFmpeg ' + (state.ffmpeg ? 'detected' : 'unavailable') : '');
    paintLive('import-count', number(state.total) + ' watch events · ' + number(tracks.length) + ' grouped tracks' + (state.total ? '. Your imported history is ready.' : '. Import a Takeout file to continue.'));
    paintLive('runtime', r?.available ? 'Ollama is running · ' + (r.models.join(', ') || 'No installed models') : r ? 'Ollama is offline.' : 'Local AI has yet to be checked.');
    paintLive('model-choice', 'Model to use: ' + recommendedModel() + (w.evidence?.ai?.model ? ' · Verified: ' + w.evidence.ai.model : ''));
    paintLive('chatgpt-json-status', state.manualBatch ? state.manualBatch.count + ' tracks waiting for a JSON reply.' : number(state.aiEligible) + ' eligible tracks. Up to 40 per prompt.');
    paintLive('perf-recommend', s.aiProvider === 'rules' ? 'These settings apply when using Ollama. Local play counting runs on this computer.' : s.aiProvider === 'chatgpt-json' ? 'Copy and import batches in the ChatGPT browser panel.' : s.aiProvider === 'chatgpt' ? 'Cloud AI uses one batch at a time. The modes below apply to Ollama.' : sys ? 'Recommended for this computer: ' + sys.recommendation + '.' : 'Balanced is the default. Eco reduces memory usage.');
    paintLive('allocation', s.aiProvider === 'chatgpt' ? 'Classification runs on your ChatGPT plan.' : s.aiProvider === 'chatgpt-json' ? 'Classification runs in your ChatGPT browser tab.' : r?.processor || 'CPU/GPU allocation is available once Ollama loads the model.');
    const policy = ['chatgpt-json', 'rules'].includes(s.aiProvider) ? null : state.effectivePolicy;
    paintLive('policy', policy ? 'Effective limit: ' + policy.batch + ' tracks per request · ' + policy.parallel + ' in flight' + (policy.paused ? ' · ' + policy.reason : '') : s.aiProvider === 'rules' ? 'No AI batches in local mode.' : 'ChatGPT browser mode handles up to 40 tracks per prompt.');
    const test = w.evidence?.test;
    paintLive('test-summary', test ? number(test.usable) + ' usable · ' + number(test.failed) + ' failed · ' + number(test.unresolved) + ' unresolved' : 'Run the test to check the selected AI provider.');
    paintLive('audio-tools', 'yt-dlp ' + (state.youtubeTools?.available ? 'detected' : 'missing') + ' · FFmpeg and FFprobe ' + (state.ffmpeg ? 'detected' : 'missing'));
    paintLive('folder', s.folder);
    updateDownloadPreview();
    paintLive('sync-state', state.extensionLastSync ? 'Playback event received ' + new Date(state.extensionLastSync).toLocaleString() : state.extensionPairedAt ? 'Browser paired. Waiting for a playback event.' : 'Waiting for browser pairing.');
    paintLive('schedule', (s.master ? 'Schedule enabled' : 'Schedule paused') + (state.lastRun ? ' · Last run ' + new Date(state.lastRun).toLocaleString() : s.auto || s.aiAuto || s.youtubeHistoryAuto || s.youtubeAuto ? ' · Waiting for the next check' : ' · Background music processing can be enabled here'));
    paintLive('startup', s.startup ? 'Start with Windows is enabled.' : 'Start with Windows is disabled.');
    paintLive('ai-metrics', a.started ? number(a.completed) + ' valid responses · ' + number(a.unresolved) + ' unresolved · ' + number(a.failed) + ' failed · ' + number(a.remaining) + ' pending · ' + (a.tracksPerMinute || 0) + ' tracks/min' + (a.evalSeconds ? ' · ' + ((a.evalTokens || 0) / a.evalSeconds).toFixed(1) + ' tokens/s' : '') + (a.etaSeconds != null ? ' · ETA ' + Math.ceil(a.etaSeconds / 60) + ' min' : '') : 'No classification batch has been run.');
  }
  function draw() {
    if (!state) return;
    switch (page) {
      case 'home': drawHome(); break;
      case 'library': drawLibrary(); break;
      case 'favorites': drawFavorites(); break;
      case 'playlists': drawPlaylists(); break;
      case 'downloads': drawDownloads(); break;
      case 'insights': drawInsights(); break;
      case 'setup': drawWizard(); updateWizardResults(); maybeCheckStep(); break;
      case 'automation': drawAutomation(); break;
      case 'settings': drawSettings(); break;
      case 'diagnostics': drawDiagnostics(); break;
    }
    if ($('trackDialog').open) {
      const d = $('trackDialog'), t = byId.get(d.dataset.track) || tracks.find(x => x.videoIds.includes(d.dataset.video));
      if (t) { d.dataset.track = t.id; drawTrackDialog(t); } else d.close();
    }
    drawPlayer(); updateLive(); paintFeedback(); paintButtons(); syncTransport();
  }
  function setup() {
    for (const n of document.querySelectorAll('[data-icon]')) n.replaceChildren(icon(n.dataset.icon));
    for (const n of document.querySelectorAll('.nav[data-page]')) {
      if (!n.getAttribute('aria-label')) n.setAttribute('aria-label', n.textContent.trim() || names[n.dataset.page]);
      n.onclick = () => { if (!state) pendingRoute = n.dataset.page; else inPage(n.dataset.page); };
    }
    for (let i = 0; i < 5; i++)$('homeTracks').append(el('div', 'skeleton'));
    $('search').oninput = () => { search = $('search').value; filter = 'All tracks'; libraryPage = 0; inPage('library'); };
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('search').focus(); }
    });
    $('previousStep').onclick = () => wizardMove('previous');
    $('skipStep').onclick = () => wizardMove('skip');
    $('nextStep').onclick = () => wizardMove(state.wizard.current === keys.length - 1 ? 'finish' : 'next');
    $('gridView').onclick = () => { libraryView = 'grid'; drawLibrary(); };
    $('listView').onclick = () => { libraryView = 'list'; drawLibrary(); };
    $('libraryPageSize').onchange = () => { libraryPageSize = Number($('libraryPageSize').value); libraryPage = 0; drawLibrary(); $('body').scrollTop = 0; };
    $('togglePlay').onclick = togglePlayback;
    $('previousSong').onclick = () => advance(-1); $('nextSong').onclick = () => advance(1);
    $('shuffle').onclick = () => { shuffle = !shuffle; local(shuffle ? 'Shuffle enabled' : 'Shuffle disabled'); syncTransport(); };
    $('repeat').onclick = () => { repeat = !repeat; local(repeat ? 'Repeat current track enabled' : 'Repeat disabled'); syncTransport(); };
    $('seek').oninput = () => { if (Number.isFinite(audio.duration)) audio.currentTime = audio.duration * Number($('seek').value) / 1000; };
    $('resetQueue').onclick = () => { customQueue = false; local('Playback queue now uses your offline library'); draw(); };
    $('miniFavorite').onclick = () => { if (currentId) invoke('favorite-' + currentId, null, 'Saving favorite…', api.favorite, { args: [currentId], success: r => r ? 'Added to favorites.' : 'Removed from favorites.' }); };
    $('mute').onclick = () => { audio.muted = !audio.muted; local(audio.muted ? 'Audio muted' : 'Audio unmuted'); };
    const savedVolume = preferredStorage('ajosh-volume'); audio.volume = savedVolume == null ? .8 : Math.max(0, Math.min(1, Number(savedVolume) || 0));
    $('volume').value = audio.volume * 100;
    $('volume').oninput = () => { audio.volume = Number($('volume').value) / 100; preferredStorage('ajosh-volume', audio.volume); };
    for (const event of ['play', 'pause', 'timeupdate', 'durationchange', 'loadedmetadata', 'volumechange', 'emptied']) audio.addEventListener(event, syncTransport);
    audio.addEventListener('ended', () => { if (repeat && currentId) play(currentId, true, variant); else advance(1, true); });
    audio.addEventListener('error', () => { if (currentId) local('Could not open the saved audio file. Check your music folder.', true); });
    function activity(open) {
      $('activityDetails').hidden = !open; $('activityToggle').setAttribute('aria-expanded', String(open)); paintActivityList(); paintButtons();
    }
    $('activityToggle').onclick = () => activity($('activityDetails').hidden);
    $('closeActivity').onclick = () => activity(false);
    const form = $('playlistCreate');
    const playlistGroup = form.parentElement; playlistGroup.dataset.group = 'new-playlist';
    playlistGroup.firstElementChild.setAttribute('role', 'status');
    prepare(form.querySelector('button'), 'playlist-create', 'Creating playlist…');
    form.onsubmit = e => {
      e.preventDefault(); const v = formValues(form);
      invoke('playlist-create', 'new-playlist', 'Creating playlist…', api.playlist, { args: ['create', null, v.name], success: 'Playlist created.', after: () => form.reset() });
    };
  }
  function startupError(error) {
    document.documentElement.dataset.ajoshError = String(error.message || error);
    local('Library could not be opened · ' + (error.message || error), true);
    $('homeTracks').replaceChildren(empty('Could not open your library', 'Restart AJOSH or check your installation.'));
  }
  setup();
  if (!api?.snapshot) startupError(Error('The desktop connection is unavailable.'));
  else {
    api.onUpdate(recordTracks);
    api.onTasks(items => { tasks = items; paintActivity(); paintFeedback(); });
    api.snapshot().then(initial => { if (!state) recordTracks(initial); }).catch(startupError);
  }
})();

'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { validateStartup, assertStartup } = require('../startup-check');
const { fixture, installFixture, audioFixture } = require('./browser-fixture.cjs');
const root = path.resolve(__dirname, '..'), imageDir = process.argv[2];
async function run() {
  const audio = audioFixture();
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://localhost');
      if (u.pathname === '/test-tone.wav') {
        const start = Number(req.headers.range?.match(/^bytes=(\d+)/)?.[1] || 0);
        const headers = { 'Content-Type': 'audio/wav', 'Accept-Ranges': 'bytes', 'Content-Length': audio.length - start };
        if (req.headers.range) headers['Content-Range'] = 'bytes ' + start + '-' + (audio.length - 1) + '/' + audio.length;
        res.writeHead(req.headers.range ? 206 : 200, headers); res.end(audio.subarray(start)); return;
      }
      const file = path.resolve(root, '.' + (u.pathname === '/' ? '/index.html' : u.pathname));
      if (!file.startsWith(root + path.sep)) throw Error('Bad path');
      const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' }[path.extname(file)];
      const contents = await fs.readFile(file); res.writeHead(200, { 'Content-Type': type || 'application/octet-stream' }); res.end(contents);
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.AJOSH_CHROMIUM || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
    if (imageDir) await fs.mkdir(imageDir, { recursive: true });
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 1440, height: 940 } }); page.setDefaultTimeout(6500);
    page.on('pageerror', e => errors.push(e.message)); await page.addInitScript(installFixture, fixture);
    const url = 'http://127.0.0.1:' + server.address().port;
    const btn = name => page.getByRole('button', { name, exact: true });
    const capture = async (name) => { if (imageDir) { await page.waitForTimeout(220); await page.screenshot({ path: path.join(imageDir, name + '.png') }); } };
    const ready = () => page.waitForFunction(() => document.documentElement.dataset.ajoshReady === 'true');
    const step = name => page.locator('#wizardSteps [aria-current]').filter({ hasText: name }).waitFor({ state: 'attached' });
    await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));
    await page.goto(url); await ready(); await capture('01-AJOSH-Home');
    assertStartup(await page.evaluate(validateStartup), fixture.total);
    await capture('02-AJOSH-Guided-Setup');
    const width = await btn('Import history').evaluate(x => x.offsetWidth);
    await btn('Import history').click();
    await page.waitForFunction(() => document.querySelector('[data-op="history-import"]').getAttribute('aria-busy') === 'true');
    assert.equal(await btn('Import history').evaluate(x => x.offsetWidth), width);
    assert.equal(await page.locator('[data-group="history"] > :first-child').getAttribute('data-tone'), 'busy');
    assert.match(await page.locator('#activityText').textContent(), /Importing listening history/);
    await page.evaluate(() => window.testFixture.runBackground());
    assert.match(await page.locator('#activityText').textContent(), /Importing listening history/);
    assert.match(await page.locator('#activityExtra').textContent(), /1 active/);
    await page.evaluate(() => window.testFixture.release());
    await page.waitForFunction(() => document.querySelector('[data-group="history"] .feedback').dataset.tone === 'error');
    assert.equal(await btn('Import history').isEnabled(), true);
    await btn('Close setup').click();
    assert.match(await page.locator('#activityText').textContent(), /Takeout JSON array/);
    await btn('Guided setup').click();
    assert.match(await page.locator('[data-group="history"] .feedback').textContent(), /Takeout JSON array/);
    await page.evaluate(() => window.testFixture.nextImport('success'));
    await btn('Import history').click();
    await page.evaluate(() => window.testFixture.release());
    await page.waitForFunction(() => document.querySelector('[data-group="history"] .feedback').dataset.tone === 'good');
    assert.match(await page.locator('[data-live="local-counts"]').textContent(), /484 plays imported.*2 repeat uploads grouped/);
    await page.getByText('See songs and their contributing uploads', { exact: true }).click();
    await page.locator('[data-guide-list="counts"] summary').first().click();
    assert.match(await page.locator('.guide-upload').first().textContent(), /Midnight Signals.*18 plays/);
    await btn('Continue').click(); await step('Choose your music');
    await btn('Explore my taste with AI').click(); await step('Music taste with AI');
    await page.getByLabel('AI provider', { exact: true }).selectOption('ollama');
    await btn('Set up or verify local AI').waitFor();
    assert.equal(await btn('Continue with ChatGPT').count(), 0);
    await page.getByLabel('AI provider', { exact: true }).selectOption('chatgpt');
    await page.getByLabel('Allow AJOSH to send track titles, artist or channel names, and play counts to ChatGPT').check();
    await btn('Continue with ChatGPT').click();
    await btn('Verify and use ChatGPT').click();
    await btn('Analyze my taste and suggest songs').click();
    await btn('Review playlist').click(); await step('Review playlist');
    await page.locator('#guideSuggestions').getByRole('button', { name: 'Add to playlist', exact: true }).click();
    await page.getByText('Added to playlist', { exact: true }).waitFor();
    await capture('03-Playlist-Review');
    assert.equal(await page.locator('#playlistReviewRows .queue-item').count(), 12);
    await page.locator('#playlistReviewRows').getByRole('button', { name: 'Page 2', exact: true }).click();
    const include = page.locator('#playlistReviewRows input[type=checkbox]').first();
    const includeName = await include.getAttribute('name'); await include.uncheck();
    await page.locator('#playlistReviewRows').getByRole('button', { name: 'Page 1', exact: true }).click();
    await page.locator('#playlistReviewRows').getByRole('button', { name: 'Page 2', exact: true }).click();
    assert.equal(await page.locator('[name="' + includeName + '"]').isChecked(), false);
    await page.reload(); await ready(); await btn('Guided setup').click(); await step('Review playlist');
    await page.locator('#playlistReviewRows').getByRole('button', { name: 'Page 2', exact: true }).click();
    assert.equal(await page.locator('[name="' + includeName + '"]').isChecked(), false);
    await page.getByLabel('Search playlist', { exact: true }).fill('Fixture song 32');
    assert.equal(await page.locator('#playlistReviewRows .queue-item').count(), 1);
    await page.getByLabel('Search playlist', { exact: true }).fill('');
    await btn('Confirm playlist and continue').click(); await step('Download queue');
    await page.locator('#wizardBody').getByLabel('Acquisition scope').selectOption('permitted-history');
    await page.locator('#wizardBody').getByLabel('I have the required download permissions for the selected scope').check();
    await btn('Download selected songs').click();
    const feedback = page.locator('[data-group="guided-bulk"] .feedback');
    await feedback.getByText('Permitted downloads \u00b7 1 of 2 processed', { exact: true }).waitFor();
    assert.equal(await feedback.locator('progress').count(), 2);
    await page.getByText('Downloading now', { exact: true }).waitFor();
    await page.evaluate(() => window.testFixture.finishDownload());
    await feedback.getByText('2 saved this run \u00b7 4 already offline', { exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelectorAll('#guidedDownloadQueue .queue-item').length === 0);
    assert.equal(await page.locator('#guidedDownloadQueue .queue-item').count(), 0);
    await btn('Completed').click(); assert.equal(await page.locator('#guidedDownloadQueue .queue-item').count(), 6);
    await btn('Continue').click(); await step('Setup complete');
    await btn('Open my music library').click(); await page.locator('#library').waitFor({ state: 'visible' });
    await btn('Guided setup').click(); await step('Setup complete'); await btn('Previous').click();
    await btn('Previous').click(); await btn('Previous').click(); await btn('Previous').click(); await step('Choose your music');
    await btn('Review download list').click(); await step('Review playlist');
    await btn('Previous').click(); await step('Choose your music');
    await btn('Previous').click(); await step('Listening history');
    await btn('Previous').click(); await step('PC and audio tools');
    await page.reload(); await ready(); await btn('Guided setup').click(); await step('PC and audio tools');
    await btn('Music insights').click();
    await btn('Copy recommendation prompt').waitFor();
    await btn('Music library').click();
    await btn('List view').click(); await btn('Offline').click();
    assert.equal(await page.locator('#libraryRows .track-row:not(.head)').count(), 4);
    await btn('export your library').click();
    await page.locator('[data-group="library-export"] .feedback').getByText(/4 tracks exported.*Copy this folder to your phone/).waitFor();
    await capture('03-AJOSH-Offline-Library');
    await page.locator('#libraryRows').getByRole('button', { name: 'Play', exact: true }).first().click();
    await page.waitForFunction(() => document.querySelector('audio').currentTime > .13);
    await btn('Now playing').click(); await btn('Use enhanced audio').click();
    await page.waitForFunction(() => document.querySelector('#nowArtist').textContent.includes('Enhanced FLAC'));
    await page.waitForFunction(() => document.querySelector('audio').currentTime > .15);
    await btn('Pause').click();
    assert.equal(await page.locator('audio').evaluate(x => x.paused), true);
    await capture('04-AJOSH-Now-Playing');
    const fit = [];
    for (const [width, height] of [[1440, 940], [1280, 800], [1024, 768], [820, 640], [700, 540], [560, 640]]) {
      await page.setViewportSize({ width, height }); await btn('Home').click();
      const m = await page.evaluate(() => ({
        window: innerWidth, scroll: document.documentElement.scrollWidth, dock: document.querySelector('.dock').getBoundingClientRect().bottom,
        height: innerHeight, main: document.querySelector('main').scrollWidth, viewport: document.querySelector('main').clientWidth
      }));
      assert.equal(m.window, m.scroll); assert.equal(m.dock, m.height); assert.ok(m.main <= m.viewport + 1);
      fit.push(width + 'x' + height);
    }
    await page.setViewportSize({ width: 1024, height: 768 }); await btn('Guided setup').click(); await capture('05-AJOSH-Compact-Setup');
    const libraryFixture = structuredClone(fixture);
    libraryFixture.wizard.finished = true;
    libraryFixture.tracks = Array.from({ length: 125 }, (_, i) => ({
      ...structuredClone(fixture.tracks[i % 4]), id: 'library-' + i,
      title: i === 0 ? ('Chand Sifarish | Full Song | Fanaa | Aamir Khan, Kajol | Shaan, Kailash Kher | Jatin-Lalit | Prasoon | '.repeat(3)) : 'Library song ' + i,
      artist: i === 0 ? 'Shaan, Kailash Kher ' + ('Very long artist name '.repeat(10)) : 'Library artist', download: i % 2 === 0 ? { path: 'fixture.wav', bytes: 32000 } : null
    }));
    const libraryPage = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    libraryPage.on('pageerror', e => errors.push(e.message));
    await libraryPage.addInitScript(installFixture, libraryFixture);
    await libraryPage.goto(url);
    await libraryPage.getByRole('button', { name: 'Music library', exact: true }).click();
    const library = libraryPage.locator('#library'), pager = library.locator('#libraryPager');
    const rows = library.locator('.track-row:not(.head)');
    assert.equal(await rows.count(), 12);
    assert.equal(await library.locator('#libraryRange').textContent(), '1–12 of 125 tracks');
    assert.equal(await pager.getByRole('button', { name: 'Previous page', exact: true }).isDisabled(), true);
    await pager.getByRole('button', { name: 'Page 2', exact: true }).click();
    assert.equal(await library.locator('#libraryRange').textContent(), '13–24 of 125 tracks');
    await pager.getByRole('button', { name: 'Last page', exact: true }).click();
    assert.equal(await rows.count(), 5);
    assert.equal(await pager.getByRole('button', { name: 'Next page', exact: true }).isDisabled(), true);
    await pager.getByLabel('Go to page', { exact: true }).fill('4');
    await pager.getByLabel('Go to page', { exact: true }).press('Enter');
    assert.equal(await library.locator('#libraryRange').textContent(), '37–48 of 125 tracks');
    await library.getByRole('button', { name: 'Grid view', exact: true }).click();
    assert.equal(await library.locator('.track-card').count(), 12);
    assert.equal(await pager.locator('[aria-current="page"]').textContent(), '4');
    await library.getByLabel('Tracks per page', { exact: true }).selectOption('24');
    assert.equal(await library.locator('.track-card').count(), 24);
    assert.equal(await library.locator('#libraryRange').textContent(), '1–24 of 125 tracks');
    await pager.getByRole('button', { name: 'Page 2', exact: true }).click();
    await library.getByRole('button', { name: 'Offline', exact: true }).click();
    assert.equal(await library.locator('#libraryRange').textContent(), '1–24 of 63 tracks');
    await pager.getByRole('button', { name: 'Last page', exact: true }).click();
    await libraryPage.locator('#search').fill('Chand Sifarish');
    assert.equal(await library.locator('.track-card').count(), 1);
    assert.equal(await pager.locator('nav').count(), 0);
    await libraryPage.locator('#search').fill('no such song');
    assert.equal(await library.locator('#libraryRange').textContent(), '0 tracks');
    await libraryPage.locator('#search').fill('');
    await library.getByRole('button', { name: 'List view', exact: true }).click();
    for (const [width, height] of [[1440, 940], [1024, 768], [820, 640], [700, 540], [560, 640]]) {
      await libraryPage.setViewportSize({ width, height });
      const layout = await rows.first().evaluate(row => {
        const title = row.querySelector('.title-button'), name = row.querySelector('.track-name'), artist = row.querySelector('.text-info small');
        const cells = [...row.children].filter(n => getComputedStyle(n).display !== 'none').map(n => n.getBoundingClientRect());
        return {
          titleFits: title.getBoundingClientRect().right <= name.getBoundingClientRect().right + 1,
          artistFits: artist.getBoundingClientRect().right <= name.getBoundingClientRect().right + 1,
          truncated: title.scrollWidth > title.clientWidth,
          separated: cells.every((cell, i) => i === 0 || cell.left >= cells[i - 1].right),
          overflow: document.querySelector('main').scrollWidth > document.querySelector('main').clientWidth + 1
        };
      });
      assert.deepEqual(layout, { titleFits: true, artistFits: true, truncated: true, separated: true, overflow: false }, 'Library layout at ' + width);
    }
    if (imageDir) await libraryPage.screenshot({ path: path.join(imageDir, '06-AJOSH-Library-Pagination.png') });
    await libraryPage.close();
    assert.deepEqual(errors, []);
    console.log('Chromium verified the direct and AI setup paths, numbered pagination, persisted exclusions, explicit recommendations, queue transitions, startup, feedback and playback. Layouts: ' + fit.join(', ') + '.');
  } finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

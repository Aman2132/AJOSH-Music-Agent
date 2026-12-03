'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {validateStartup,assertStartup}=require('../startup-check');
const {fixture,installFixture,audioFixture}=require('./browser-fixture.cjs');
const root=path.resolve(__dirname,'..'),imageDir=process.argv[2];
async function run(){
 const audio=audioFixture();
 const server=http.createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,'http://localhost');
   if(u.pathname==='/test-tone.wav'){
    const start=Number(req.headers.range?.match(/^bytes=(\d+)/)?.[1]||0);
    const headers={'Content-Type':'audio/wav','Accept-Ranges':'bytes','Content-Length':audio.length-start};
    if(req.headers.range)headers['Content-Range']='bytes '+start+'-'+(audio.length-1)+'/'+audio.length;
    res.writeHead(req.headers.range?206:200,headers);res.end(audio.subarray(start));return;
   }
   const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(!file.startsWith(root+path.sep))throw Error('Bad path');
   const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'}[path.extname(file)];
   const contents=await fs.readFile(file);res.writeHead(200,{'Content-Type':type||'application/octet-stream'});res.end(contents);
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.AJOSH_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  if(imageDir)await fs.mkdir(imageDir,{recursive:true});
  const errors=[];
  const page=await browser.newPage({viewport:{width:1440,height:940}});page.setDefaultTimeout(6500);
  page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(installFixture,fixture);
  const url='http://127.0.0.1:'+server.address().port;
  const btn=name=>page.getByRole('button',{name,exact:true});
  const capture=async(name)=>{if(imageDir){await page.waitForTimeout(220);await page.screenshot({path:path.join(imageDir,name+'.png')});}};
  const ready=()=>page.waitForFunction(()=>document.documentElement.dataset.ajoshReady==='true');
  const step=name=>page.locator('#wizardSteps [aria-current]').filter({hasText:name}).waitFor({state:'attached'});
  await page.goto(url);await ready();await capture('01-AJOSH-Home');
  assertStartup(await page.evaluate(validateStartup),fixture.total);
  await capture('02-AJOSH-Guided-Setup');
  const width=await btn('Import history').evaluate(x=>x.offsetWidth);
  await btn('Import history').click();
  await page.waitForFunction(()=>document.querySelector('[data-op="history-import"]').getAttribute('aria-busy')==='true');
  assert.equal(await btn('Import history').evaluate(x=>x.offsetWidth),width);
  assert.equal(await page.locator('[data-group="history"] > :first-child').getAttribute('data-tone'),'busy');
  assert.match(await page.locator('#activityText').textContent(),/Importing listening history/);
  await page.evaluate(()=>window.testFixture.runBackground());
  assert.match(await page.locator('#activityText').textContent(),/Importing listening history/);
  assert.match(await page.locator('#activityExtra').textContent(),/1 active/);
  await page.evaluate(()=>window.testFixture.release());
  await page.waitForFunction(()=>document.querySelector('[data-group="history"] .feedback').dataset.tone==='error');
  assert.equal(await btn('Import history').isEnabled(),true);
  await btn('Close setup').click();
  assert.match(await page.locator('#activityText').textContent(),/Takeout JSON array/);
  await btn('Guided setup').click();
  assert.match(await page.locator('[data-group="history"] .feedback').textContent(),/Takeout JSON array/);
  await page.evaluate(()=>window.testFixture.nextImport('success'));
  await btn('Import history').click();
  await page.evaluate(()=>window.testFixture.release());
  await page.waitForFunction(()=>document.querySelector('[data-group="history"] .feedback').dataset.tone==='good');
  assert.match(await page.locator('[data-live="local-counts"]').textContent(),/484 plays imported.*2 repeat uploads grouped/);
  await page.getByText('See songs and their contributing uploads',{exact:true}).click();
  await page.locator('[data-guide-list="counts"] summary').first().click();
  assert.match(await page.locator('.guide-upload').first().textContent(),/Midnight Signals.*18 plays/);
  await btn('Next').click();await step('AI provider');
  await btn('Continue with ChatGPT').waitFor();
  await btn('Copy sample prompt').waitFor();
  const help=page.locator('[data-group="chatgpt"] .help-trigger');
  await help.hover();
  await page.locator('[data-group="chatgpt"] [role="tooltip"]').waitFor({state:'visible'});
  assert.equal(await btn('Next').isEnabled(),false);
  await btn('Use local rules only').click();
  await page.waitForFunction(()=>!document.getElementById('nextStep').disabled);
  await page.evaluate(()=>window.testFixture.openReview());
  await step('Track review');
  assert.match(await page.locator('[data-guide-list="review"]').textContent(),/Track 01.*Artist is missing/);
  await btn('Review with AI').click();
  await page.getByRole('heading',{name:'Review 1 track with ChatGPT?'}).waitFor();
  await page.keyboard.press('Escape');
  await btn('Continue with identified songs').click();
  await step('Audio tools');
  await page.evaluate(()=>window.testFixture.openPreview());
  await step('History automation');
  assert.match(await page.locator('#wizardBody [data-live="bulk-plan"]').textContent(),/4 already offline.*2 without a permitted source/);
  await page.locator('#wizardBody').getByLabel('Acquisition scope').selectOption('permitted-history');
  assert.match(await page.locator('#wizardBody [data-live="bulk-plan"]').textContent(),/2 ready to attempt/);
  assert.match(await page.locator('#wizardBody [data-live="last-download"]').textContent(),/0 saved this run.*4 already offline/);
  await page.locator('#wizardBody').getByLabel('I have the required download permissions for the selected scope').check();
  await btn('Save selected music').click();
  const feedback=page.locator('[data-group="guided-bulk"] .feedback');
  await feedback.getByText('Permitted downloads · 1 of 2 processed',{exact:true}).waitFor();
  assert.equal(await feedback.locator('progress').count(),2);
  await page.evaluate(()=>window.testFixture.finishDownload());
  await feedback.getByText('2 saved this run · 4 already offline',{exact:true}).waitFor();

  for(let i=0;i<6;i++)await btn('Previous').click();
  await step('Listening history');
  await btn('Previous').click();await step('Welcome');
  await page.reload();await ready();
  await btn('Guided setup').click();await step('Welcome');
  await btn('Music insights').click();
  await btn('Copy recommendation prompt').waitFor();
  await btn('Music library').click();
  await btn('List view').click();await btn('Offline').click();
  assert.equal(await page.locator('#libraryRows .track-row:not(.head)').count(),4);
  await capture('03-AJOSH-Offline-Library');
  await page.locator('#libraryRows').getByRole('button',{name:'Play',exact:true}).first().click();
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>.13);
  await btn('Now playing').click();await btn('Use enhanced audio').click();
  await page.waitForFunction(()=>document.querySelector('#nowArtist').textContent.includes('Enhanced FLAC'));
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>.15);
  await btn('Pause').click();
  assert.equal(await page.locator('audio').evaluate(x=>x.paused),true);
  await capture('04-AJOSH-Now-Playing');
  const fit=[];
  for(const [width,height] of [[1440,940],[1280,800],[1024,768],[820,640],[700,540],[560,640]]){
   await page.setViewportSize({width,height});await btn('Home').click();
   const m=await page.evaluate(()=>({window:innerWidth,scroll:document.documentElement.scrollWidth,dock:document.querySelector('.dock').getBoundingClientRect().bottom,
    height:innerHeight,main:document.querySelector('main').scrollWidth,viewport:document.querySelector('main').clientWidth}));
   assert.equal(m.window,m.scroll);assert.equal(m.dock,m.height);assert.ok(m.main<=m.viewport+1);
   fit.push(width+'x'+height);
  }
  await page.setViewportSize({width:1024,height:768});await btn('Guided setup').click();await capture('05-AJOSH-Compact-Setup');
  assert.deepEqual(errors,[]);
  console.log('Chromium verified startup, wizard reload, error and retry, contextual feedback, concurrent activity, offline filter, fixture playback and enhanced audio selection. Layouts: '+fit.join(', ')+'.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

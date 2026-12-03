const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('setup and launch use standalone runtime; npm is confined to optional packaging',()=>{
  const p=read('Setup-AJOSH.ps1'),launch=read('Launch-Windows.cmd'),pkg=JSON.parse(read('package.json'));
  assert.match(pkg.devDependencies.electron,/^\d+\.\d+\.\d+$/);
  assert.equal(pkg.scripts['install:electron'],'install-electron');
  const normal=p.slice(p.indexOf('# The runtime is installed and tested independently of npm.'),p.indexOf('$script:done = $true',p.indexOf('# The runtime is installed and tested independently of npm.')));
  assert.match(normal,/Install-Runtime/);assert.doesNotMatch(normal,/npm\.cmd/);
  assert.match(p,/github\.com\/electron\/electron\/releases\/download/);
  assert.match(p,/Get-FileHash[^\n]+SHA256/);
  assert.match(p,/Test-AppLaunch \(Join-Path \$script:runtimeDir 'electron\.exe'\)/);
  assert.match(launch,/runtime\\electron\.exe/);
  assert.match(p,/--ajosh-setup-smoke/);
  const fetch = p.slice(p.indexOf('function Fetch-ReleaseFile'),p.indexOf('function Get-ExpectedHash'));
  assert.match(fetch,/--continue-at -/);
  assert.doesNotMatch(fetch,/Remove-Item -LiteralPath \$partial/);

  assert.match(read('main.js'),/app\.setPath\('userData',setupSmoke\?smokeDir:/);
});
test('renderer literal DOM IDs exist and are unique',()=>{
  const html=read('index.html'),js=read('renderer.js'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  const dynamic=[...js.matchAll(/\.id='([^']+)'/g)].map(m=>m[1]);
  for(const m of js.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(m[1])||dynamic.includes(m[1]),`Missing HTML ID ${m[1]}`);
  for(const m of html.matchAll(/data-page="([^"]+)"/g))assert.ok(ids.includes(m[1]),`Missing nav section ${m[1]}`);
});
test('renderer is scoped and cannot redeclare the protected preload API',()=>{
  const js=read('renderer.js'),vm=require('node:vm');
  const context=vm.createContext({});
  vm.runInContext("Object.defineProperty(globalThis,'music',{value:Object.freeze({}),writable:false,configurable:false});",context);
  // The renderer must get as far as accessing the DOM, not fail at global declaration instantiation.
  assert.throws(()=>vm.runInContext(js,context),/window is not defined/);
  assert.match(js,/\(\(\) => \{\s*'use strict';/);
  assert.doesNotMatch(js,/\bfunction music\s*\(/);
  assert.match(js,/dataset\.ajoshReady='true'/);
});
test('startup validation fails on empty render, lost bridge, missing navigation or a broken list toggle',()=>{
  const {assertStartup}=require('../startup-check');
  const good={ready:true,initialHome:true,bridgePreserved:true,error:null,total:5,expectedHome:2,homeCards:2,trackRows:5,listVisible:true,gridVisible:true,wizardSteps:7,statusVisible:true,navigation:Object.fromEntries(['library','player','setup','automation','downloads','settings','diagnostics','insights','favorites','playlists','home'].map(x=>[x,true]))};
  assert.equal(assertStartup(good,5),good);
  for(const broken of [{ready:false},{trackRows:0},{bridgePreserved:false},{navigation:{...good.navigation,setup:false}},{gridVisible:false},{wizardSteps:6},{statusVisible:false},{error:'IPC error'}])assert.throws(()=>assertStartup({...good,...broken},5),/validation failed/);
});

test('runtime promotion occurs before smoke launch and preserves previous runtime on failure',()=>{
  const p=read('Setup-AJOSH.ps1');
  const install=p.slice(p.indexOf('function Install-Runtime {'),p.indexOf('function Test-AppLaunch'));
  const move=p.slice(p.indexOf('function Move-RuntimeDirectory'),p.indexOf('function Install-Runtime {'));
  assert.match(move,/\[IO\.Directory\]::Move\(\$source, \$destination\)/);
  assert.match(move,/\$attempt -le 16/);
  assert.match(move,/Start-Sleep -Seconds 2/);
  assert.doesNotMatch(install,/Move-Item/);
  const promote=install.indexOf('Move-RuntimeDirectory $stageDir $script:runtimeDir');
  const smoke=install.indexOf("Test-AppLaunch (Join-Path $script:runtimeDir 'electron.exe')");
  const backup=install.indexOf('Move-RuntimeDirectory $script:runtimeDir $old');
  const rollback=install.indexOf('Move-RuntimeDirectory $old $script:runtimeDir');
  const cleanup=install.indexOf('Remove-Item -LiteralPath $old');
  assert.ok(backup>=0&&backup<promote&&promote<smoke&&smoke<rollback&&rollback<cleanup);
  assert.match(install,/Previous runtime preserved at:/);
  assert.match(install,/throw \$installFailure/);
  assert.doesNotMatch(install,/Test-AppLaunch \(Join-Path \$stageDir/);
});

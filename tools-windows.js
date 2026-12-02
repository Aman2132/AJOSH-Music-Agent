'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const exec = promisify(execFile);
const packages = {'yt-dlp':'yt-dlp.yt-dlp', ffmpeg:'Gyan.FFmpeg', ffprobe:'Gyan.FFmpeg', ollama:'Ollama.Ollama'};

function locate(name) {
  const win = process.platform === 'win32';
  const ext = win ? '.exe' : '';
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  if (win) {
    const local = process.env.LOCALAPPDATA;
    const roots = [local && path.join(local,'Microsoft','WinGet'), process.env.ProgramFiles && path.join(process.env.ProgramFiles,'WinGet')].filter(Boolean);
    if (local) dirs.push(path.join(local,'Microsoft','WindowsApps'),path.join(local,'Programs','Ollama'));
    for (const root of roots) {
      dirs.push(path.join(root,'Links'));
      const packagesDir = path.join(root,'Packages');
      if (!packages[name]) continue;
      try {
        for (const entry of fs.readdirSync(packagesDir).filter(x=>x.startsWith(packages[name]+'_'))) {
          const dir = path.join(packagesDir,entry);
          dirs.push(dir,path.join(dir,'bin'));
          for (const child of fs.readdirSync(dir,{withFileTypes:true}).filter(x=>x.isDirectory())) dirs.push(path.join(dir,child.name,'bin'));
        }
      } catch {}
    }
  }
  return dirs.map(dir=>path.join(dir,name+ext)).find(file=>{try {return fs.statSync(file).isFile();} catch {return false;}}) || name;
}
async function install(name, verify, signal) {
  if (process.platform !== 'win32') throw Error('Automatic tool installation requires Windows.');
  let failure;
  try {
    await exec(locate('winget'),['install','--id',packages[name],'--exact','--no-upgrade','--accept-package-agreements','--accept-source-agreements','--disable-interactivity'], {windowsHide:true,timeout:900000,signal});
  } catch (error) { failure=error; }
  signal?.throwIfAborted();
  if (await verify()) return;
  const output=String(failure?.stdout || failure?.stderr || '').trim().slice(-220);
  throw Error(name+' could not be verified'+(failure ? ' after WinGet exited ('+(failure.code ?? 'unknown')+')'+(output ? ': '+output : '') : '')+'. If it was installed elsewhere, add it to PATH or restart AJOSH and check again.');
}
module.exports = {locate, install};

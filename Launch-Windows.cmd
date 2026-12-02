@echo off
cd /d "%~dp0"
if not exist "%~dp0runtime\electron.exe" (
  start "" wscript.exe "%~dp0Setup-AJOSH.vbs"
  exit /b
)
start "AJOSH Music Agent" "%~dp0runtime\electron.exe" "%~dp0."

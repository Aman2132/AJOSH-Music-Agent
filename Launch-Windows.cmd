@echo off
cd /d "%~dp0"
if not exist "%~dp0runtime\electron.exe" (
  start "" "%~dp0Setup-AJOSH.exe"
  exit /b
)
start "AJOSH Music Agent" "%~dp0runtime\electron.exe" "%~dp0."

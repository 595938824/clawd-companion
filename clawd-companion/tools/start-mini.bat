@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

if not exist "tools\desktop-mini.ps1" (
  echo desktop-mini.ps1 was not found. Please extract the entire clawd-companion.zip first.
  pause
  exit /b 1
)

start "" powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0desktop-mini.ps1"
exit /b 0

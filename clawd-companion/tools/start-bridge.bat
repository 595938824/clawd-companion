@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

if not exist "tools\dsh-bridge.js" (
  echo.
  echo dsh-bridge.js was not found. Please extract the entire clawd-companion.zip first,
  echo then run tools\start-bridge.bat from the extracted folder.
  echo.
  pause
  exit /b 1
)

set "NODE_EXE="
set "ELECTRON_RUN_AS_NODE="

if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" (
  set "NODE_EXE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  goto :run
)

where node >nul 2>nul
if not errorlevel 1 (
  set "NODE_EXE=node"
  goto :run
)

if defined DSH_NODE_EXECUTABLE (
  set "NODE_EXE=%DSH_NODE_EXECUTABLE%"
  set "ELECTRON_RUN_AS_NODE=1"
  goto :run
)

echo.
echo Node.js was not found. Install Node.js 24+ or run DSH's bundled node.exe.
echo.
pause
exit /b 1

:run
echo Starting Clawd Companion bridge (Node.js 24+)...
"%NODE_EXE%" "tools\dsh-bridge.js" --open %*
if errorlevel 1 pause

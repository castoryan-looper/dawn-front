@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22.13 or later, then try again.
  pause
  exit /b 1
)
if not exist "node_modules\ws\package.json" (
  call npm.cmd install --omit=dev --no-audit --no-fund
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
call npm.cmd run lan -- --open
if errorlevel 1 pause

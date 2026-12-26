@echo off
setlocal

set "ROOT=%~dp0"
set "NODE_EXE=%ROOT%runtime\node.exe"
set "SERVER_SCRIPT=%ROOT%server\src\server.mjs"
set "APP_DIST=%ROOT%app"
set "DATA_ROOT=%ROOT%data\battles"
set "COLLECTION_ROOT=%ROOT%Austerlitz-Sim-Battle-Turns"
set "HOST=127.0.0.1"
set "PORT=8080"
set "BASE_URL=http://127.0.0.1:%PORT%"

if not exist "%NODE_EXE%" (
  echo Portable Node runtime was not found: "%NODE_EXE%"
  echo Rebuild the release folder with scripts\pack-windows.mjs.
  pause
  exit /b 1
)

if not exist "%SERVER_SCRIPT%" (
  echo Server script was not found: "%SERVER_SCRIPT%"
  pause
  exit /b 1
)

set "CHROME_EXE="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%LocalAppData%\Google\Chrome\Application\chrome.exe"

powershell -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "$ok = $false; try { $r = Invoke-WebRequest -UseBasicParsing -Uri '%BASE_URL%/api/me' -TimeoutSec 2; if ($r.StatusCode -eq 200 -and $r.Content -match '\"username\"\\s*:\\s*\"local\"') { $ok = $true } } catch { } ; if ($ok) { exit 0 } else { exit 1 }"
if "%ERRORLEVEL%"=="0" (
  if defined CHROME_EXE (
    start "" "%CHROME_EXE%" "%BASE_URL%"
    exit /b 0
  )
  echo Chrome was not found. Install Chrome, then open:
  echo   %BASE_URL%
  pause
  exit /b 1
)

if not defined CHROME_EXE (
  echo Chrome was not found on this PC.
  echo Install Chrome, then run this launcher again.
  pause
  exit /b 1
)

if not exist "%DATA_ROOT%" mkdir "%DATA_ROOT%"

echo Opening AuSim in Chrome...
start "" "%CHROME_EXE%" "%BASE_URL%"
echo.
echo AuSim server is running on %BASE_URL%
echo Close this window to stop AuSim.
echo.

set "APP_DIST=%APP_DIST%"
set "DATA_ROOT=%DATA_ROOT%"
set "COLLECTION_ROOT=%COLLECTION_ROOT%"
set "HOST=%HOST%"
set "PORT=%PORT%"
"%NODE_EXE%" "%SERVER_SCRIPT%"

exit /b %ERRORLEVEL%

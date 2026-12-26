@echo off
setlocal
cd /d "%~dp0\.."
powershell -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-laptop.ps1"
if errorlevel 1 (
  echo.
  echo Setup failed.
  pause
  exit /b 1
)
echo.
pause

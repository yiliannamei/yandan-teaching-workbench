@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0.."
chcp 65001 >nul
title Yandan Workbench - Autostart and Watchdog Setup

set "PY="
if exist "C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe" (
  "C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe" -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PY=C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe"
)
if not defined PY (
  for /f "usebackq delims=" %%P in (`where python 2^>nul`) do (
    echo(%%P| findstr /i /c:"WindowsApps" >nul
    if errorlevel 1 (
      for %%F in ("%%P") do if %%~zF GTR 0 (
        "%%P" -c "import sys" >nul 2>nul
        if not errorlevel 1 if not defined PY set "PY=%%P"
      )
    )
  )
)

if /i "%~1"=="/uninstall" goto :uninstall
if /i "%~1"=="uninstall" goto :uninstall
if /i "%~1"=="/check" goto :check

if not defined PY (
  echo [FAIL] No working Python interpreter found.
  pause
  exit /b 1
)

echo.
echo This will register TWO Windows scheduled tasks for the current user:
echo   1) YandanWorkbench-OnLogon   : run public access launcher at logon
echo   2) YandanWorkbench-Watchdog  : read-only health check every 10 minutes;
echo                                  relaunch only if local service or tunnel is down
echo.
echo It does NOT install a system service, does NOT change app code,
echo and does NOT print or store any token / password.
echo.
choice /C YN /M "Continue"
if errorlevel 2 exit /b 0

set "LAUNCHER="
set "DUP="
for %%F in (*.bat) do (
  findstr /i /c:"Local server and public tunnel" "%%F" >nul 2>nul
  if not errorlevel 1 (
    if defined LAUNCHER set "DUP=1"
    set "LAUNCHER=%CD%\%%F"
  )
)
if defined DUP (
  echo [FAIL] More than one public-access launcher found. Aborting to avoid ambiguity.
  pause
  exit /b 1
)
if not defined LAUNCHER (
  echo [FAIL] Public-access launcher not found in %CD%. Aborting.
  pause
  exit /b 1
)

set "WATCH=%CD%\tools\watchdog.py"
schtasks /Create /TN "YandanWorkbench-OnLogon" /TR "\"%LAUNCHER%\"" /SC ONLOGON /RL LIMITED /F
if errorlevel 1 goto :failed
schtasks /Create /TN "YandanWorkbench-Watchdog" /TR "\"%PY%\" \"%WATCH%\"" /SC MINUTE /MO 10 /RL LIMITED /F
if errorlevel 1 goto :failed

echo.
echo [OK] Scheduled tasks registered.
echo Verify read-only:  schtasks /Query /TN "YandanWorkbench-Watchdog" /FO LIST
echo Watchdog dry-run:  "%PY%" "%WATCH%" --check
echo.
echo One-click uninstall:  "%~f0" /uninstall
echo Or run manually:
echo   schtasks /Delete /TN "YandanWorkbench-OnLogon" /F
echo   schtasks /Delete /TN "YandanWorkbench-Watchdog" /F
echo.
pause
exit /b 0

:check
echo === Scheduled task status ===
schtasks /Query /TN "YandanWorkbench-OnLogon" /FO LIST
echo.
schtasks /Query /TN "YandanWorkbench-Watchdog" /FO LIST
echo.
if not defined PY (
  echo [FAIL] No working Python interpreter found.
  exit /b 1
)
echo === Watchdog read-only health check ===
"%PY%" "%~dp0watchdog.py" --check
exit /b !ERRORLEVEL!

:uninstall
echo === Removing Yandan scheduled tasks ===
schtasks /Delete /TN "YandanWorkbench-OnLogon" /F
schtasks /Delete /TN "YandanWorkbench-Watchdog" /F
echo.
echo [OK] Uninstall finished. Running server.py and ngrok.exe are NOT stopped.
pause
exit /b 0

:failed
echo.
echo [FAIL] schtasks failed. Run this launcher as the same Windows user who starts the app,
echo and allow schtasks.exe in WorkBuddy Security Center if it is blocked.
pause
exit /b 1

@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0.."
chcp 65001 >nul
title Yandan v29.0 Autostart and Watchdog Setup

set "PY="
if exist "C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe" (
  "C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe" -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PY=C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe"
)
if not defined PY (
  echo [FAIL] No working Python interpreter found.
  pause
  exit /b 1
)

echo.
echo This will register TWO Windows scheduled tasks for the current user:
echo   1) YandanWorkbench-OnLogon   : run public access launcher at logon
echo   2) YandanWorkbench-Watchdog  : health check every 10 minutes
echo.
echo It does NOT install a system service and does NOT change any app code.
echo.
choice /C YN /M "Continue"
if errorlevel 2 exit /b 0

set "LAUNCHER="
for %%F in (*.bat) do (
  findstr /i /c:"Local server and public tunnel" "%%F" >nul 2>nul
  if not errorlevel 1 set "LAUNCHER=%CD%\%%F"
)
if not defined LAUNCHER goto :failed
schtasks /Create /TN "YandanWorkbench-OnLogon" /TR "\"%LAUNCHER%\"" /SC ONLOGON /RL LIMITED /F
if errorlevel 1 goto :failed

set "WATCH=%CD%\tools\watchdog.py"
schtasks /Create /TN "YandanWorkbench-Watchdog" /TR "\"%PY%\" \"%WATCH%\"" /SC MINUTE /MO 10 /RL LIMITED /F
if errorlevel 1 goto :failed

echo.
echo [OK] Scheduled tasks registered.
echo To remove later:
echo   schtasks /Delete /TN "YandanWorkbench-OnLogon" /F
echo   schtasks /Delete /TN "YandanWorkbench-Watchdog" /F
echo.
pause
exit /b 0

:failed
echo.
echo [FAIL] schtasks failed. Run this launcher as the same Windows user who starts the app.
pause
exit /b 1

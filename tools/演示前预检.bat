@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0.."
chcp 65001 >nul
title Yandan Workbench - Pre-Demo Read-Only Check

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
if not defined PY (
  echo [FAIL] No working Python interpreter found.
  pause
  exit /b 1
)

set "SCRIPT="
for %%F in (tools\*.py) do (
  findstr /i /c:"READ-ONLY PRE-DEMO CHECK" "%%F" >nul 2>nul
  if not errorlevel 1 set "SCRIPT=%%F"
)
if not defined SCRIPT (
  echo [FAIL] Pre-demo check script not found in tools\.
  pause
  exit /b 1
)

"%PY%" "%SCRIPT%"
set "RC=!ERRORLEVEL!"
echo.
if not "!RC!"=="0" (
  echo [WARN] Pre-demo check reported FAIL items. Inspect the lines above before the demo.
) else (
  echo [OK] Pre-demo check passed with no FAIL items.
)
pause
exit /b !RC!

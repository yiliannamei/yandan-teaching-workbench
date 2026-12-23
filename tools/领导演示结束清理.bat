@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0.."
chcp 65001 >nul
title Yandan v29.0 Demo Cleanup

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
"%PY%" "%~dp0demo_ready.py" --clear
if errorlevel 1 (
  echo.
  echo [FAIL] Demo cleanup failed. Check local service on port 5173.
  pause
  exit /b 1
)
echo.
echo [OK] Real baseline restored.
pause
exit /b 0

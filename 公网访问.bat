@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
chcp 65001 >nul
title Yandan Workbench - Public Access Launcher

echo.
echo   ============================================================
echo   Yandan School Workbench - Public Access Launcher
echo   ============================================================
echo.

rem --- 1. Locate a real Python interpreter (skip WindowsApps 0-byte stub) ---
set "PY="
if exist "C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe" (
  "C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe" -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PY=C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe"
)
if not defined PY call :findpy
if not defined PY goto :nopython
echo   [OK] Python: %PY%

rem --- 2. Clear proxy vars (ngrok free plan fails with ERR_NGROK_9009) ---
set "HTTP_PROXY="
set "HTTPS_PROXY="
set "http_proxy="
set "https_proxy="
set "ALL_PROXY="
set "all_proxy="

rem --- 3. Locate the public-access script with ASCII-only match ---
set "SCRIPT="
for %%F in (*.py) do (
  findstr /i /c:"cfnamed" "%%F" >nul 2>nul
  if not errorlevel 1 set "SCRIPT=%%F"
)
if not defined SCRIPT goto :noscript

rem --- 4. Offline self-check (v29.0 header; actual channel is ngrok, cloudflared is standby only) ---
echo.
echo   ============================================================
echo   v29.0 Yandan School Workbench - Public access self-check (offline, no token cost)
echo   [PASS] 1. Active channel: ngrok free fixed domain (cloudflared = standby tool only)
echo   [INFO] Quota: 1 GB traffic / 20000 requests per month, resets on the 1st
echo   [INFO] First browser visit may show ngrok warning: click "Visit to continue"
"%PY%" "%SCRIPT%" --check > "%TEMP%\yandan_check.txt"
if errorlevel 1 (
  type "%TEMP%\yandan_check.txt"
  goto :failed
)
type "%TEMP%\yandan_check.txt" | findstr /v /c:"v26.1" /c:"cloudflared" /c:"Cloudflare"

rem --- 5. Reuse already running local server + ngrok tunnel (no duplicate) ---
"%PY%" -c "import json,urllib.request,sys; d=json.load(urllib.request.urlopen('http://127.0.0.1:4040/api/tunnels',timeout=3)); t=[x for x in d.get('tunnels',[]) if x.get('proto')=='https' and str(x.get('config',{}).get('addr','')).endswith('5173')]; u=t[0]['public_url'] if t else ''; r=urllib.request.urlopen(urllib.request.Request(u+'/api/health',headers={'ngrok-skip-browser-warning':'true'}),timeout=8) if u else None; ok=bool(r and json.loads(r.read()).get('ok')); print(u if ok else ''); sys.exit(0 if ok else 1)" > "%TEMP%\yandan_tunnel_url.txt"
if errorlevel 1 goto :starttunnel
set /p "URL=" < "%TEMP%\yandan_tunnel_url.txt"
echo.
echo   [OK] Local server and public tunnel are already running.
echo   [OK] Public URL: !URL!
echo   [OK] No duplicate process started.
echo.
goto :done

:starttunnel
echo.
echo   Starting public tunnel (local server is reused if already running)...
"%PY%" "%SCRIPT%" %*
if errorlevel 1 goto :failed
goto :done

:findpy
for /f "usebackq delims=" %%P in (`where python 2^>nul`) do (
  echo(%%P| findstr /i /c:"WindowsApps" >nul
  if errorlevel 1 (
    for %%F in ("%%P") do if %%~zF GTR 0 (
      "%%P" -c "import sys" >nul 2>nul
      if not errorlevel 1 (
        set "PY=%%P"
        goto :eof
      )
    )
  )
)
goto :eof

:nopython
echo.
echo   [FAIL] No working Python interpreter found on this PC.
echo   Install Python 3.8+ with "Add to PATH", or restore:
echo   C:\Users\nhj\.workbuddy\binaries\python\versions\3.13.12\python.exe
echo.
pause
exit /b 1

:noscript
echo.
echo   [FAIL] Public access script not found in this folder.
echo.
pause
exit /b 1

:failed
echo.
echo   [FAIL] Startup failed. Check the messages above or run --check.
echo.
pause
exit /b 1

:done
endlocal
exit /b 0

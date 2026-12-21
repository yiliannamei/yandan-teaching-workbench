@echo off
chcp 65001 >nul
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo   没有找到 Python。
  echo.
  echo   两个选择：
  echo     1. 去 www.python.org 装一个 Python 3（装的时候勾选 Add to PATH）
  echo     2. 不装也行 —— 直接双击「单文件演示版.html」，用单机模式
  echo.
  pause
  exit /b 1
)

echo.
echo   ============================================
echo      燕丹教师工作台 · 正在启动
echo   ============================================
echo.
echo   接下来会弹出一个黑色的服务窗口，请不要关掉它。
echo   那个窗口里会显示两件重要的事：
echo.
echo     - 同事打开：http://192.168.x.x:5173   ^<-- 发给同事（同一 Wi-Fi / 校内网）
echo     - 管理口令：见 data\admin_code.txt     ^<-- 注册管理员 / 登录管理员要用
echo.
echo   想让校外、手机流量也能打开：关掉本窗口后双击「公网访问.bat」。
echo   关掉那个黑窗口，服务就停了，别人也打不开。
echo.

start "燕丹教师工作台 · 服务窗口（请勿关闭）" cmd /k python server.py
timeout /t 3 >nul

rem 服务端会把自己实际用的端口写进 data\port.txt（5173 被占用时会自动往后顺延）
set "P=5173"
if exist "data\port.txt" set /p P=<"data\port.txt"
start "" http://127.0.0.1:%P%

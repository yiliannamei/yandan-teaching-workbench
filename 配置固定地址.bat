@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 燕丹学校教学工作台 v26.1 · 免费固定地址配置向导

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo   没有找到 Python，无法运行配置向导。
  echo   请先安装 Python 3.8 及以上（安装时勾选 Add to PATH）。
  echo.
  pause
  exit /b 1
)

echo.
echo   ============================================================
echo     请选择长期免费固定地址方式：
echo       [1] ngrok 免费固定域名（全程 0 元，无需自有域名，推荐）
echo       [2] Cloudflare 命名隧道（需自有域名，Cloudflare 侧 0 元）
echo   ============================================================
echo.
set "CH="
set /p CH=  请输入 1 或 2（直接回车默认 1）：
if "%CH%"=="2" (
  python "公网访问.py" --setup %*
) else (
  python "公网访问.py" --setup-ngrok %*
)
if errorlevel 1 (
  echo.
  echo   配置尚未完成或自检未全通过，请按上面的提示补齐后再运行本向导。
  echo   （本向导只把内容写入本机 data\ 目录，不会上传或外发）
  echo.
  pause
) else (
  echo.
  echo   ============================================================
  echo     配置已就绪！现在双击「公网访问.bat」即可走长期免费固定地址。
  echo   ============================================================
  echo.
  pause
)

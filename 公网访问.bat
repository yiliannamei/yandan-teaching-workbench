@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 燕丹学校教学工作台 v26.1 · 公网访问（免费固定域名 · 地址永久不变）

echo.
echo   ============================================================
echo   燕丹学校 · 教学工作台 v26.1 —— 公网访问
echo   已配置 ngrok 免费固定域名：全程 0 元，地址永久不变
echo   （也支持 Cloudflare 固定域名隧道，二选一即可）
echo   ------------------------------------------------------------
echo   直接双击本文件即可，无需再填任何配置。
echo   不确定配置是否就绪？可先运行：python 公网访问.py --check
echo   ============================================================
echo.

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo   没有找到 Python，无法启动公网访问。
  echo   请先安装 Python 3.8 及以上（安装时勾选 Add to PATH），或直接用 start.bat 在校内局域网访问。
  echo.
  pause
  exit /b 1
)

rem ngrok 免费版不支持 HTTP 代理，清掉环境变量避免 ERR_NGROK_9009
set "HTTP_PROXY="
set "HTTPS_PROXY="
set "http_proxy="
set "https_proxy="
set "ALL_PROXY="
set "all_proxy="

python "公网访问.py" %*
if errorlevel 1 (
  echo.
  echo   启动失败，请把上面的提示截图反馈；也可运行 python 公网访问.py --check 查看逐项自检结果。
  pause
)

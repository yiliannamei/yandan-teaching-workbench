@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 燕丹学校教学工作台 v22.0 · 公网访问（关掉本窗口公网地址即失效）

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo   没有找到 Python，无法启动公网访问。
  echo   请先安装 Python 3.8 及以上（安装时勾选 Add to PATH），或直接用 start.bat 在校内局域网访问。
  echo.
  pause
  exit /b 1
)

python "公网访问.py" %*
if errorlevel 1 (
  echo.
  echo   启动失败，请把上面的提示截图反馈。
  pause
)

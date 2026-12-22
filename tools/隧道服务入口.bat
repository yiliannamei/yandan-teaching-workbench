@echo off
chcp 65001 >nul
rem ============================================================
rem 燕丹工作台 · 隧道服务入口（供 NSSM / PM2 / 任务计划调用）
rem 作用：清空代理变量（避免 ngrok ERR_NGROK_9009）+ 调用公网访问.py
rem 不启动/停止任何服务之外的东西；不读取、不输出 token 明文。
rem ============================================================

set "ROOT=%~dp0.."
pushd "%ROOT%" >nul
set "ROOT=%CD%"
popd
cd /d "%ROOT%"

rem ngrok 免费版不支持 HTTP 代理；WorkBuddy 环境注入的变量会触发 ERR_NGROK_9009
set "HTTP_PROXY="
set "HTTPS_PROXY="
set "http_proxy="
set "https_proxy="
set "ALL_PROXY="
set "all_proxy="

where python >nul 2>nul
if errorlevel 1 (
  echo   [错误] 没有找到 python，请安装 Python 3 并勾选 Add to PATH。
  exit /b 1
)

python "%ROOT%\公网访问.py" --no-open
exit /b %ERRORLEVEL%

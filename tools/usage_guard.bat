@echo off
chcp 65001 >nul
rem 燕丹工作台 · 用量预警双击入口（只读，不改配置、不碰线上服务）
set "ROOT=%~dp0.."
pushd "%ROOT%" >nul
set "ROOT=%CD%"
popd
cd /d "%ROOT%"

where python >nul 2>nul
if errorlevel 1 (
  echo   [错误] 没有找到 python，请安装 Python 3 并勾选 Add to PATH。
  pause
  exit /b 1
)

python "%ROOT%\tools\usage_guard.py" --snapshot
echo.
echo   快照位置：%ROOT%\data\usage_snapshot.txt
echo   提示：后端 /api/usage 未就绪时会显示[跳过]，属正常现象。
echo.
pause

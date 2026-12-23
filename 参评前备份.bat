@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo   燕丹论坛 · 参评前一键整包备份与校验
echo ============================================================
python 参评前备份.py %*
set RC=%ERRORLEVEL%
echo.
if "%RC%"=="0" (
  echo [OK] 备份完成并已通过完整性校验，文件在 backups\full\ 目录。
) else (
  echo [FAIL] 备份失败，请查看上方提示。
)
pause

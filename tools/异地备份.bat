@echo off
chcp 65001 >nul
title 燕丹工作台 · 异地备份（默认只预览，不自动执行）

set "ROOT=%~dp0.."
pushd "%ROOT%" >nul
set "ROOT=%CD%"
popd

rem ===== 使用前请改这里：改成你的网盘本地同步目录，例如 OneDrive / 坚果云 / 百度网盘同步空间 =====
set "DEST=D:\网盘同步\燕丹工作台备份"
rem ===== 改好 DEST 后，再把下面这行改成 1 才会真正执行；默认 0 = 只打印命令 =====
set "RUN=0"

set "PLACEHOLDER=D:\网盘同步\燕丹工作台备份"
set "READY=0"
if /I not "%DEST%"=="%PLACEHOLDER%" set "READY=1"

echo.
echo   ============================================================
echo   燕丹学校 · 教学工作台 —— 异地备份模板
echo   ------------------------------------------------------------
echo   项目目录：%ROOT%
echo   目标目录：%DEST%
echo   当前模式：RUN=%RUN% （0=只预览，1=真正复制）
echo   ============================================================
echo.

if "%READY%"=="0" echo   [警告] DEST 还是占位路径，请先用记事本打开本文件，把 DEST 改成真实网盘目录。
if "%RUN%"=="0" echo   [提示] RUN=0，本次只打印将要执行的命令，不会复制任何文件。
if "%RUN%"=="1" if "%READY%"=="1" goto DO_RUN

echo.
echo   将要做的事（预览）：
echo.
echo     1) 备份数据库快照   backups\auto\*.db  →  %DEST%\backups\auto
echo        robocopy "%ROOT%\backups\auto" "%DEST%\backups\auto" *.db /E /COPY:DAT /R:2 /W:2 /NP /LOG+:"%DEST%\robocopy.log"
echo.
echo     2) 备份全部附件      data\share_files\   →  %DEST%\data\share_files
echo        robocopy "%ROOT%\data\share_files" "%DEST%\data\share_files" /E /COPY:DAT /R:2 /W:2 /NP /LOG+:"%DEST%\robocopy.log"
echo.
echo     3) 备份凭据文件      data\admin_code.txt、data\ngrok_token.txt  →  %DEST%\data
echo        robocopy "%ROOT%\data" "%DEST%\data" admin_code.txt ngrok_token.txt /COPY:DAT /R:2 /W:2 /NP /LOG+:"%DEST%\robocopy.log"
echo.
echo     注意：只复制凭据文件本身，不显示、不输出任何内容。
echo     如已切 Cloudflare，可自行在第 3 条命令末尾追加 cloudflare_token.txt 与 固定地址.txt。
echo.
echo   目标目录不要放在项目目录里面（避免递归复制）。
echo   改好 DEST 并把 RUN 改成 1 后再次双击，才会真正执行。
echo.
goto END

:DO_RUN
echo.
echo   开始异地备份到：%DEST%
echo.
if not exist "%DEST%" mkdir "%DEST%"

robocopy "%ROOT%\backups\auto" "%DEST%\backups\auto" *.db /E /COPY:DAT /R:2 /W:2 /NP /LOG+:"%DEST%\robocopy.log"
if errorlevel 8 echo   [失败] 数据库快照复制出错，请查看 %DEST%\robocopy.log

robocopy "%ROOT%\data\share_files" "%DEST%\data\share_files" /E /COPY:DAT /R:2 /W:2 /NP /LOG+:"%DEST%\robocopy.log"
if errorlevel 8 echo   [失败] 附件目录复制出错，请查看 %DEST%\robocopy.log

robocopy "%ROOT%\data" "%DEST%\data" admin_code.txt ngrok_token.txt /COPY:DAT /R:2 /W:2 /NP /LOG+:"%DEST%\robocopy.log"
if errorlevel 8 echo   [失败] 凭据文件复制出错，请查看 %DEST%\robocopy.log

echo.
echo   完成。robocopy 退出码 0-7 均为正常（有文件被复制 / 已一致）。
echo   明细日志：%DEST%\robocopy.log
echo.

:END
echo.
rem 计划任务调用时传 /quiet 跳过 pause，避免任务一直挂起等待按键
if /I "%~1"=="/quiet" goto END_QUIET
pause
:END_QUIET
exit /b 0

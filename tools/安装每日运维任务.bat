@echo off
chcp 65001 >nul
title 燕丹工作台 · 每日运维任务（只生成命令，不自动执行）

set "ROOT=%~dp0.."
pushd "%ROOT%" >nul
set "ROOT=%CD%"
popd

echo.
echo   ============================================================
echo   燕丹学校 · 教学工作台 —— 每日运维任务安装说明
echo   ------------------------------------------------------------
echo   本脚本【只打印命令，不执行 schtasks】，不会安装任何系统计划任务。
echo   请看完说明后，自己决定是否以管理员身份手动复制执行。
echo   项目根目录：%ROOT%
echo   ============================================================
echo.
echo   【前置条件】
echo     1. 先改好 tools\异地备份.bat 里的 DEST 目标路径（网盘本地同步目录）。
echo     2. 后端 /api/usage 就绪后，用量记录才会生效；未就绪时脚本会[跳过]而不报错。
echo.
echo   ------------------------------------------------------------
echo   任务一：每天 08:30 记录公网用量到 data\usage_snapshot.txt
echo   ------------------------------------------------------------
echo   以管理员身份打开 CMD，复制执行下面这一整行：
echo.
echo   schtasks /Create /TN "YandanUsageGuardDaily" /TR "python \"%ROOT%\tools\usage_guard.py\" --snapshot" /SC DAILY /ST 08:30 /F
echo.
echo   说明：python 需已加入 PATH；若找不到，把命令里的 python 换成
echo         where python 查到的完整路径，例如 C:\Python313\python.exe
echo.
echo   ------------------------------------------------------------
echo   任务二：每天 09:00 异地备份（调用 tools\异地备份.bat）
echo   ------------------------------------------------------------
echo   以管理员身份打开 CMD，复制执行下面这一整行：
echo.
echo   schtasks /Create /TN "YandanOffsiteBackupDaily" /TR "\"%ROOT%\tools\异地备份.bat\" /quiet" /SC DAILY /ST 09:00 /F
echo.
echo   说明：执行前务必先把 异地备份.bat 里的 DEST 改成真实网盘目录；
echo         未改时该脚本会拒绝执行，只打印它将要做的事。/quiet 让计划任务跳过 pause。
echo.
echo   ------------------------------------------------------------
echo   安装后验证 / 卸载
echo   ------------------------------------------------------------
echo   schtasks /Query /TN "YandanUsageGuardDaily"
echo   schtasks /Query /TN "YandanOffsiteBackupDaily"
echo   schtasks /Run    /TN "YandanUsageGuardDaily"
echo   schtasks /Delete /TN "YandanUsageGuardDaily" /F
echo   schtasks /Delete /TN "YandanOffsiteBackupDaily" /F
echo.
echo   ------------------------------------------------------------
echo   不安装计划任务也能手动用：
echo     双击 tools\usage_guard.bat 或命令行运行 python tools\usage_guard.py --snapshot
echo     需要异地备份时双击 tools\异地备份.bat（改好 DEST 后）
echo   ------------------------------------------------------------
echo.
pause

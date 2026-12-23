@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo   燕丹论坛 · 本地 Ollama + DeepSeek-R1 开源模型一键接入
echo ============================================================
if not exist "tools\OllamaSetup.exe" (
  echo [FAIL] 未找到 tools\OllamaSetup.exe，请先放入离线模型包
  pause & exit /b 1
)
if not exist "tools\deepseek-r1-1.5b-Q4_K_M.gguf" (
  echo [FAIL] 未找到 tools\deepseek-r1-1.5b-Q4_K_M.gguf，请先放入离线模型包
  pause & exit /b 1
)
echo [1/4] 安装 Ollama（已安装会自动跳过）...
where ollama >nul 2>&1 || "tools\OllamaSetup.exe" /VERYSILENT
echo [2/4] 等待 Ollama 服务就绪...
:wait
curl -s -m 2 http://127.0.0.1:11434/api/version >nul 2>&1 && goto ready
ping -n 2 127.0.0.1 >nul
goto wait
:ready
echo [3/4] 导入 DeepSeek-R1 1.5B 开源模型...
cd /d "%~dp0tools"
ollama create deepseek-r1-school -f Modelfile
cd /d "%~dp0"
echo [4/4] 一键接入工作台并做真实 RAG 自检...
python 配置AI大模型.py --ollama
pause

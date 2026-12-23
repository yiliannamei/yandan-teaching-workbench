# 本地 Ollama 运行 DeepSeek-R1 开源模型 · 接入小丹真 RAG

> **参赛价值**：零 API Key、零模型调用费、数据 100% 不出校，同时小丹由「离线规则引擎」升级为**本地生成式大模型 RAG**，同时满足教育场景隐私合规与"真智能"两项评审关切。

---

## 一、本机硬件与模型选型

| 项 | 本机实测 | 结论 |
|---|---|---|
| 内存 | 12.7 GB | 1.5B Q4_K_M（约 1.1GB）常驻无压力；8B（约 5.2GB）也能跑但更慢 |
| CPU | 4 逻辑核 | 1.5B 约 15–25 token/s，单题 3–8 秒；8B 约 3–6 token/s，单题 20–60 秒 |
| 显卡 | Intel HD 520 / AMD R5 M330（无 CUDA） | 纯 CPU 推理；**评委现场演示推荐 1.5B**，稳定流畅 |

**选定模型**：`DeepSeek-R1-Distill-Qwen-1.5B-Q4_K_M.gguf`（DeepSeek-R1 官方蒸馏开源权重，GGUF Q4_K_M 量化，ModelScope `bartowski/DeepSeek-R1-Distill-Qwen-1.5B-GGUF`，SHA256 `1741e5b2...838ee2f`）。

## 二、安装与导入（本机已自动准备）

1. 安装包：`tools/OllamaSetup.exe`（v0.11.4，702MB，ModelScope 镜像 SHA256 `33c77669...7964`），静默安装：
   ```bat
   tools\OllamaSetup.exe /VERYSILENT
   ```
   安装后服务默认监听 `http://127.0.0.1:11434`。

2. 权重文件：`tools/deepseek-r1-1.5b-Q4_K_M.gguf`（1,117,320,800 字节，SHA256 已校验）。
   新建 `Modelfile`（放在 `tools/` 目录）：
   ```text
   FROM ./deepseek-r1-1.5b-Q4_K_M.gguf
   TEMPLATE """<｜User｜>{{ .Prompt }}<｜Assistant｜>
   <think>
   </think>
   {{ .Response }}"""
   PARAMETER num_ctx 2048
   PARAMETER temperature 0.3
   PARAMETER stop "<｜end▁of▁sentence｜>"
   SYSTEM "你是燕丹学校助教小丹，只依据提供的校内资料用简洁、亲切的中文回答，不编造事实；资料没有依据时说明需转交老师。"
   ```
   > 说明：这个模板直接关闭 R1 的思维链输出，既保证低配 CPU 的响应速度，也避免向家长/学生展示内部推理。

3. 导入模型：
   ```bat
   ollama create deepseek-r1-school -f tools\Modelfile
   ollama list
   ```

4. 一键接入工作台（自动检测模型、写本机占位密钥、开启 RAG 并自检）：
   ```bat
   python 配置AI大模型.py --ollama
   python 配置AI大模型.py --status
   ```

## 三、接入后的真实链路

```
家长/教师提问
  → 敏感词本地拦截（涉及学生隐私绝不外发）
  → _ai_kb() 检索真实校内知识库（FAQ / 通知 / 作业 / 作息 / 最近 200 帖与话题）
  → 组装【校本资料】+【问题】
  → http://127.0.0.1:11434/v1/chat/completions（deepseek-r1-school，本地 CPU 推理）
  → 过滤 <think> 思维链 → 生成式回答 + 校内出处引用
  → /api/ai/chat 返回 engine=llm、mode=online、model=deepseek-r1-school
```

- **零外部依赖**：不需要 DeepSeek API Key、不需要充值、不需要外网，断网也能答辩。
- **隐私合规**：所有 token 流转都在本机回环地址 `127.0.0.1`，没有任何数据出校，比云端 API 更适合教育场景。
- **降级兜底**：Ollama 未启动或调用异常时自动回到离线规则引擎，论坛不报错。

## 四、评委现场优化建议

- 答辩前先跑一次 `python 配置AI大模型.py --test`，确认 `engine=llm` 与 `cites` 出处数。
- 保持 Ollama 常驻（`keep_alive=10m`），首次提问加载模型约 2–5 秒，之后单题 3–8 秒。
- 若现场机器有独显（≥6GB 显存），可改用 `deepseek-r1:8b`，回答质量更高；`python 配置AI大模型.py --provider ollama --model deepseek-r1:8b` 即可切换。
- 参评当天用 `参评前备份.bat` 再备份一次数据库与附件。

## 五、故障排查

| 现象 | 处理 |
|---|---|
| `--ollama` 提示服务未就绪 | 运行 `ollama serve`，或确认 `http://127.0.0.1:11434/api/version` 有响应 |
| `ollama create` 报模板语法错 | 确认 Modelfile 使用上面的简化模板（不依赖新版 `IsThinkSet` 变量） |
| 回答很慢 | CPU 正常现象；可换更小模型或降低 `num_ctx` 到 1024 |
| 仍显示"规则引擎" | 运行 `python 配置AI大模型.py --probe` 看精确错误；确认 `data/ai_key.txt` 已写入 `ollama-local-no-key` |

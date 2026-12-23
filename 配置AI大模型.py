#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
燕丹教学工作台 · AI 大模型一键配置向导
=====================================================
用途：把外部大模型（OpenAI 兼容接口）接入本地工作台的 AI 助教。
      所有配置走系统自带的 /api/ai/provider 通道，密钥只写本机文件，
      绝不入库、绝不回显、绝不上传。

设计原则（与后端 v27 安全约定一致）：
  · 密钥写入 data/ai_key.txt（仅本机，接口永不回显）
  · base_url / model / enabled / consent 通过管理员 API 写入 kv 表
  · 配置后自动做一次连通性自检；失败则保持原样，绝不影响离线规则引擎
  · 全程可 --dry-run 预览，不落盘

用法：
  python 配置AI大模型.py --provider deepseek --key sk-xxxx
  python 配置AI大模型.py --provider qwen --key sk-xxxx
  python 配置AI大模型.py --provider doubao --key xxxx --endpoint https://ark.cn-beijing.volces.com/api/v3
  python 配置AI大模型.py --provider custom --endpoint https://api.example.com/v1 --model my-model --key xxxx
  python 配置AI大模型.py --ollama          一键接入本机 Ollama 的 DeepSeek-R1 开源模型（零 Key、数据不出校）
  python 配置AI大模型.py --status          查看当前配置状态（不显示密钥明文）
  python 配置AI大模型.py --off             关闭外部模型，回到纯离线规则引擎
  python 配置AI大模型.py --test            仅做一次连通性自检（含真实大模型 RAG 问答）
  python 配置AI大模型.py --probe           直连模型端点做最小探测，输出精确错误原因
  set DEEPSEEK_API_KEY=sk-xxxx && python 配置AI大模型.py --provider deepseek
                                          密钥也可走环境变量，避免出现在命令行历史里

注意：需要先启动 server.py（默认 http://127.0.0.1:5173）。
      管理口令在 data/admin_code.txt。
"""

import argparse
import json
import os
import sys
import urllib.request
import urllib.error

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = (os.environ.get("DATA_DIR") or "").strip() or os.path.join(BASE, "data")
KEY_FILE = os.path.join(DATA_DIR, "ai_key.txt")
CODE_FILE = os.path.join(DATA_DIR, "admin_code.txt")
PORT = os.environ.get("PORT", "5173").strip() or "5173"
API = "http://127.0.0.1:%s/api" % PORT

# 主流 OpenAI 兼容服务商预设（中文场景优先，成本低）
PRESETS = {
    "deepseek": {
        "name": "DeepSeek（深度求索）",
        "base_url": "https://api.deepseek.com/v1",
        "model": "deepseek-chat",
        "note": "中文能力强、价格极低（约 ¥1/百万输入 token），推荐首选",
    },
    "ollama": {
        "name": "本机 Ollama · DeepSeek-R1 开源模型",
        "base_url": "http://127.0.0.1:11434/v1",
        "model": "deepseek-r1-school",
        "note": "零 API Key、零费用、数据完全不出校；本机 CPU 即可运行",
    },
    "qwen": {
        "name": "通义千问（阿里云）",
        "base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "model": "qwen-plus",
        "note": "阿里生态稳定，qwen-turbo 更快更便宜",
    },
    "doubao": {
        "name": "豆包（火山引擎）",
        "base_url": "https://ark.cn-beijing.volces.com/api/v3",
        "model": "doubao-pro-32k",
        "note": "需在控制台创建推理接入点，model 填接入点 ID",
    },
    "kimi": {
        "name": "Kimi（月之暗面）",
        "base_url": "https://api.moonshot.cn/v1",
        "model": "moonshot-v1-8k",
        "note": "长文本能力强，适合长文档问答",
    },
    "openai": {
        "name": "OpenAI",
        "base_url": "https://api.openai.com/v1",
        "model": "gpt-4o-mini",
        "note": "需海外网络；国内教育场景一般不推荐",
    },
}


def _api(path, method="GET", body=None, token=None):
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json; charset=utf-8"}
    if token:
        headers["X-Token"] = token
    req = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=150) as r:
        return json.loads(r.read().decode("utf-8"))


def _admin_token():
    """用管理口令登录，拿 token（口令只在本机读取）。"""
    if not os.path.isfile(CODE_FILE):
        print("  [!] 未找到 data/admin_code.txt，请确认 server.py 已启动过一次")
        return None
    with open(CODE_FILE, encoding="utf-8") as f:
        code = f.read().strip()
    try:
        d = _api("/auth/login", "POST", {"name": "管理员", "pwd": code})
        return d.get("token")
    except Exception as e:
        print("  [!] 管理员登录失败：%s" % e)
        return None


def _mask_key(k):
    k = k or ""
    if len(k) <= 8:
        return "*" * len(k)
    return k[:4] + "*" * (len(k) - 8) + k[-4:]


def _local_key():
    """优先读 data/ai_key.txt，其次读环境变量；密钥只在本机内存里流转。"""
    if os.path.isfile(KEY_FILE):
        with open(KEY_FILE, encoding="utf-8") as f:
            k = f.read().strip()
        if k:
            return k
    return (os.environ.get("DEEPSEEK_API_KEY") or os.environ.get("AI_API_KEY") or "").strip()


def probe_model(base_url, key, model):
    """直连 OpenAI 兼容 /chat/completions 做最小探测，给出精确的失败原因（绝不回显密钥）。"""
    if not (base_url and key and model):
        print("  [!] 探测缺少 base_url / key / model")
        return False
    url = base_url.rstrip("/") + "/chat/completions"
    payload = {"model": model, "max_tokens": 8,
               "messages": [{"role": "user", "content": "ping"}]}
    req = urllib.request.Request(
        url, data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": "Bearer " + key},
        method="POST")
    print("  直连探测：%s  模型：%s  密钥：%s" % (url, model, _mask_key(key)))
    try:
        with urllib.request.urlopen(req, timeout=120 if ":11434" in url else 30) as r:
            d = json.loads(r.read().decode("utf-8"))
        txt = (((d.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
        print("  ✅ 模型端点连通（HTTP 200，返回 %d 字）" % len(txt))
        return True
    except urllib.error.HTTPError as e:
        body = ""
        try:
            body = e.read().decode("utf-8", "replace")[:240]
        except Exception:
            pass
        hint = {
            401: "密钥无效或已删除，请到平台控制台重新复制完整 API Key",
            402: "账户余额不足，请先充值（DeepSeek 需在控制台充值，约 ¥10 起）",
            403: "账号无权限或地区/实名限制，请在平台控制台检查账号状态",
            404: "接口地址或模型名不对，请核对 --endpoint / --model",
            429: "请求过于频繁或额度耗尽，请稍后再试或检查账户限流",
        }.get(e.code, "请核对接口地址、模型名与平台服务状态")
        print("  [FAIL] HTTP %s：%s" % (e.code, hint))
        if body:
            print("  平台返回：%s" % body.replace("\n", " "))
        return False
    except Exception as e:
        print("  [FAIL] 网络/超时：%s" % e)
        print("  提示：检查本机网络、代理设置或防火墙是否拦截 api.deepseek.com")
        return False


def do_probe():
    print("=== 大模型端点直连探测 ===")
    base, model = "", ""
    token = _admin_token()
    if token:
        try:
            p = (_api("/ai/provider", "GET", token=token).get("provider") or {})
            base, model = p.get("base_url") or "", p.get("model") or ""
        except Exception:
            pass
    if not (base and model):
        base = PRESETS["deepseek"]["base_url"]
        model = PRESETS["deepseek"]["model"]
    return probe_model(base, _local_key(), model)


def show_status():
    print("=== 当前 AI 配置状态 ===")
    print("  服务地址：%s" % API)
    key = ""
    if os.path.isfile(KEY_FILE):
        with open(KEY_FILE, encoding="utf-8") as f:
            key = f.read().strip()
    print("  密钥文件：%s（%s）" % (KEY_FILE, "已配置 " + _mask_key(key) if key else "未配置"))
    token = _admin_token()
    if not token:
        print("  模型配置：无法读取（服务未启动或登录失败）")
        return
    try:
        d = _api("/ai/provider", "GET", token=token)
        p = d.get("provider") or {}
        print("  接口地址：%s" % (p.get("base_url") or "（未配置）"))
        print("  模型名称：%s" % (p.get("model") or "（未配置）"))
        print("  已启用：%s" % ("是" if p.get("enabled") else "否"))
        print("  出校授权：%s" % ("已授权" if p.get("consent") else "未授权"))
        print("  AI 就绪：%s" % ("✅ 外部大模型已就绪" if p.get("ready") else "⚠ 未就绪（当前走离线规则引擎）"))
    except Exception as e:
        print("  模型配置读取失败：%s" % e)


def test_connection():
    print("=== AI 连通性自检（真大模型 RAG） ===")
    key = _local_key()
    if not key:
        print("  [!] 未配置密钥，跳过外部模型自检")
        return False
    token = _admin_token()
    if not token:
        return False
    try:
        d = _api("/ai/provider", "GET", token=token)
        p = d.get("provider") or {}
        if not p.get("ready"):
            print("  [!] 配置未就绪（enabled / consent / base_url / model / key 缺一不可），请先用 --provider 完成配置")
            return False
    except Exception as e:
        print("  [!] 读取配置失败：%s" % e)
        return False
    if not probe_model(p.get("base_url"), key, p.get("model")):
        return False
    # 通过真实问答接口验证（校内知识库检索 + 外部模型生成 + 出处引用）
    try:
        d = _api("/ai/chat", "POST", {"question": "学校每天作业多不多？"}, token=token)
        engine = d.get("engine") or "?"
        mode = d.get("mode") or "?"
        model = d.get("model") or "?"
        cites = d.get("cites") or []
        ans = (d.get("answer") or "")[:100]
        print("  引擎：%s / 模式：%s / 模型：%s / 出处：%d 条" % (engine, mode, model, len(cites)))
        print("  回答片段：%s…" % ans)
        if engine == "llm" and mode == "online":
            print("  ✅ 真大模型 RAG 验证通过（生成式回答 + 校内出处引用）")
            return True
        print("  [FAIL] 当前仍是离线规则引擎（外部调用失败已静默降级）")
        print("  排查：先运行 python 配置AI大模型.py --probe 看精确错误；")
        print("        再确认 data/ai_key.txt 已写入且服务端环境变量 AI_API_KEY 未覆盖它")
        return False
    except Exception as e:
        print("  [!] 自检请求失败：%s" % e)
        return False


def turn_off():
    print("=== 关闭外部模型 ===")
    token = _admin_token()
    if not token:
        return
    try:
        d = _api("/ai/provider", "POST", {"enabled": False}, token=token)
        print("  ✅ 已关闭，AI 回到纯离线规则引擎（%s）" % ("成功" if d.get("ok") else d.get("error")))
    except Exception as e:
        print("  [!] 关闭失败：%s" % e)


def setup_ollama():
    """一键接入本机 Ollama 里的 DeepSeek-R1 开源模型：无需 API Key、数据不出校。"""
    print("=== 一键接入本机 Ollama（DeepSeek-R1 开源模型） ===")
    tags_url = "http://127.0.0.1:11434/api/tags"
    try:
        with urllib.request.urlopen(tags_url, timeout=8) as r:
            tags = json.loads(r.read().decode("utf-8"))
        names = [str(m.get("name") or "") for m in (tags.get("models") or [])]
    except Exception as e:
        print("  [FAIL] 本机 Ollama 服务未就绪（http://127.0.0.1:11434）：%s" % e)
        print("  请先启动 Ollama，并确认已导入 deepseek-r1 模型（见 docs/本地Ollama部署DeepSeek开源模型.md）")
        return 1
    if not names:
        print("  [FAIL] Ollama 已启动但尚未安装任何模型")
        return 1
    print("  已安装模型：%s" % ", ".join(names))
    prefer = [n for n in names if "deepseek-r1-school" in n]
    if not prefer:
        prefer = [n for n in names if "deepseek-r1" in n.lower()]
    model = prefer[0] if prefer else names[0]
    print("  选用模型：%s" % model)
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(KEY_FILE, "w", encoding="utf-8") as f:
        f.write("ollama-local-no-key\n")
    try:
        os.chmod(KEY_FILE, 0o600)
    except Exception:
        pass
    print("  [PASS] 已写入本机占位密钥 %s（Ollama 不需要真实 API Key）" % KEY_FILE)
    token = _admin_token()
    if not token:
        print("  [FAIL] 无法获取管理员身份，请确认 server.py 已启动")
        return 1
    body = {"enabled": True, "consent": True,
            "base_url": PRESETS["ollama"]["base_url"], "model": model}
    try:
        d = _api("/ai/provider", "POST", body, token=token)
        print("  配置结果：%s" % ("成功" if d.get("ok") else d.get("error")))
    except Exception as e:
        print("  [FAIL] 配置写入失败：%s" % e)
        return 1
    ok = test_connection()
    print("  ✅ 本地生成式 RAG 已就绪，数据全程不出校" if ok else "  [FAIL] 本地模型自检未通过，请查看上方原因")
    return 0 if ok else 1


def configure(args):
    preset = PRESETS.get(args.provider)
    base_url = args.endpoint or (preset or {}).get("base_url", "")
    model = args.model or (preset or {}).get("model", "")
    name = (preset or {}).get("name", args.provider)

    if not base_url or not model:
        print("  [!] 缺少接口地址或模型名，请用 --endpoint 和 --model 指定")
        return
    if not args.key:
        args.key = (os.environ.get("DEEPSEEK_API_KEY") or os.environ.get("AI_API_KEY") or "").strip()
    if not args.key:
        print("  [!] 缺少密钥，请用 --key 指定，或设置环境变量 DEEPSEEK_API_KEY（避免密钥进入命令行历史）")
        return

    print("=== AI 大模型配置 ===")
    print("  服务商：%s" % name)
    print("  接口地址：%s" % base_url)
    print("  模型：%s" % model)
    print("  密钥：%s" % _mask_key(args.key))
    if args.dry_run:
        print("  [dry-run] 仅预览，不落盘")
        return

    # 1) 写密钥文件（仅本机）
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(KEY_FILE, "w", encoding="utf-8") as f:
        f.write(args.key.strip())
    try:
        os.chmod(KEY_FILE, 0o600)
    except Exception:
        pass
    print("  ✅ 密钥已写入 %s（权限收紧）" % KEY_FILE)

    # 2) 通过管理员 API 写配置（enabled + consent + base_url + model）
    token = _admin_token()
    if not token:
        print("  [!] 无法获取管理员身份，配置未完成（密钥已写入，可稍后手动在后台配置）")
        return
    body = {
        "enabled": True,
        "consent": True,  # 本地教育场景，管理员显式授权数据出校做 AI 推理
        "base_url": base_url,
        "model": model,
    }
    try:
        d = _api("/ai/provider", "POST", body, token=token)
        p = d.get("provider") or {}
        print("  配置结果：%s" % ("成功" if d.get("ok") else d.get("error")))
        print("  AI 就绪：%s" % ("✅ 是" if p.get("ready") else "⚠ 否"))
    except Exception as e:
        print("  [!] 配置写入失败：%s" % e)
        return

    # 3) 自检
    if not args.no_test:
        test_connection()
    print("")
    print("完成。提示：")
    print("  · 密钥仅存本机 data/ai_key.txt，接口不回显、不入库")
    print("  · 任意时刻可用 python 配置AI大模型.py --status 查看状态")
    print("  · 外部模型失败会自动降级为离线规则引擎，不影响论坛使用")


def main():
    ap = argparse.ArgumentParser(description="燕丹教学工作台 AI 大模型一键配置")
    ap.add_argument("--provider", choices=list(PRESETS.keys()) + ["custom"],
                    help="服务商预设：%s" % ", ".join(PRESETS.keys()))
    ap.add_argument("--key", help="API 密钥")
    ap.add_argument("--endpoint", help="自定义接口地址（覆盖预设）")
    ap.add_argument("--model", help="模型名（覆盖预设）")
    ap.add_argument("--status", action="store_true", help="查看当前配置状态")
    ap.add_argument("--test", action="store_true", help="仅做连通性自检（含真实大模型 RAG 问答）")
    ap.add_argument("--probe", action="store_true", help="直连模型端点做最小探测，输出精确错误原因")
    ap.add_argument("--ollama", action="store_true", help="一键接入本机 Ollama 的 DeepSeek-R1 开源模型（零 Key、数据不出校）")
    ap.add_argument("--off", action="store_true", help="关闭外部模型")
    ap.add_argument("--dry-run", action="store_true", help="仅预览不落盘")
    ap.add_argument("--no-test", action="store_true", help="配置后不自检")
    args = ap.parse_args()

    if args.ollama:
        return setup_ollama()
    elif args.status:
        show_status()
    elif args.probe:
        do_probe()
    elif args.test:
        test_connection()
    elif args.off:
        turn_off()
    elif args.provider:
        configure(args)
    else:
        ap.print_help()
        print("")
        print("预设服务商：")
        for k, v in PRESETS.items():
            print("  %-10s %s — %s" % (k, v["name"], v["note"]))
        print("")
        print("示例：python 配置AI大模型.py --provider deepseek --key sk-xxxx")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n已取消")
        sys.exit(1)

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v27.5 真大模型 RAG 通道验证（OpenAI 兼容 /chat/completions，纯标准库 + 本地模拟端点）。

验证目标：
  1. 管理员显式开启 + 出校授权后，密钥写 data/ai_key.txt 即可走外部模型（无需重启服务）。
  2. /api/ai/chat 走「校内知识库检索 -> 组装上下文 -> 调用 DeepSeek 兼容接口 -> 带出处返回」。
  3. 敏感问题在发往外部模型之前被拦截，不带任何校本资料出校。
  4. 外部模型不可用时静默降级为离线规则引擎，论坛不报错。
  5. 未授权（consent=false）时绝不调用外部模型。

全程使用临时 DATA_DIR / BACKUP_DIR 与随机端口，不触碰真实数据、不消耗真实 token。
"""
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_CODE = "YD-V275RAG"
FAKE_KEY = "sk-v275-local-mock-key"
OK = 0
BAD = 0
CALLS = []


def check(name, cond, extra=""):
    global OK, BAD
    if cond:
        OK += 1
        print("  [PASS] %s" % name + ((" · " + str(extra)) if extra else ""))
    else:
        BAD += 1
        print("  [FAIL] %s" % name + ((" · " + str(extra)) if extra else ""))


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


class MockLLM(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(n).decode("utf-8"))
        CALLS.append({"path": self.path, "auth": self.headers.get("Authorization") or "",
                      "body": body})
        if body.get("model") == "fail-model":
            self.send_response(401)
            self.end_headers()
            self.wfile.write(b'{"error":{"message":"invalid api key"}}')
            return
        msgs = body.get("messages") or []
        user = msgs[-1].get("content") if msgs else ""
        if body.get("model") == "deepseek-r1-think":
            answer = "推理片段不应展示</think>\n【干净回答】依据校本资料：小学放学时间见作息表。"
        elif body.get("model") == "deepseek-r1-school":
            answer = "<think>内部推理过程，不应展示给家长</think>\n【本地开源模型生成】依据校本资料整理：" + user[:30].replace("\n", " ")
        else:
            answer = "【模拟大模型生成】依据校本资料为您整理：" + user[:40].replace("\n", " ")
        out = {"choices": [{"message": {"role": "assistant", "content": answer}}],
               "usage": {"prompt_tokens": 120, "completion_tokens": 42}}
        raw = json.dumps(out, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)


def api(base, path, method="GET", body=None, token=None):
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    hs = {"Content-Type": "application/json; charset=utf-8"}
    if token:
        hs["X-Token"] = token
    req = urllib.request.Request(base + path, data=data, headers=hs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read().decode("utf-8")), r.status
    except urllib.error.HTTPError as e:
        return json.loads(e.read().decode("utf-8")), e.code


def wait_up(base, timeout=18):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            d, st = api(base, "/api/ping")
            if st == 200:
                return True
        except Exception:
            pass
        time.sleep(0.25)
    return False


def start_server(port, data_dir, extra_env=None):
    env = os.environ.copy()
    env.update({"PORT": str(port), "DATA_DIR": data_dir, "BACKUP_DIR": os.path.join(data_dir, "bak"),
                "UPLOAD_DIR": os.path.join(data_dir, "files"), "THUMBS_DIR": os.path.join(data_dir, "thumbs"),
                "ADMIN_CODE": ADMIN_CODE})
    if extra_env:
        env.update(extra_env)
    proc = subprocess.Popen([sys.executable, os.path.join(BASE_DIR, "server.py")],
                            cwd=BASE_DIR, env=env, stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL)
    base = "http://127.0.0.1:%d" % port
    if not wait_up(base):
        proc.terminate()
        raise RuntimeError("server failed to start on %d" % port)
    return proc, base


def main():
    global OK, BAD
    print("=== v27.5 真大模型 RAG 通道验证 ===")
    mock = ThreadingHTTPServer(("127.0.0.1", 0), MockLLM)
    threading.Thread(target=mock.serve_forever, daemon=True).start()
    mock_url = "http://127.0.0.1:%d/v1" % mock.server_address[1]

    tmp = tempfile.mkdtemp(prefix="v275rag_")
    data_dir = os.path.join(tmp, "data")
    os.makedirs(data_dir, exist_ok=True)
    # 密钥只写本机文件，不通过环境变量传递，验证 ai_key.txt 通道
    with open(os.path.join(data_dir, "ai_key.txt"), "w", encoding="utf-8") as f:
        f.write(FAKE_KEY)
    env = {"AI_BASE_URL": mock_url, "AI_MODEL": "deepseek-chat"}
    proc, base = start_server(free_port(), data_dir, env)
    try:
        d, st = api(base, "/api/auth/login", "POST", {"name": "管理员", "pwd": ADMIN_CODE})
        token = d.get("token")
        check("管理员登录并获取令牌", st == 200 and bool(token))

        # 未授权时绝不调用外部模型
        CALLS.clear()
        d, st = api(base, "/api/ai/chat", "POST", {"question": "学校每天作业多不多？"}, token=token)
        check("未开启外部模型时走离线规则引擎",
              st == 200 and d.get("engine") == "rules" and not CALLS,
              "engine=%s externalCalls=%d" % (d.get("engine"), len(CALLS)))

        # 开启并授权
        d, st = api(base, "/api/ai/provider", "POST",
                    {"enabled": True, "consent": True, "base_url": mock_url, "model": "deepseek-chat"},
                    token=token)
        check("管理员开启并授权外部模型", st == 200 and d.get("provider", {}).get("ready") is True,
              "ready=%s" % d.get("provider", {}).get("ready"))

        CALLS.clear()
        d, st = api(base, "/api/ai/chat", "POST", {"question": "学校每天作业多不多？"}, token=token)
        ok_engine = st == 200 and d.get("engine") == "llm" and d.get("mode") == "online"
        check("真实调用 DeepSeek 兼容接口生成回答", ok_engine,
              "engine=%s model=%s" % (d.get("engine"), d.get("model")))
        check("回答附带校内知识出处", bool(d.get("cites")), "cites=%d" % len(d.get("cites") or []))
        check("请求携带 Bearer 密钥且组装了校本资料上下文",
              len(CALLS) == 1 and CALLS[0]["auth"] == "Bearer " + FAKE_KEY
              and "【校本资料】" in CALLS[0]["body"]["messages"][-1]["content"]
              and "【问题】" in CALLS[0]["body"]["messages"][-1]["content"],
              "calls=%d" % len(CALLS))
        check("usage 与模型名正确返回",
              d.get("model") == "deepseek-chat" and "模拟大模型生成" in (d.get("answer") or ""))

        # 敏感问题出校前拦截
        CALLS.clear()
        d, st = api(base, "/api/ai/chat", "POST", {"question": "某班学生小明成绩隐私是多少？"}, token=token)
        check("敏感问题本地拦截，不调用外部模型",
              st == 200 and d.get("escalated") is True and not CALLS,
              "escalated=%s externalCalls=%d" % (d.get("escalated"), len(CALLS)))

        # 外部模型失败自动降级
        api(base, "/api/ai/provider", "POST", {"model": "fail-model"}, token=token)
        CALLS.clear()
        d, st = api(base, "/api/ai/chat", "POST", {"question": "学校每天作业多不多？"}, token=token)
        check("外部模型异常时静默降级，论坛不报错",
              st == 200 and bool(d.get("answer")) and d.get("engine") == "rules",
              "engine=%s calls=%d" % (d.get("engine"), len(CALLS)))

        # 本机 Ollama 模式：过滤 <think> 思维链 + 本地推理参数
        api(base, "/api/ai/provider", "POST", {"enabled": True, "consent": True,
            "base_url": mock_url, "model": "deepseek-r1-school"}, token=token)
        CALLS.clear()
        d, st = api(base, "/api/ai/chat", "POST", {"question": "学校每天作业多不多？"}, token=token)
        ans = d.get("answer") or ""
        check("本机 Ollama 生成式 RAG 生效",
              st == 200 and d.get("engine") == "llm" and d.get("model") == "deepseek-r1-school"
              and "本地开源模型生成" in ans,
              "engine=%s model=%s" % (d.get("engine"), d.get("model")))
        check("<think> 思维链不展示给家长/学生",
              "<think>" not in ans.lower() and "内部推理" not in ans)
        check("本机请求带 num_ctx 与 keep_alive 参数",
              len(CALLS) == 1 and CALLS[0]["body"].get("options", {}).get("num_ctx") == 1536
              and CALLS[0]["body"].get("keep_alive") == "30m")
        api(base, "/api/ai/provider", "POST", {"model": "deepseek-r1-think"}, token=token)
        d, st = api(base, "/api/ai/chat", "POST", {"question": "学校每天作业多不多？"}, token=token)
        ans = d.get("answer") or ""
        check("孤立 </think> 也能清理，仅保留干净回答",
              st == 200 and "干净回答" in ans and "推理片段" not in ans and "think>" not in ans,
              ans[:60])
    finally:
        try:
            proc.terminate()
            proc.wait(timeout=8)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass
        mock.shutdown()

    print("\n结果：%d PASS / %d FAIL" % (OK, BAD))
    return 1 if BAD else 0


if __name__ == "__main__":
    sys.exit(main())

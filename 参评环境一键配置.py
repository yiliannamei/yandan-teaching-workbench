#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
燕丹论坛 · 参评环境一键配置与核验（纯标准库）
=============================================
把「DeepSeek 真大模型 RAG + Cloudflare 固定域名 + 参评前整包备份」串成一条命令。
所有密钥只写本机 data/，不入库、不回显、不进交付包。

用法（只需粘贴你自己申请到的凭据）：
  python 参评环境一键配置.py --ollama --cf-token eyJ... --cf-url https://jiaoxue.你的域名
  python 参评环境一键配置.py --deepseek-key sk-xxxxxxxx --cf-token eyJ... --cf-url https://jiaoxue.你的域名

也可分次配置：
  python 参评环境一键配置.py --deepseek-key sk-xxxxxxxx
  python 参评环境一键配置.py --cf-token eyJ... --cf-url https://jiaoxue.你的域名

前置：先启动 python server.py（默认 5173，可用 PORT 或 --port 指定）；
      Cloudflare 面板 Public Hostname 的 Service 端口须与本机 data/port.txt 一致。
"""
import argparse
import os
import subprocess
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = (os.environ.get("DATA_DIR") or "").strip() or os.path.join(BASE, "data")


def run(script, args=(), env=None):
    e = os.environ.copy()
    if env:
        e.update(env)
    p = subprocess.run([sys.executable, os.path.join(BASE, script)] + list(args),
                       cwd=BASE, env=e, text=True, encoding="utf-8", errors="replace")
    return p.returncode


def write_cfg(name, value):
    os.makedirs(DATA_DIR, exist_ok=True)
    path = os.path.join(DATA_DIR, name)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(value.strip() + "\n")
    try:
        os.chmod(path, 0o600)
    except Exception:
        pass
    return path


def main():
    ap = argparse.ArgumentParser(description="燕丹论坛参评环境一键配置与核验")
    ap.add_argument("--deepseek-key", help="DeepSeek API Key（也可设环境变量 DEEPSEEK_API_KEY）")
    ap.add_argument("--cf-token", help="Cloudflare Tunnel token")
    ap.add_argument("--cf-url", help="Cloudflare 固定域名，如 https://jiaoxue.你的域名")
    ap.add_argument("--ollama", action="store_true", help="改用本机 Ollama 的 DeepSeek-R1 开源模型（零 Key、数据不出校）")
    ap.add_argument("--port", type=int, default=0, help="本地服务端口（默认读 PORT 或 5173）")
    ap.add_argument("--backup", action="store_true", help="同时做参评前整包备份")
    args = ap.parse_args()

    port = args.port or int(os.environ.get("PORT") or 5173)
    env = {"PORT": str(port)}
    rc_all = 0
    print("=== 燕丹论坛 · 参评环境一键配置与核验 ===")
    print("  服务端口：%d" % port)

    # 1) 真大模型 RAG（本机 Ollama 或云端 DeepSeek）
    key = args.deepseek_key or (os.environ.get("DEEPSEEK_API_KEY") or "").strip()
    if args.ollama:
        print("\n[1/3] 接入本机 Ollama DeepSeek-R1 开源模型 ...")
        rc = run("配置AI大模型.py", ["--ollama"], env)
        if rc:
            rc_all = 1
    elif key:
        print("\n[1/3] 接入 DeepSeek 云端真大模型 RAG ...")
        rc = run("配置AI大模型.py", ["--provider", "deepseek", "--key", key], env)
        if rc:
            rc_all = 1
    else:
        print("\n[1/3] 未指定 --ollama 或 DeepSeek Key -> 跳过（当前保持离线规则引擎）")

    # 2) Cloudflare 固定域名
    if args.cf_token or args.cf_url:
        print("\n[2/3] 配置 Cloudflare 固定域名 ...")
        if args.cf_token:
            p = write_cfg("cloudflare_token.txt", args.cf_token)
            print("  [PASS] 已写入 %s（%s***%s，不显示完整内容）" % (
                p, args.cf_token[:6], args.cf_token[-4:]))
        if args.cf_url:
            url = args.cf_url.strip()
            if not url.startswith("http"):
                url = "https://" + url
            p = write_cfg("固定地址.txt", url)
            print("  [PASS] 已写入 %s（%s）" % (p, url))
        rc = run("公网访问.py", ["--check"], env)
        if rc:
            rc_all = 1
    else:
        print("\n[2/3] 未提供 Cloudflare 凭据 -> 跳过")

    # 3) 参评前整包备份
    if args.backup:
        print("\n[3/3] 参评前整包备份与校验 ...")
        rc = run("参评前备份.py", (), env)
        if rc:
            rc_all = 1
    else:
        print("\n[3/3] 未加 --backup -> 跳过（参评前建议执行一次）")

    print("\n=== 总结 ===")
    print("  %s" % ("全部步骤完成（详见上方逐项 PASS/FAIL）" if not rc_all else "存在未完成项，请按上方提示补齐"))
    return rc_all


if __name__ == "__main__":
    sys.exit(main())

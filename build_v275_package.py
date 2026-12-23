#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""打 v27.6 参赛交付包：源码 + 工具 + 文档 + 测试（严禁打包任何密钥、数据库与大体积离线模型）。
用法：python build_v275_package.py
产出：上一级目录 / 燕丹论坛-AI增强参赛版-v27.6.zip
离线模型另见 燕丹论坛-本地Ollama离线模型包-v27.6.zip
"""
import os
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(BASE), "燕丹论坛-AI增强参赛版-v27.6.zip")

SKIP_DIRS = {"__pycache__", ".git", ".pytest_cache"}
SKIP_FILES = {"bad.jpg", "bad.exe", "fake.jpg", "test.docx", "test.exe", "ok.png",
              "fresh.docx", "fresh2.docx", "index.html.bak",
              "OllamaSetup.exe", "deepseek-r1-1.5b-Q4_K_M.gguf"}
# 绝不允许进入交付包的敏感/运行态文件
SECRET_NAMES = {"ai_key.txt", "cloudflare_token.txt", "ngrok_token.txt",
                "admin_code.txt", "workbench.db", "workbench.db-wal", "workbench.db-shm",
                "ngrok_domain.txt", "公网地址.txt"}
SECRET_SUFFIX = (".db", ".db-wal", ".db-shm", ".bak", ".gguf", ".chunks", ".part")


def safe(rel):
    fn = os.path.basename(rel).lower()
    if fn in SECRET_NAMES or fn.endswith(SECRET_SUFFIX) or ".chunks" in rel.lower():
        return False
    if fn.startswith(".part_"):
        return False
    return True


def add_tree(z, rel, arc):
    full = os.path.join(BASE, rel)
    if not os.path.exists(full):
        return
    if os.path.isfile(full):
        if safe(rel):
            z.write(full, arc)
        return
    for root, dirs, files in os.walk(full):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in files:
            if f in SKIP_FILES or not safe(f):
                continue
            fp = os.path.join(root, f)
            a = os.path.join(arc, os.path.relpath(fp, full)).replace("\\", "/")
            z.write(fp, a)


def main():
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for f in sorted(os.listdir(BASE)):
            fp = os.path.join(BASE, f)
            if os.path.isfile(fp) and safe(f) and not f.endswith((".pyc", ".log")):
                z.write(fp, f)
        for d in ["css", "js", "assets", "docs", "tests", "data", "backups",
                  ".github", ".devcontainer", "tools", "share_files"]:
            add_tree(z, d, d)
    with zipfile.ZipFile(OUT) as z:
        bad = z.testzip()
        secrets = [n for n in z.namelist() if os.path.basename(n).lower() in SECRET_NAMES]
    print("打包完成：%s（%.1f MB / %d 文件）" % (OUT, os.path.getsize(OUT) / 1048576.0, len(z.namelist())))
    print("完整性：%s  敏感文件：%s" % ("OK" if bad is None else bad, secrets or "无"))
    if bad or secrets:
        raise SystemExit(1)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""打 v26.0 完整包：源码 + 数据库 + 附件 + 备份 + 文档（可本机直接运行）。
用法：python build_v26_package.py
产出：上一级目录 / 燕丹学校-教学工作台-v26.0-完整包.zip
"""
import os, zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(BASE), "燕丹学校-教学工作台-v26.1-完整包.zip")

# 要打包的顶层文件 / 目录（相对 BASE）。排除临时分片、缓存、测试产生的假附件。
SKIP_FILES = {"bad.jpg", "bad.exe", "fake.jpg", "test.docx", "test.exe", "ok.png",
              "fresh.docx", "fresh2.docx"}
SKIP_DIRS = {"__pycache__", ".git"}

def add_tree(z, rel, arc):
    full = os.path.join(BASE, rel)
    if not os.path.exists(full):
        return
    if os.path.isfile(full):
        z.write(full, arc)
        return
    for root, dirs, files in os.walk(full):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in files:
            if f in SKIP_FILES or f.startswith(".part_") or f.endswith(".bak-before-delurl"):
                continue
            fp = os.path.join(root, f)
            a = os.path.join(arc, os.path.relpath(fp, full))
            z.write(fp, a.replace("\\", "/"))

def main():
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        # 核心源码
        for f in ["server.py", "index.html", "app.css", "about.html", "faq.html",
                  "start.bat", "README.md", "发布说明.html", "发布说明.txt",
                  "公网访问.py", "公网访问.bat",
                  "公网访问说明.html", "小丹-v25.0-多模态功能速览.html",
                  "sw.js", "manifest.webmanifest", "icon.svg", "Dockerfile",
                  "Procfile", "render.yaml", "deploy.manifest.json",
                  ".gitignore", ".dockerignore", ".nojekyll"]:
            p = os.path.join(BASE, f)
            if os.path.exists(p):
                z.write(p, f)
        # 目录
        for d in ["css", "js", "assets", "docs", "tests", "data", "backups",
                  ".github", ".devcontainer", "tools", "share_files"]:
            add_tree(z, d, d)
        # 构建脚本
        for f in ["build_v26_package.py", "build_clean_package.py", "build_github_package.py", "build_single.py", "build_github_v26.py"]:
            p = os.path.join(BASE, f)
            if os.path.exists(p):
                z.write(p, f)
    print("打包完成：", OUT, "%.1f MB" % (os.path.getsize(OUT) / 1048576.0))

if __name__ == "__main__":
    main()

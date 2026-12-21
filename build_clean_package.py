#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""打 v26.1 纯净完整包：源码 + 数据库(去除大视频台账与光影条目) + 空 share_files。
用于分发；服务器上的真实数据库与视频文件完全不动。
用法：python build_clean_package.py
产出：上一级目录 / 燕丹学校-教学工作台-v26.1-完整包-纯净版.zip
"""
import os, sqlite3, tempfile, shutil, zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(BASE), "燕丹学校-教学工作台-v26.1-完整包-纯净版.zip")

# 要从纯净包数据库里剔除的大视频记录
VIDEO_ID = "afe2c31db5016"                 # attachments 台账 id
VIDEO_ITEM_KEY = "item_m_mxxb0abjz6za0"    # kv 光影社区条目 key

SKIP_FILES = {"bad.jpg", "bad.exe", "fake.jpg", "test.docx", "test.exe", "ok.png",
              "fresh.docx", "fresh2.docx"}
SKIP_DIRS = {"__pycache__", ".git"}

def make_clean_db(tmpdir):
    """用 sqlite 备份接口取一致副本，剔除视频相关记录，返回副本路径。"""
    src = sqlite3.connect(os.path.join(BASE, "data", "workbench.db"))
    dst_path = os.path.join(tmpdir, "workbench.db")
    dst = sqlite3.connect(dst_path)
    src.backup(dst)
    src.close()
    cur = dst.cursor()
    cur.execute("DELETE FROM attachments WHERE id=?", (VIDEO_ID,))
    cur.execute("DELETE FROM attachment_links WHERE attach_id=?", (VIDEO_ID,))
    cur.execute("DELETE FROM kv WHERE ns='multimedia' AND k=?", (VIDEO_ITEM_KEY,))
    dst.commit()
    n_att = dst.execute("SELECT COUNT(*) FROM attachments").fetchone()[0]
    n_item = dst.execute("SELECT COUNT(*) FROM kv WHERE ns='multimedia' AND k=?", (VIDEO_ITEM_KEY,)).fetchone()[0]
    dst.close()
    print("  纯净库: 附件台账=%d, 视频光影条目=%d" % (n_att, n_item))
    return dst_path

def add_tree(z, full, arc, skip_media=False):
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
            if skip_media and f.lower().endswith((".mp4", ".mkv", ".mov", ".avi", ".webm")):
                continue
            fp = os.path.join(root, f)
            a = os.path.join(arc, os.path.relpath(fp, full))
            z.write(fp, a.replace("\\", "/"))

def main():
    tmpdir = tempfile.mkdtemp(prefix="cleanpkg_")
    try:
        clean_db = make_clean_db(tmpdir)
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
            # 目录（data 用纯净库副本；share_files 剔除视频）
            for d in ["css", "js", "assets", "docs", "tests", "backups",
                      ".github", ".devcontainer", "tools"]:
                add_tree(z, os.path.join(BASE, d), d)
            # data：先写纯净数据库，再写其余小文件
            z.write(clean_db, "data/workbench.db")
            for f in os.listdir(os.path.join(BASE, "data")):
                if f == "workbench.db" or f.startswith("workbench.db-") or f.endswith(".bak-before-delurl"):
                    continue
                p = os.path.join(BASE, "data", f)
                if os.path.isfile(p):
                    z.write(p, "data/" + f)
            # share_files：保留目录结构占位，不含任何视频
            add_tree(z, os.path.join(BASE, "share_files"), "share_files", skip_media=True)
            z.writestr("share_files/.gitkeep", "")
            # 构建脚本
            for f in ["build_v26_package.py", "build_clean_package.py", "build_github_package.py", "build_single.py", "build_github_v26.py"]:
                p = os.path.join(BASE, f)
                if os.path.exists(p):
                    z.write(p, f)
        print("纯净包完成：", OUT, "%.1f MB" % (os.path.getsize(OUT) / 1048576.0))
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)

if __name__ == "__main__":
    main()

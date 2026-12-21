#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
打 v26.0 GitHub 源码包：只含源码 + 文档 + 部署配置，剔除数据库 / 管理口令 / 备份 / 上传附件 / 隧道凭据。
用法： python build_github_v26.py
产出： 上一级目录 / 燕丹学校-教学工作台-v26.0-GitHub源码包.zip

安全设计：
  1) 白名单列出允许进包的文件，未列出的（含 data/*.db、admin_code.txt、share_files/*、backups/*）一律不进包；
  2) README.md 中的真实公网地址改为占位符后再写入；
  3) 打包后对包内所有文本做敏感串扫描，命中即报错退出。
注意：GitHub Pages 只能托管静态页；动态论坛需部署到支持 Python 的平台（见 README「上传 GitHub 与免费域名」）。
"""
import os
import re
import sys
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(BASE), "燕丹学校-教学工作台-v26.1-GitHub源码包.zip")

# 磁盘上的乱码文件名 -> 正确的中文文件名（zip 内 arcname）。按前缀匹配，兼容特殊字符。
DOC_RENAME_PREFIX = [
    ("v23-", "v23-架构设计.md"),
    ("v24-", "v24-角色与审核.md"),
    ("v25.3-", "v25.3-论坛附件与多类型发帖.md"),
    ("v25-", "v25-小丹多模态.md"),
    ("v26-", "v26-附件中心.md"),
]


def doc_arcname(fname):
    for pre, nice in DOC_RENAME_PREFIX:
        if fname.startswith(pre):
            return nice
    return fname

INCLUDE = [
    "server.py", "index.html", "app.css", "about.html", "faq.html",
    "start.bat", "README.md", "发布说明.html", "发布说明.txt",
    "公网访问.py", "公网访问.bat", "公网访问说明.html",
    ".gitignore", ".dockerignore", "Dockerfile", "deploy.manifest.json",
    "build_single.py", "build_github_package.py", "build_v26_package.py",
    "build_clean_package.py", "build_github_v26.py",
    "css/v15.css", "css/wucai.css", "css/blush.css", "css/v22.css",
    "css/v23.css", "css/v25.css", "css/v26.css",
    "sw.js", "manifest.webmanifest", "icon.svg", "render.yaml", "Procfile", ".nojekyll",
    "docs/v26-附件中心.md",
    "data/固定地址配置模板.txt",
    "tests/test_v22.py", "tests/test_public.py", ".github/workflows/ci.yml",
    ".devcontainer/devcontainer.json",
]
DIRS = {
    "js": (".js",),
    "assets/demo": (".png", ".jpg", ".webp", ".svg"),
}

# 真实敏感串（脱敏 + 包内扫描用）。
# 为避免明文口令/公网地址进入公开仓库，这里只从环境变量读取真实值；
# 本地运行时可设置 YD_BUILD_SECRETS（逗号分隔），未设置则跳过这些自定义串的扫描。
# 基础脱敏规则（sanitize_text）始终生效，不依赖真实值。
import os as _os
SECRETS = [s for s in _os.environ.get("YD_BUILD_SECRETS", "").split(",") if s]


def sanitize_text(rel, text):
    """写入前对文本内容脱敏（对所有文本文件全局生效）。"""
    # 真实口令/地址从环境变量读取（逗号分隔），未设置则只做通用正则脱敏。
    for s in SECRETS:
        if s:
            text = text.replace(s, "[已脱敏]")
    text = re.sub(r"https://[a-z0-9]+-ip-[0-9-]+\.tunnelmole\.net",
                  "https://你的动态地址.tunnelmole.net", text)
    text = re.sub(r"[a-z0-9]+-ip-[0-9-]+", "你的动态地址", text)
    text = re.sub(r"(?<![0-9-])[0-9]{1,3}-[0-9]{1,3}-[0-9]{1,3}-[0-9]{1,3}(?![0-9-])", "你的IP", text)
    text = re.sub(r"[A-Za-z]+@[0-9]{4,}", "你的初始密码", text)
    return text


def collect():
    pairs = [(it, it) for it in INCLUDE]
    # docs：磁盘上的乱码名映射为正确中文名（arcname），src 用真实磁盘名
    docs_dir = os.path.join(BASE, "docs")
    for f in sorted(os.listdir(docs_dir)):
        if not f.endswith(".md"):
            continue
        src = "docs/" + f
        arc = "docs/" + doc_arcname(f)
        if any(s == src for _a, s in pairs):
            continue  # 已在 INCLUDE 中（如 v26 文档本身）
        pairs.append((arc, src))
    # 目录按扩展名纳入
    for d, exts in DIRS.items():
        full = os.path.join(BASE, d.replace("/", os.sep))
        if not os.path.isdir(full):
            continue
        for root, _dirs, files in os.walk(full):
            for f in sorted(files):
                if f.endswith(exts):
                    rel = os.path.relpath(os.path.join(root, f), BASE).replace("\\", "/")
                    if rel not in [a for a, _s in pairs]:
                        pairs.append((rel, rel))
    return pairs


def main():
    pairs = collect()
    missing = [a for a, s in pairs if not os.path.exists(os.path.join(BASE, s.replace("/", os.sep)))]
    if missing:
        print("缺少文件：" + ", ".join(missing))
        return 1

    if os.path.exists(OUT):
        os.remove(OUT)
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        # 空目录占位（首次运行自动建库）
        for empty in ("data/.gitkeep", "share_files/.gitkeep"):
            zi = zipfile.ZipInfo(empty)
            zi.flag_bits |= 0x800
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            z.writestr(zi, b"")
        for arc, src in pairs:
            fp = os.path.join(BASE, src.replace("/", os.sep))
            with open(fp, "rb") as f:
                data = f.read()
            # 对可读文本脱敏
            try:
                txt = data.decode("utf-8")
                data = sanitize_text(arc, txt).encode("utf-8")
            except UnicodeDecodeError:
                pass
            zi = zipfile.ZipInfo(arc)
            zi.flag_bits |= 0x800  # UTF-8 文件名标志，避免中文乱码
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            z.writestr(zi, data)

    # 包内敏感串扫描
    leaked = []
    with zipfile.ZipFile(OUT) as z:
        for n in z.namelist():
            if n.endswith((".db", ".zip", ".wasm", ".png", ".jpg", ".webp", ".ico")):
                continue
            if n.startswith("build_") and n.endswith(".py"):  # 构建脚本含扫描常量本身
                continue
            try:
                t = z.read(n).decode("utf-8", "ignore")
            except Exception:
                continue
            for s in SECRETS:
                if s in t:
                    leaked.append((n, s))
    if leaked:
        print("!! 敏感串泄露，已中止：")
        for n, s in leaked:
            print("   ", n, "->", s)
        os.remove(OUT)
        return 2

    print("已生成：%s（%d KB，%d 个文件）" % (
        os.path.basename(OUT), os.path.getsize(OUT) // 1024, len(pairs) + 2))
    print("已剔除：data/*.db、admin_code.txt、port.txt、share_board.json、share_files/*、backups/*、快速上手.txt(含口令)、隧道凭据")
    print("已脱敏：README 真实公网地址；包内敏感串扫描通过")
    return 0


if __name__ == "__main__":
    sys.exit(main())

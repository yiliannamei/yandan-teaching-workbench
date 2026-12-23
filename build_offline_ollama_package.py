#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""打 v27.6 本地 Ollama 离线模型包（与参赛主包分开，便于按需下载）。
包含：OllamaSetup.exe + DeepSeek-R1-1.5B GGUF + Modelfile + 一键部署脚本 + 部署文档。
"""
import hashlib
import os
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(BASE), "燕丹论坛-本地Ollama离线模型包-v27.6.zip")
ITEMS = [
    ("tools/OllamaSetup.exe", "tools/OllamaSetup.exe", "33c77669d022c262900185da71397db04b5997ba307c166598875ebc519c7964"),
    ("tools/deepseek-r1-1.5b-Q4_K_M.gguf", "tools/deepseek-r1-1.5b-Q4_K_M.gguf",
     "1741e5b2d062b07acf048bf0d2c514dadf2a48f94e2b4aa0cfe069af3838ee2f"),
    ("tools/Modelfile", "tools/Modelfile", ""),
    ("部署本地Ollama.bat", "部署本地Ollama.bat", ""),
    ("配置AI大模型.py", "配置AI大模型.py", ""),
    ("docs/本地Ollama部署DeepSeek开源模型.md", "docs/本地Ollama部署DeepSeek开源模型.md", ""),
]


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1024 * 1024), b""):
            h.update(b)
    return h.hexdigest()


def main():
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=4) as z:
        for src, arc, expect in ITEMS:
            fp = os.path.join(BASE, src.replace("/", os.sep))
            if not os.path.isfile(fp):
                raise SystemExit("缺少文件：%s" % fp)
            if expect:
                got = sha256_file(fp)
                if got != expect:
                    raise SystemExit("SHA256 不匹配：%s（%s）" % (src, got))
            z.write(fp, arc)
    with zipfile.ZipFile(OUT) as z:
        bad = z.testzip()
    print("离线模型包完成：%s（%.1f MB / %d 文件）完整性=%s" % (
        OUT, os.path.getsize(OUT) / 1048576.0, len(z.namelist()), "OK" if bad is None else bad))
    if bad:
        raise SystemExit(1)


if __name__ == "__main__":
    main()

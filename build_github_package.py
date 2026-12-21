#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
打一个可以直接推到 GitHub 的源码包（不含数据库、管理口令、备份与上传附件）。
用法： python build_github_package.py
产出： 上一级目录 / 交付 / 燕丹学校-教学工作台-v22.0-GitHub源码包.zip
注意： GitHub Pages 只能托管静态页；动态论坛需部署到支持 Python 的平台（见 README「上传 GitHub 与免费域名」）。
"""
import os
import sys
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(os.path.dirname(BASE), '交付')
OUT = os.path.join(OUT_DIR, '燕丹学校-教学工作台-v22.0-GitHub源码包.zip')

INCLUDE = [
    'server.py', 'index.html', 'app.css', 'about.html', 'faq.html',
    'start.bat', 'README.md', '快速上手.txt',
    '公网访问.py', '公网访问.bat', '公网访问说明.html',
    '.gitignore', '.dockerignore', 'Dockerfile', 'deploy.manifest.json',
    'build_single.py', 'build_github_package.py', 'build_full_package.py',
    'css/v15.css', 'css/wucai.css', 'css/blush.css', 'css/v22.css', 'css/v23.css', 'css/v25.css',
    'sw.js', 'manifest.webmanifest', 'icon.svg', 'render.yaml', 'Procfile', '.nojekyll',
    'docs/v23-架构设计.md', 'docs/v24-角色与审核.md', 'docs/v25-小丹多模态.md', 'docs/v25.3-论坛附件与多类型发帖.md',
    'assets/demo/ocr-demo-worksheet.png', 'assets/demo/ocr-demo-notice.png',
    'js/vendor/tesseract/tesseract.min.js', 'js/vendor/tesseract/worker.min.js',
    'js/vendor/tesseract/tesseract-core-simd-lstm.wasm.js',
    'js/vendor/tesseract/chi_sim.traineddata', 'js/vendor/tesseract/eng.traineddata',
    'tests/test_v22.py', 'tests/test_public.py', '.github/workflows/ci.yml',
    '.devcontainer/devcontainer.json',
]
DIRS = ['js']


def collect():
    items = list(INCLUDE)
    for d in DIRS:
        p = os.path.join(BASE, d)
        for f in sorted(os.listdir(p)):
            if f.endswith('.js'):
                items.append(d + '/' + f)
    return items


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    items = collect()
    missing = [x for x in items if not os.path.exists(os.path.join(BASE, x.replace('/', os.sep)))]
    if missing:
        print('缺少文件：' + ', '.join(missing))
        return 1
    if os.path.exists(OUT):
        os.remove(OUT)
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        # 保证 data/ 与 share_files/ 目录存在但为空（首次运行会自动建库）
        for empty in ('data/.gitkeep', 'share_files/.gitkeep'):
            zi = zipfile.ZipInfo(empty)
            zi.flag_bits |= 0x800
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            z.writestr(zi, b'')
        for it in items:
            zi = zipfile.ZipInfo(it)
            zi.flag_bits |= 0x800
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            with open(os.path.join(BASE, it.replace('/', os.sep)), 'rb') as f:
                z.writestr(zi, f.read())
    print('已生成：%s（%d KB，%d 个文件）' % (os.path.basename(OUT), os.path.getsize(OUT) // 1024, len(items) + 2))
    print('已剔除：data/*.db、data/admin_code.txt、share_files/*、backups/*、单文件演示版.html')
    return 0


if __name__ == '__main__':
    sys.exit(main())

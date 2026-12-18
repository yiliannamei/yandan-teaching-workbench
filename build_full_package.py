#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
打一个「完整包」：所有源码 + 示范数据库 + 管理口令 + 单文件演示版，解压即可运行。
用法： python build_full_package.py
产出： 上一级目录 / 交付 / 燕丹学校-教学工作台-v22.0-完整包.zip
"""
import os
import sys
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(os.path.dirname(BASE), '交付')
OUT = os.path.join(OUT_DIR, '燕丹学校-教学工作台-v22.0-完整包.zip')

SKIP_DIRS = {'.git', '__pycache__', '.lagecli', '.deploy-web', '.verify-tmp', 'share_files', 'backups', 'node_modules', 'tools'}
SKIP_NAMES = {'.DS_Store', 'Thumbs.db', 'port.txt', 'build_full_package.py', 'tunnel.log', '公网地址.txt', 'known_hosts'}
SKIP_SUFFIX = ('.pyc', '.pyo', '.log', '.db-wal', '.db-shm', '.zip', '.exe')


def collect():
    items = []
    for root, dirs, files in os.walk(BASE):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for f in sorted(files):
            if f in SKIP_NAMES or f.endswith(SKIP_SUFFIX):
                continue
            rel = os.path.relpath(os.path.join(root, f), BASE).replace(os.sep, '/')
            items.append(rel)
    return items


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    items = collect()
    need = ['server.py', 'index.html', 'data/workbench.db', 'data/admin_code.txt', '单文件演示版.html']
    missing = [x for x in need if x not in items]
    if missing:
        print('缺少关键文件：' + ', '.join(missing))
        return 1
    if os.path.exists(OUT):
        os.remove(OUT)
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for it in items:
            zi = zipfile.ZipInfo(it)
            zi.flag_bits |= 0x800
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            with open(os.path.join(BASE, it.replace('/', os.sep)), 'rb') as f:
                z.writestr(zi, f.read())
    print('已生成：%s（%d KB，%d 个文件）' % (os.path.basename(OUT), os.path.getsize(OUT) // 1024, len(items)))
    return 0


if __name__ == '__main__':
    sys.exit(main())

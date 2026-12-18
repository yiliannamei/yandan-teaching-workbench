#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把 index.html + app.css + js/*.js 打包成一个纯离线的单文件 HTML。
用法： python build_single.py
产出： 单文件演示版.html（同目录）
特点： 不依赖网络、不依赖本地文件，双击即用；统计脚本会被剔除。
"""
import os
import re
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
ENTRY = os.path.join(BASE, 'index.html')
OUT = os.path.join(BASE, '单文件演示版.html')


def read(p):
    with open(p, 'r', encoding='utf-8') as f:
        return f.read()


def main():
    if not os.path.exists(ENTRY):
        print('找不到 index.html'); return 1

    html = read(ENTRY)

    # 1) 剔除统计脚本（离线版不该有外网请求）
    html = re.sub(r'\s*<script[^>]*workbuddy-analytics[^>]*>\s*</script>', '', html)

    # 1b) v22.0：单文件演示版保持离线，不再把说明页链接改指向公网地址
    #     （about.html / faq.html 与单文件放在同一目录即可点开）

    # 2) 内联 CSS
    def css_repl(m):
        path = os.path.join(BASE, m.group(1))
        if not os.path.exists(path):
            print('缺少样式: ' + m.group(1)); return m.group(0)
        return '<style>\n' + read(path) + '\n</style>'
    html = re.sub(r'<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>', css_repl, html)

    # 3) 内联 JS
    count = {'js': 0, 'miss': 0}

    def js_repl(m):
        path = os.path.join(BASE, m.group(1))
        if not os.path.exists(path):
            count['miss'] += 1
            print('缺少脚本: ' + m.group(1)); return m.group(0)
        code = read(path).replace('</script', '<\\/script')
        count['js'] += 1
        return '<script>\n' + code + '\n</script>'
    html = re.sub(r'<script\s+src="([^"]+)"></script>', js_repl, html)

    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(html)

    size = os.path.getsize(OUT)
    left = re.findall(r'src="[^"]+"', html)
    print('已生成: %s' % os.path.basename(OUT))
    print('  内联脚本 %d 个，缺失 %d 个' % (count['js'], count['miss']))
    print('  体积 %.0f KB' % (size / 1024))
    print('  残留外链: %s' % (', '.join(left) if left else '无'))
    return 0


if __name__ == '__main__':
    sys.exit(main())

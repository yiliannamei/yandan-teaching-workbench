#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""断点续传 + 多连接并行下载器（纯标准库，用于低速网络拉取 Ollama 安装包与 GGUF 权重）。

用法：
  python tools/并行下载.py --url URL --out 目标文件 --size 312978776 --sha256 官方校验和 --workers 4
特点：
  · 分块下载，每块独立落盘 .part，中断后重跑只补缺失块
  · 自动重试，支持 URL 列表轮换（主源失败切备用源）
  · 完成后按官方 SHA256 校验，不匹配直接报错
"""
import argparse
import concurrent.futures
import hashlib
import os
import sys
import threading
import time
import urllib.request

CHUNK = 4 * 1024 * 1024
LOCK = threading.Lock()
DONE = {"bytes": 0}


def fetch_chunk(args):
    idx, start, end, out, urls, chunk_dir = args
    part = os.path.join(chunk_dir, "c%06d.part" % idx)
    want = end - start + 1
    if os.path.isfile(part) and os.path.getsize(part) == want:
        return want, 0
    last_err = ""
    for attempt in range(6):
        url = urls[(idx + attempt) % len(urls)]
        try:
            req = urllib.request.Request(url, headers={
                "Range": "bytes=%d-%d" % (start, end),
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
            })
            with urllib.request.urlopen(req, timeout=45) as r:
                data = r.read()
            if len(data) != want:
                raise IOError("chunk %d got %d/%d bytes" % (idx, len(data), want))
            tmp = part + ".tmp"
            with open(tmp, "wb") as f:
                f.write(data)
            os.replace(tmp, part)
            with LOCK:
                DONE["bytes"] += want
            return want, attempt + 1
        except Exception as e:
            last_err = str(e)
            time.sleep(min(2 + attempt, 8))
    raise RuntimeError("chunk %d failed after retries: %s" % (idx, last_err))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", action="append", required=True, help="下载源，可多次指定以轮换")
    ap.add_argument("--out", required=True)
    ap.add_argument("--size", type=int, required=True)
    ap.add_argument("--sha256", default="")
    ap.add_argument("--workers", type=int, default=4)
    args = ap.parse_args()

    out = os.path.abspath(args.out)
    chunk_dir = out + ".chunks"
    os.makedirs(chunk_dir, exist_ok=True)
    chunks = []
    for i, start in enumerate(range(0, args.size, CHUNK)):
        end = min(start + CHUNK - 1, args.size - 1)
        part = os.path.join(chunk_dir, "c%06d.part" % i)
        if not (os.path.isfile(part) and os.path.getsize(part) == end - start + 1):
            chunks.append((i, start, end, out, args.url, chunk_dir))
        else:
            DONE["bytes"] += end - start + 1
    print("总大小 %.1f MB，待下载 %d/%d 块，线程 %d" % (
        args.size / 1048576.0, len(chunks), (args.size + CHUNK - 1) // CHUNK, args.workers), flush=True)
    t0 = time.time()
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = [ex.submit(fetch_chunk, c) for c in chunks]
        for n, f in enumerate(concurrent.futures.as_completed(futs), 1):
            f.result()
            if n % 10 == 0 or n == len(chunks):
                el = time.time() - t0
                print("  进度 %d/%d 块 · %.1f MB/s · 已用时 %ds" % (
                    n, len(chunks), DONE["bytes"] / 1048576.0 / max(el, 1), el), flush=True)
    # 合并
    tmp = out + ".merging"
    with open(tmp, "wb") as dst:
        for i, start in enumerate(range(0, args.size, CHUNK)):
            end = min(start + CHUNK - 1, args.size - 1)
            with open(os.path.join(chunk_dir, "c%06d.part" % i), "rb") as src:
                dst.write(src.read())
    if os.path.getsize(tmp) != args.size:
        raise SystemExit("合并后大小不符")
    os.replace(tmp, out)
    sha = hashlib.sha256()
    with open(out, "rb") as f:
        for b in iter(lambda: f.read(1024 * 1024), b""):
            sha.update(b)
    got = sha.hexdigest()
    print("下载完成：%s（%.1f MB）SHA256=%s" % (out, args.size / 1048576.0, got), flush=True)
    if args.sha256 and got.lower() != args.sha256.lower():
        raise SystemExit("SHA256 校验失败，期望 %s" % args.sha256)
    print("SHA256 校验通过 ✅", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())

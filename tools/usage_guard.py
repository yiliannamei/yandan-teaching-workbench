#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
燕丹学校 · 教学工作台 —— 公网用量预警 / 运维快照（只读）

作用：
  调用本机后端 GET /api/usage （契约见下），输出本月出站流量与请求数，
  按 ngrok 免费额度（1GB/月、2 万次/月）给出 70% 黄警 / 90% 红警。
  后端尚未就绪 / 未启动 / 报错时，只提示不崩溃，退出码仍为 0，适合每日任务调用。

后端契约（由 python-web 实现）：
  GET http://127.0.0.1:<port>/api/usage
  { "ok": true, "bytes_out": 123456789, "requests": 4321,
    "month": "2026-12", "warn_level": "ok" | "yellow" | "red" }

用法：
  python tools/usage_guard.py                 # 人类可读输出
  python tools/usage_guard.py --json          # 机器可读 JSON（供脚本/监控采集）
  python tools/usage_guard.py --snapshot      # 同时写 data/usage_snapshot.txt
  python tools/usage_guard.py --port 5173     # 指定后端端口（默认读 data/port.txt）
  python tools/usage_guard.py --url http://127.0.0.1:5173/api/usage

安全：不读取、不打印任何 token；只访问本机回环地址；不启动/停止任何服务。
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data")
SNAPSHOT = os.path.join(DATA, "usage_snapshot.txt")

# ngrok 免费版额度（与 data/固定地址配置模板.txt 保持一致）
LIMIT_BYTES = 1024 * 1024 * 1024   # 1 GB / 月 出站
LIMIT_REQ = 20000                  # 2 万次 / 月 HTTP 请求
YELLOW = 0.70
RED = 0.90
VALID_LEVELS = ("ok", "yellow", "red")


def read_port():
    """只读 data/port.txt 的数字端口，绝不读取凭据文件。"""
    try:
        with open(os.path.join(DATA, "port.txt"), "r", encoding="utf-8", errors="replace") as f:
            t = f.read().strip()
        if t.isdigit() and 1 <= int(t) <= 65535:
            return int(t)
    except Exception:
        pass
    return 5173


def level_of(ratio):
    if ratio >= RED:
        return "red"
    if ratio >= YELLOW:
        return "yellow"
    return "ok"


def fetch(url, timeout):
    """返回 (data, None) 或 (None, 错误说明)。"""
    try:
        req = urllib.request.Request(url, headers={"Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = r.read(1024 * 1024)
    except urllib.error.HTTPError as e:
        if e.code in (404, 405):
            return None, "后端还没有 /api/usage 接口（HTTP %s），可能正在并行开发" % e.code
        return None, "后端返回 HTTP %s" % e.code
    except urllib.error.URLError as e:
        return None, "连不上本机后端：%s（本地服务未运行？端口不对？）" % getattr(e, "reason", e)
    except Exception as e:
        return None, "请求失败：%s" % e
    try:
        obj = json.loads(body.decode("utf-8", "replace"))
    except Exception:
        return None, "后端返回内容不是合法 JSON"
    if not isinstance(obj, dict):
        return None, "后端返回结构不是对象"
    if not obj.get("ok"):
        return None, "后端返回 ok=false（接口未就绪或统计不可用）"
    return obj, None


def normalize(obj, url):
    """只取白名单字段，不回显后端原文，避免任何意外信息外泄。"""
    def num(key, default=0):
        try:
            v = float(obj.get(key, default))
            return v if v >= 0 else default
        except Exception:
            return default

    bytes_out = num("bytes_out")
    requests = num("requests")
    month = str(obj.get("month") or datetime.now().strftime("%Y-%m"))[:32]
    ratio_b = bytes_out / LIMIT_BYTES
    ratio_r = requests / LIMIT_REQ
    ratio = max(ratio_b, ratio_r)
    local_level = level_of(ratio)
    backend_level = obj.get("warn_level")
    backend_level = backend_level if backend_level in VALID_LEVELS else ""
    level = backend_level or local_level
    return {
        "ok": True,
        "month": month,
        "bytes_out": int(bytes_out),
        "bytes_out_mb": round(bytes_out / 1024 / 1024, 1),
        "requests": int(requests),
        "limit_bytes": LIMIT_BYTES,
        "limit_requests": LIMIT_REQ,
        "bytes_pct": round(ratio_b * 100, 1),
        "requests_pct": round(ratio_r * 100, 1),
        "warn_level": level,
        "local_level": local_level,
        "backend_level": backend_level,
        "source": url,
        "checked_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }


def human(d):
    lv = {"ok": "正常", "yellow": "黄警（已用 70%）", "red": "红警（已用 90%）"}.get(d["warn_level"], d["warn_level"])
    lines = [
        "",
        "  ============================================================",
        "  燕丹学校 · 教学工作台 —— 本月公网用量（只读）",
        "  ------------------------------------------------------------",
        "  月份        ：%s" % d["month"],
        "  出站流量    ：%.1f MB / 1024 MB（%.1f%%）" % (d["bytes_out_mb"], d["bytes_pct"]),
        "  HTTP 请求   ：%d / %d 次（%.1f%%）" % (d["requests"], d["limit_requests"], d["requests_pct"]),
        "  告警级别    ：%s" % lv,
        "  检查时间    ：%s" % d["checked_at"],
        "  ------------------------------------------------------------",
    ]
    if d["warn_level"] == "yellow":
        lines.append("  建议：暂停公网大附件压测，音视频 / 课件改网盘外链；一周内复查。")
    elif d["warn_level"] == "red":
        lines.append("  建议：立即停止公网大附件上传，仅保留文字与小图；或按文档切换 Cloudflare 命名隧道。")
    else:
        lines.append("  额度充足，保持现有 gzip + ETag/304 省流配置即可。")
    lines.append("  ============================================================")
    return "\n".join(lines)


def write_snapshot(d):
    os.makedirs(DATA, exist_ok=True)
    text = human(d) + "\n"
    with open(SNAPSHOT, "w", encoding="utf-8") as f:
        f.write(text)
    return SNAPSHOT


def skip(err, as_json):
    """后端不可用时：清晰提示 + 退出码 0，不打断每日任务。"""
    msg = "  [跳过] 用量统计暂不可用：%s" % err
    hint = "  后端 /api/usage 由 python-web 并行实现；就绪后本脚本会自动生效。"
    if as_json:
        print(json.dumps({"ok": False, "skipped": True, "error": err,
                          "hint": "backend /api/usage not ready"},
                         ensure_ascii=False))
    else:
        print("")
        print("  ============================================================")
        print("  " + msg)
        print("  " + hint)
        print("  本次不影响线上服务，也不产生任何告警。")
        print("  ============================================================")
    return 0


def main():
    ap = argparse.ArgumentParser(description="燕丹工作台公网用量预警（只读）")
    ap.add_argument("--url", default="", help="直接指定 /api/usage 完整地址（默认本机回环）")
    ap.add_argument("--port", type=int, default=0, help="后端端口（默认读 data/port.txt，缺失则 5173）")
    ap.add_argument("--timeout", type=float, default=3.0, help="请求超时秒数（默认 3）")
    ap.add_argument("--json", action="store_true", help="输出机器可读 JSON")
    ap.add_argument("--snapshot", action="store_true", help="写快照到 data/usage_snapshot.txt")
    args = ap.parse_args()

    port = args.port or read_port()
    url = args.url.strip() or ("http://127.0.0.1:%d/api/usage" % port)
    if not (url.startswith("http://127.0.0.1") or url.startswith("http://localhost")):
        print("  出于安全考虑，本工具只访问本机回环地址；--url 请以 http://127.0.0.1 开头。")
        return 2

    obj, err = fetch(url, args.timeout)
    if err:
        return skip(err, args.json)

    d = normalize(obj, url)
    if args.json:
        print(json.dumps(d, ensure_ascii=False))
    else:
        print(human(d))
        if args.snapshot:
            try:
                p = write_snapshot(d)
                print("  快照已写入：%s" % p)
            except Exception as e:
                print("  快照写入失败（不影响本次输出）：%s" % e)
    if args.snapshot and args.json:
        try:
            write_snapshot(d)
        except Exception:
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main())

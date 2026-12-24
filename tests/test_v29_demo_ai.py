#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v29.0 演示样例开关 + AI 成效口径 + 学科适配回归（纯标准库，隔离 DB / 临时端口）。

验证：
  1. /api/demo/status|seed|clear 权限、幂等与精确回滚（复制真实库快照，核对真实 70 话题零损伤）
  2. /api/ai/usage real 口径与演示样例隔离、/api/ai/eval scope/label
  3. 教育心理/学情诊断不误命中安全 FAQ，敏感词仍转人工
  4. 学科+课型模板无「【语言/知识】」「……」占位符，AI 备课/讲评/评语样例真实落库
"""
import hashlib
import json
import os
import secrets
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_CODE = "YD-V29TEST"
OK = BAD = 0


def check(name, cond, extra=""):
    global OK, BAD
    if cond:
        OK += 1
        print("  [PASS] %s" % name + ((" · " + str(extra)) if extra else ""))
    else:
        BAD += 1
        print("  [FAIL] %s" % name + ((" · " + str(extra)) if extra else ""))


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


def req(base, path, method="GET", body=None, token=None, timeout=40):
    hs = {}
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        hs["Content-Type"] = "application/json"
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + "/api" + path, data=data, headers=hs, method=method)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8"))
        except Exception:
            return e.code, {}


def isolated_admin_hash():
    salt = secrets.token_bytes(16)
    h = hashlib.pbkdf2_hmac("sha256", ADMIN_CODE.encode("utf-8"), salt, 120000)
    return salt.hex() + "$" + h.hex()


def snapshot_real_db(dst):
    """只读打开真实库并做 SQLite 一致性备份，测试库完全在临时目录中；
    测试库管理员口令改为专用测试口令，避免真实凭据进入公开测试代码。"""
    src = os.path.join(BASE_DIR, "data", "workbench.db")
    s = sqlite3.connect("file:" + src.replace("\\", "/") + "?mode=ro", uri=True, timeout=10)
    d = sqlite3.connect(dst)
    with d:
        s.backup(d)
        d.execute("UPDATE users SET pwd=? WHERE name=?", (isolated_admin_hash(), "管理员"))
    d.close()
    s.close()


def start(tmp):
    port = free_port()
    env = dict(os.environ)
    env.update({
        "PORT": str(port), "ADMIN_CODE": ADMIN_CODE,
        "DATA_DIR": os.path.join(tmp, "data"),
        "BACKUP_DIR": os.path.join(tmp, "backups"),
        "UPLOAD_DIR": os.path.join(tmp, "files"),
        "THUMBS_DIR": os.path.join(tmp, "thumbs"),
    })
    p = subprocess.Popen([sys.executable, os.path.join(BASE_DIR, "server.py")],
                         cwd=BASE_DIR, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    base = "http://127.0.0.1:%d" % port
    for _ in range(150):
        try:
            with urllib.request.urlopen(base + "/api/ping", timeout=1) as r:
                if json.loads(r.read().decode("utf-8")).get("ok"):
                    return p, base
        except Exception:
            if p.poll() is not None:
                break
            time.sleep(0.1)
    raise RuntimeError("服务未启动：" + (p.stdout.read(3000).decode("utf-8", "ignore") if p.poll() is not None else "timeout"))


def main():
    tmp = tempfile.mkdtemp(prefix="v29test_")
    proc = None
    try:
        os.makedirs(os.path.join(tmp, "data"), exist_ok=True)
        snapshot_real_db(os.path.join(tmp, "data", "workbench.db"))
        proc, base = start(tmp)
        st, r = req(base, "/auth/login", "POST", {"name": "管理员", "pwd": ADMIN_CODE})
        tok = r.get("token") if st == 200 and r.get("ok") else None
        check("管理员登录成功", bool(tok), st)

        # 归一化隔离副本：snapshot_real_db 复制的是当前生产库，若生产库已按演示口径载入样例
        # （demo.enabled=true），后续「初始 demo.enabled=false」等基线断言会失败；
        # 此处只在 tmp 隔离库上调用 /api/demo/clear，绝不触碰生产库。
        st, st_init = req(base, "/demo/status", token=tok)
        if st == 200 and st_init.get("enabled") is True:
            cs, cleared = req(base, "/demo/clear", "POST", {}, tok)
            if cs != 200 or not cleared.get("ok"):
                raise RuntimeError("隔离副本归一化失败：" + str((cs, cleared)))

        # 1) 权限与初始口径
        check("匿名访问 /api/demo/status 拒绝", req(base, "/demo/status")[0] == 403)
        check("匿名访问 /api/ai/usage 拒绝", req(base, "/ai/usage")[0] == 403)
        check("匿名访问 /api/demo/seed 与 /clear 拒绝",
              req(base, "/demo/seed", "POST", {})[0] == 403
              and req(base, "/demo/clear", "POST", {})[0] == 403)
        st, status0 = req(base, "/demo/status", token=tok)
        check("初始 demo.enabled=false", st == 200 and status0.get("enabled") is False, status0.get("counts"))
        st, usage0 = req(base, "/ai/usage", token=tok)
        check("AI 成效口径 source=real", st == 200 and usage0.get("source") == "real")
        check("AI 真实统计非编造（sessions>0 且 generations>0）",
              usage0["totals"]["sessions"] > 0 and usage0["totals"]["generations"] > 0,
              usage0["totals"])
        check("/api/ai/usage 含 demo 字段", usage0.get("demo", {}).get("enabled") is False)
        check("/api/ai/usage 顶层 byTool 与 totals.byTool 一致（前端契约）",
              usage0.get("byTool") == usage0["totals"].get("byTool"))
        st, ev = req(base, "/ai/eval", token=tok)
        check("eval 增加 scope/label 且保留旧字段",
              st == 200 and ev.get("scope") == "self_test_50" and ev.get("label") == "50题离线规则自测"
              and "hit_rate" in ev and "citation_rate" in ev and "hallucination_rate" in ev and "blocked_rate" in ev)

        # 2) AI 教育心理误命中与学科模板
        st, diag = req(base, "/ai/chat", "POST", {"question": "分析成绩下滑心理原因并做学情诊断"}, tok)
        ans = str(diag.get("answer") or "")
        check("教育心理问题不再误命中安全 FAQ",
              st == 200 and diag.get("intent") == "edu_diagnosis"
              and "faq_safe" not in json.dumps(diag.get("cites"), ensure_ascii=False)
              and "教育心理与学情分析框架" in ans and "复核" in ans,
              diag.get("model"))
        st, sens = req(base, "/ai/chat", "POST", {"question": "孩子抑郁导致成绩下滑怎么办"}, tok)
        check("敏感词仍转人工（安全策略未放宽）",
              st == 200 and sens.get("escalated") is True and sens.get("sensitive") is True)
        st, plan = req(base, "/ai/chat", "POST", {"question": "帮我写一份五年级数学讲评课教案"}, tok)
        ptext = str(plan.get("answer") or "")
        check("学科+课型模板切换且无占位符",
              st == 200 and plan.get("subject") == "数学" and plan.get("lesson_type") == "讲评课"
              and "【语言/知识】" not in ptext and "……" not in ptext and "数学" in ptext,
              plan.get("model"))

        # 3) 载入演示样例
        before = status0["counts"]
        st, seeded = req(base, "/demo/seed", "POST", {}, tok)
        check("载入演示样例成功", st == 200 and seeded.get("ok") and seeded.get("added", {}).get("ai_samples") == 3,
              seeded.get("added"))
        st, status1 = req(base, "/demo/status", token=tok)
        check("状态显示 enabled=true", status1.get("enabled") is True and status1.get("seeded_at"))
        st, seeded2 = req(base, "/demo/seed", "POST", {}, tok)
        check("重复载入幂等", st == 200 and seeded2.get("already") is True)
        st, kv = req(base, "/kv?ns=social", token=tok)
        data = kv.get("data") or {}
        st_g, kv_g = req(base, "/kv?ns=social")
        check("演示区帖访客也可见（前端讨论区可直接展示）",
              st_g == 200 and sum(1 for k in (kv_g.get("data") or {}) if k.startswith("post_demo_seed_v29_")) >= 31)
        demo_posts = [v for k, v in data.items() if k.startswith("post_demo_seed_v29_")]
        demo_cmts = [v for k, v in data.items() if k.startswith("cmt_demo_seed_v29_")]
        real_posts = [v for k, v in data.items() if k.startswith("post_") and not k.startswith("post_demo_seed_v29_")]
        check("演示区帖 >=31 且均带标记", len(demo_posts) >= 31 and all(
            "【演示样例】" in p["title"] and p.get("demo_seed") == 1 and len(p["body"]) >= 80
            for p in demo_posts), len(demo_posts))
        check("演示回帖 >=31 且均带标记", len(demo_cmts) >= 31 and all(
            "【演示样例】" in c[0]["text"] and c[0].get("demo_seed") == 1 for c in demo_cmts), len(demo_cmts))
        zones = set(v.get("zone") for v in real_posts if v.get("zone")) | set(p.get("zone") for p in demo_posts)
        check("45 个讨论区全部有话题", len(zones) == 45, len(zones))
        check("真实 social 话题未损伤", len(real_posts) == before["topics"], len(real_posts))
        polls = [v for k, v in data.items() if k.startswith("pl_")]
        check("3 条投票补齐演示票数", len(polls) == 3 and all(
            any("【演示样例】" in who for who in p.get("votes", {})) for p in polls),
            [len(p.get("votes", {})) for p in polls])
        st, tasks = req(base, "/tasks", token=tok)
        demo_tasks = [t for t in tasks.get("list", []) if t["id"].startswith("demo_seed_v29_")]
        check("任务闭环样例 3 条 + 回执 >=3", len(demo_tasks) == 3 and sum(
            t["receipts"]["total"] for t in demo_tasks) >= 8, [t["receipts"] for t in demo_tasks])
        check("含 1 条逾期 open 任务（驾驶舱逾期卡可见）",
              any(t["status"] == "open" and t["deadline"] < time.strftime("%Y-%m-%d")
                  and "逾期" in t["title"] for t in demo_tasks))
        st, moral = req(base, "/moral/stats", token=tok)
        check("德育活动样例落库", moral["stats"]["total"] == 3)
        st, lessons = req(base, "/ai/lessons", token=tok)
        st2, wuyu = req(base, "/ai/wuyu", token=tok)
        check("AI 备课/讲评样例可见（total>=2）", st == 200 and lessons.get("total", 0) >= 2, lessons.get("total"))
        check("AI 五育评语样例可见（total>=1）", st2 == 200 and wuyu.get("total", 0) >= 1, wuyu.get("total"))
        check("AI 样例含输入/输出/引用出处",
              all(r.get("cites") and r.get("input") and r.get("draft")
                  for r in lessons.get("list", []) + wuyu.get("list", [])))
        st, usage1 = req(base, "/ai/usage", token=tok)
        check("演示样例不计入 AI real 成效口径",
              usage1["totals"] == usage0["totals"] and usage1["demo"]["enabled"] is True,
              usage1["totals"])

        # 4) 一键清除与基线核对
        st, cleared = req(base, "/demo/clear", "POST", {}, tok)
        check("清除成功且基线完全一致",
              st == 200 and cleared.get("ok") and cleared.get("baseline_match") is True
              and cleared.get("counts_after") == before,
              {"before": before, "after": cleared.get("counts_after")})
        st, status2 = req(base, "/demo/status", token=tok)
        check("清除后 enabled=false", status2.get("enabled") is False)
        st, kv2 = req(base, "/kv?ns=social", token=tok)
        d2 = kv2.get("data") or {}
        check("清除后无 demo_seed_v29_ 残留",
              not [k for k in d2 if "demo_seed_v29_" in k] and len([k for k in d2 if k.startswith("post_")]) == before["topics"])
        st, lessons2 = req(base, "/ai/lessons", token=tok)
        st2, wuyu2 = req(base, "/ai/wuyu", token=tok)
        check("清除后 AI 样例库回退到 0", lessons2.get("total") == 0 and wuyu2.get("total") == 0)
        st, cleared2 = req(base, "/demo/clear", "POST", {}, tok)
        check("重复清除安全且幂等", st == 200 and cleared2.get("baseline_match") is True)
        st, usage2 = req(base, "/ai/usage", token=tok)
        check("清除后 AI real 口径仍一致", usage2["totals"] == usage0["totals"])
    finally:
        if proc and proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=6)
            except Exception:
                proc.kill()
        shutil.rmtree(tmp, ignore_errors=True)
    print("\nv29 回归结果：PASS=%d FAIL=%d" % (OK, BAD))
    return 1 if BAD else 0


if __name__ == "__main__":
    sys.exit(main())

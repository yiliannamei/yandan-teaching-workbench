#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
燕丹论坛 · 参评前整包一致性备份与恢复校验（纯标准库）
=====================================================
用法：
  python 参评前备份.py                      自动定位数据库并执行整包备份
  python 参评前备份.py --db 路径/workbench.db
  python 参评前备份.py --out 目标目录/参评前整包备份.zip

输出：backups/full/full-YYYYMMDD-HHMMSS.zip
  · workbench.db           SQLite 一致性快照（sqlite backup API，非直接复制）
  · share_files/*          全部附件（逐文件 sha256 写入 manifest.json）
  · manifest.json          备份时间、文件清单、schemaVer、哈希

安全：默认绝不打包 ai_key.txt / cloudflare_token.txt / admin_code.txt 等密钥。
校验：解压前先做 PRAGMA integrity_check + zip.testzip() + 逐文件 sha256 复核。
"""
import argparse
import hashlib
import json
import os
import shutil
import sqlite3
import sys
import tempfile
import time
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = (os.environ.get("DATA_DIR") or "").strip() or os.path.join(BASE, "data")
_DB_RAW = (os.environ.get("DATABASE_URL") or os.environ.get("DB_PATH") or "").strip()
for _pfx in ("sqlite:///", "file:"):
    if _DB_RAW.startswith(_pfx):
        _DB_RAW = _DB_RAW[len(_pfx):]
_DB_RAW = _DB_RAW.split("?", 1)[0]
DEFAULT_DB = (os.path.join(BASE, _DB_RAW) if _DB_RAW and not os.path.isabs(_DB_RAW)
              else (_DB_RAW or os.path.join(DATA_DIR, "workbench.db")))
BACKUP_DIR = (os.environ.get("BACKUP_DIR") or "").strip() or os.path.join(BASE, "backups")
SHARE_DIR = (os.environ.get("UPLOAD_DIR") or "").strip() or os.path.join(BASE, "share_files")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def locate_db(arg):
    if arg:
        return os.path.abspath(arg)
    if os.path.isfile(DEFAULT_DB):
        return DEFAULT_DB
    # 常见：测试/预览时使用临时 DATA_DIR，允许 --db 指定
    return ""


def main():
    ap = argparse.ArgumentParser(description="燕丹论坛参评前整包备份与校验")
    ap.add_argument("--db", help="workbench.db 绝对路径（默认按 DATA_DIR / DATABASE_URL 自动定位）")
    ap.add_argument("--out", help="另存一份到指定 zip 路径（默认只写 backups/full/）")
    args = ap.parse_args()

    db = locate_db(args.db)
    if not db or not os.path.isfile(db):
        print("[FAIL] 未找到 workbench.db；请用 --db 指定实际数据库路径")
        return 1
    print("=== 参评前整包一致性备份 ===")
    print("  数据库：%s（%.1f KB）" % (db, os.path.getsize(db) / 1024.0))

    out_dir = os.path.join(BACKUP_DIR, "full")
    os.makedirs(out_dir, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    zip_path = os.path.join(out_dir, "full-%s.zip" % stamp)
    tmp_db = os.path.join(tempfile.gettempdir(), "yandan-bak-%s.db" % stamp)

    try:
        # 1) SQLite 一致性快照（在线写入时也不会备到半截事务）
        src = sqlite3.connect(db, timeout=20)
        dst = sqlite3.connect(tmp_db)
        with dst:
            src.backup(dst)
        dst.close()
        src.close()

        # 2) 快照完整性校验
        chk = sqlite3.connect(tmp_db)
        integ = chk.execute("PRAGMA integrity_check").fetchone()[0]
        tables = {}
        for t in ("users", "posts", "comments", "attachments", "audit", "kv"):
            try:
                tables[t] = chk.execute("SELECT count(*) FROM %s" % t).fetchone()[0]
            except Exception:
                pass
        chk.close()
        if integ != "ok":
            print("[FAIL] SQLite 完整性校验未通过：%s" % integ)
            return 1
        print("  [PASS] SQLite 一致性快照 + integrity_check=ok")

        manifest = {"at": time.strftime("%Y-%m-%dT%H:%M:%S"), "db": "workbench.db",
                    "db_sha256": sha256_file(tmp_db), "integrity": integ,
                    "tables": tables, "files": []}
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
            z.write(tmp_db, "workbench.db")
            if os.path.isdir(SHARE_DIR):
                for fn in sorted(os.listdir(SHARE_DIR)):
                    fp = os.path.join(SHARE_DIR, fn)
                    if not os.path.isfile(fp) or fn.startswith(".part_") or fn.startswith("."):
                        continue
                    if fn in ("ai_key.txt", "cloudflare_token.txt", "admin_code.txt", "ngrok_token.txt"):
                        continue
                    sha = sha256_file(fp)
                    manifest["files"].append({"name": fn, "size": os.path.getsize(fp), "sha256": sha})
                    z.write(fp, "share_files/" + fn)
            z.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2))
    finally:
        try:
            os.remove(tmp_db)
        except OSError:
            pass

    # 3) 备份包复核
    with zipfile.ZipFile(zip_path, "r") as z:
        bad = z.testzip()
        names = z.namelist()
        m = json.loads(z.read("manifest.json").decode("utf-8"))
        db_in_zip = z.read("workbench.db")
        ok_db = hashlib.sha256(db_in_zip).hexdigest() == m["db_sha256"]
        ok_files = all(hashlib.sha256(z.read("share_files/" + f["name"])).hexdigest() == f["sha256"]
                       for f in m["files"])
    if bad or not ok_db or not ok_files:
        print("[FAIL] 备份包校验失败：testzip=%s db=%s files=%s" % (bad, ok_db, ok_files))
        return 1
    print("  [PASS] zip 完整性 + 数据库与 %d 个附件 SHA256 全部复核通过" % len(m["files"]))
    print("  数据摘要：%s" % json.dumps(m["tables"], ensure_ascii=False))
    print("  备份文件：%s（%.1f KB）" % (zip_path, os.path.getsize(zip_path) / 1024.0))

    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        shutil.copy2(zip_path, args.out)
        print("  已另存：%s" % args.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())

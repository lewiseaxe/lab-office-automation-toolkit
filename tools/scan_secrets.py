# -*- coding: utf-8 -*-
"""
公開／commit 前的通用掃描：找出可能誤留在程式裡的金鑰、ID、Email、電話。
用法：python tools/scan_secrets.py [資料夾，預設＝專案根目錄]
找到可疑項目時結束代碼為 1，可以接在 git pre-commit hook 裡用。
"""
import os
import re
import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # Windows 終端機預設編碼印不出中文／emoji

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PATTERNS = {
    "Google API key": r"AIza[0-9A-Za-z_-]{20,}",
    "OpenAI / GitHub token": r"sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}",
    "Apps Script 部署 ID": r"AKfyc[A-Za-z0-9_-]{8,}",
    "Google 試算表／雲端硬碟 ID": r"(?<![A-Za-z0-9_-])1[A-Za-z0-9_-]{25,43}(?![A-Za-z0-9_-])",
    "Email": r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",
    "台灣電話": r"(?<!\d)(0[2-8]-?\d{7,8}|09\d{2}-?\d{3}-?\d{3})(?!\d)",
    "身分證字號": r"(?<![A-Za-z0-9])[A-Z][12]\d{8}(?!\d)",
    "本機路徑": r"[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s'\"]+",
    "疑似長 token": r"(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{120,}={0,2}",
}
ALLOW = {
    "you@example.com", "a@x.com", "b@y.com", "smith@xxx.edu", "procurement@company.com",
    "newsletter@example.com", "0912345678",
}
SKIP_EXT = (".jpg", ".jpeg", ".png", ".gif", ".ico", ".pdf", ".mp4", ".wav", ".zip")

hits = 0
for dp, dirs, files in os.walk(ROOT):
    dirs[:] = [d for d in dirs if d not in (".git", "node_modules", "__pycache__")]
    for f in files:
        if f.lower().endswith(SKIP_EXT) or f == os.path.basename(__file__):
            continue
        path = os.path.join(dp, f)
        try:
            text = open(path, encoding="utf-8").read()
        except UnicodeDecodeError:
            continue
        for no, line in enumerate(text.splitlines(), 1):
            if "base64," in line:  # 內嵌圖片
                continue
            for name, pat in PATTERNS.items():
                for m in re.finditer(pat, line):
                    if m.group(0) in ALLOW:
                        continue
                    hits += 1
                    print(f"{os.path.relpath(path, ROOT)}:{no}  [{name}]  {m.group(0)[:60]}")

print(f"\n共 {hits} 筆可疑項目" if hits else "沒有找到可疑項目 ✅")
sys.exit(1 if hits else 0)

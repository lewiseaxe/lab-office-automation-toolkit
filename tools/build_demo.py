# -*- coding: utf-8 -*-
"""
產生可直接在瀏覽器試玩的示範版（放 docs/，GitHub Pages 用）。

示範版和正式版的差別：
- 不連 Google 試算表，資料只存在試玩者自己的瀏覽器
- 排班系統不用登入
- 問題知識庫預先放幾筆虛構紀錄
- 右下角有「示範版」標籤

英文版（docs/en/）：同一份示範版，再用 tools/i18n/*.en.json 對照表在 build 時換成英文
（見 tools/i18n_en.py）。排班邏輯完全不動，只換顯示文字；localStorage 用 demo_en_ 開頭，不和中文版互相干擾。

用法：python tools/build_demo.py
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import i18n_en  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"

BADGE = """
<style>
#demo-badge{position:fixed;right:14px;bottom:14px;z-index:100000;background:#185fa5;color:#fff;font:600 12px/1.5 system-ui,'Noto Sans TC',sans-serif;padding:8px 10px 8px 12px;border-radius:8px;max-width:260px;display:flex;align-items:center;gap:6px}
#demo-badge a{color:#fff;text-decoration:underline;white-space:nowrap}
#demo-badge button{background:transparent;border:0;color:#fff;font:inherit;cursor:pointer;padding:0 2px}
@media (max-width:600px){#demo-badge{right:8px;bottom:8px;font-size:11px;max-width:190px;padding:6px 8px}}
</style>
<div id="demo-badge" role="note">
<span>示範版：資料都是虛構的，不會連到任何外部服務。</span>
<a href="../">回首頁</a>
<button type="button" aria-label="關閉示範版提示" onclick="this.parentNode.style.display='none'">✕</button>
</div>
"""


BADGE_EN = """
<style>
#demo-badge{position:fixed;right:14px;bottom:14px;z-index:100000;background:#185fa5;color:#fff;font:600 12px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;padding:8px 10px 8px 12px;border-radius:8px;max-width:280px;display:flex;align-items:center;gap:6px}
#demo-badge a{color:#fff;text-decoration:underline;white-space:nowrap}
#demo-badge button{background:transparent;border:0;color:#fff;font:inherit;cursor:pointer;padding:0 2px}
@media (max-width:600px){#demo-badge{right:8px;bottom:8px;font-size:11px;max-width:200px;padding:6px 8px}}
</style>
<div id="demo-badge" role="note">
<span>Demo: all data is made up, and nothing connects to outside services.</span>
<a href="../">Back to home</a>
<button type="button" aria-label="Close demo notice" onclick="this.parentNode.style.display='none'">✕</button>
</div>
"""

LANG_CSS = ("<style>.lang-switch{position:fixed;top:12px;right:14px;z-index:100001;background:#fff;color:#185fa5;"
            "border:1px solid #185fa5;border-radius:999px;padding:3px 12px;font:600 13px/1.6 system-ui,-apple-system,"
            "\"Segoe UI\",sans-serif;text-decoration:none}.lang-switch:hover{background:#e6eef6}"
            "@media (max-width:760px){.lang-switch{position:absolute;top:8px;right:8px}}</style>\n")


def to_en_link(slug, pos=""):
    return LANG_CSS + pos + f'<a class="lang-switch" href="../en/{slug}/" hreflang="en" lang="en">English</a>\n'


def to_zh_link(slug, pos=""):
    return LANG_CSS + pos + f'<a class="lang-switch" href="../../{slug}/" hreflang="zh-Hant" lang="zh-Hant">繁體中文</a>\n'


def replace_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        sys.exit(f"[{label}] 找不到唯一的替換點（出現 {n} 次）：{old[:60]}")
    return text.replace(old, new)


def build_scheduler(badge=BADGE, switch=""):
    src = (ROOT / "01-lab-scheduler" / "index.html").read_text(encoding="utf-8")
    t = src
    t = replace_once(t,
        "const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec';",
        "const DEFAULT_GAS_URL = '';  // 示範版：不連後端",
        "排班 GAS")
    t = replace_once(t,
        "let gasUrl = DEFAULT_GAS_URL || localStorage.getItem(GAS_KEY) || '';",
        "let gasUrl = '';  // 示範版：只用瀏覽器本機資料",
        "排班 gasUrl")
    t = replace_once(t,
        "(function checkAuthOnLoad() {",
        "(function checkAuthOnLoad() {\n"
        "  // 示範版：免登入\n"
        "  _loggedIn = true; document.getElementById('login-overlay').style.display = 'none'; return;",
        "排班 登入")
    # 手機用電腦版版面縮小顯示（排班表很寬，硬擠會破版）
    t = replace_once(t,
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
        '<meta name="viewport" content="width=1280">',
        "排班 viewport")
    # 開在這個月
    t = replace_once(t, "    currentYear: 2026,\n    currentMonth: 1, // 1-indexed",
        "    currentYear: new Date().getFullYear(),\n    currentMonth: new Date().getMonth() + 1, // 示範版：開在這個月",
        "排班 月份")
    # 示範版沒有雲端：藏起連線、診斷、載入、備份、登出按鈕，橫幅與提示改成示範說明
    t = replace_once(t, "</head>",
        "<style>/* 示範版：沒有雲端，藏起相關按鈕 */\n"
        "button[onclick=\"diagnoseConn()\"],button[onclick=\"toggleSchedCfg()\"],button[onclick=\"doLogout()\"],"
        "button[onclick=\"reloadCurrentMonthFromSheets()\"],button[onclick=\"openBackupModal()\"],"
        "button[onclick=\"reloadWLFromSheets()\"]{display:none!important}</style>\n</head>",
        "排班 藏按鈕")
    t = replace_once(t,
        "<strong>⚠️ 尚未連線排班試算表</strong> — 目前資料只存在你的瀏覽器，<strong>關閉網頁就會消失</strong>。",
        "<strong>示範版</strong> — 不連雲端，資料只存在這台電腦的瀏覽器（重新整理還在）。真實版會寫進 Google 試算表，大家看同一份。",
        "排班 橫幅")
    t = replace_once(t, "只在本機、未寫入 Google Sheets。",
        "示範版不會寫入雲端（真實版按了會寫進 Google 試算表）。", "排班 草稿提示")
    t = replace_once(t, "async function confirmAndPushSchedule() {",
        "async function confirmAndPushSchedule() {\n"
        "  alert('示範版不會寫入雲端。真實版按這裡，會把排好的班寫進 Google 試算表，並自動產生月曆。'); return;",
        "排班 確認寫入")
    t = replace_once(t, "<title>", "<title>示範版｜", "排班 標題")
    t = replace_once(t, "</body>", badge + switch + "</body>", "排班 標籤")
    return t


SAMPLE_QA = [
    dict(id="demo-1", date="2026-11-03", reporter="小A", issue="PCR 機跑到一半顯示熱蓋溫度錯誤，程式中斷",
         errorCode="E12", severity="一般", cause="熱蓋溫度感測線接頭鬆動",
         solution="關機後重新插緊接頭，跑空白程式確認溫度曲線正常；同時請原廠排定年度校正",
         status="solved", tags=["PCR機", "溫度異常", "已聯絡原廠"], sop_doc=""),
    dict(id="demo-2", date="2026-11-10", reporter="小C", issue="離心機啟動時有明顯異音、機身震動",
         errorCode="", severity="輕微", cause="離心管放置不對稱，轉子不平衡",
         solution="停機後依對角線重新配重；在機台旁貼上配重示意圖",
         status="solved", tags=["離心機", "噪音震動", "已更新SOP"], sop_doc=""),
    dict(id="demo-3", date="2026-11-14", reporter="小B", issue="濃度計測 DNA 純度，260/280 比值連續偏低",
         errorCode="", severity="一般", cause="檢測台面有殘留樣品與棉絮",
         solution="用無塵紙沾超純水擦拭上下檢測面，重新空白校正後複測，數值恢復正常",
         status="solved", tags=["濃度計", "結果異常", "DNA製備"], sop_doc=""),
    dict(id="demo-4", date="2026-11-20", reporter="小D", issue="NGS 上機後數據量比預期少約三成",
         errorCode="", severity="一般", cause="懷疑 library 濃度定量偏差，正在比對兩種定量方法",
         solution="先改用螢光定量複測；確認後再決定是否調整上機濃度",
         status="reviewing", tags=["NGS上機儀", "Library Prep", "結果異常"], sop_doc=""),
    dict(id="demo-5", date="2026-11-25", reporter="小E", issue="定序儀毛細管陣列疑似漏膠，出現警示",
         errorCode="ERR-CAP-07", severity="緊急", cause="毛細管陣列使用次數已接近上限",
         solution="已暫停使用並通報原廠，等待更換零件；期間樣品改排到另一台",
         status="pending", tags=["定序儀", "待零件", "緊急"], sop_doc=""),
    dict(id="demo-6", date="2026-11-28", reporter="小F", issue="同一支移液器吸 10 µL 時體積明顯不準",
         errorCode="", severity="一般", cause="校正到期未送",
         solution="送外部校正；SOP 加上「每季檢查校正標籤」",
         status="solved", tags=["移液器", "校正失效", "已更新SOP"], sop_doc=""),
    dict(id="demo-7", date="2026-12-01", reporter="小A", issue="自動化萃取機開機後卡在自我檢查畫面",
         errorCode="ERR-INIT-03", severity="緊急", cause="",
         solution="",
         status="pending", tags=["萃取儀", "無法啟動"], sop_doc=""),
]


def build_qa(badge=BADGE, switch=""):
    src = (ROOT / "02-lab-qa-knowledge-base" / "index.html").read_text(encoding="utf-8")
    t = src
    t = replace_once(t,
        "const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec';",
        "const DEFAULT_GAS_URL = '';  // 示範版：不連後端",
        "知識庫 GAS")
    t = replace_once(t,
        "gasUrl = DEFAULT_GAS_URL || localStorage.getItem(GAS_KEY) || '';",
        "gasUrl = '';  // 示範版：只用瀏覽器本機資料",
        "知識庫 gasUrl")
    t = replace_once(t,
        "document.getElementById('not-connected-banner').style.display='block';",
        "/* 示範版：不顯示未連線提示 */",
        "知識庫 提示")
    t = replace_once(t,
        "const SK='lab_kb_v3', GAS_KEY='lab_kb_gas_v2';",
        "const SK='lab_kb_demo_v1', GAS_KEY='lab_kb_demo_gas';",
        "知識庫 儲存鍵")
    t = replace_once(t,
        "function defaultRecs(){ return []; }",
        "function defaultRecs(){ return " + json.dumps(SAMPLE_QA, ensure_ascii=False) + "; }",
        "知識庫 示範資料")
    t = replace_once(t,
        "\nboot();\n",
        "\nboot();\n"
        "// 示範版：開在搜尋頁，同步列改成示範說明\n"
        "goTab('search');\n"
        "setSB('ok','示範模式：資料只存在這個瀏覽器');\n"
        "document.getElementById('sb-sync').style.display='none';\n"
        "document.querySelectorAll('.cfg-row,.cfg-hint').forEach(e=>e.style.display='none');\n",
        "知識庫 開頁")
    # 示範版不顯示 NotebookLM 分頁（和介紹影片一致；正式版保留）
    t = replace_once(t,
        '    <button class="tab on" onclick="goTab(&#39;notebook&#39;)">📚 NotebookLM</button>\n',
        "",
        "知識庫 NotebookLM 分頁")
    t = replace_once(t,
        "const idx={search:0,dash:1,records:2,notebook:3,guide:4}[name];",
        "const idx={search:0,dash:1,records:2,guide:3}[name];",
        "知識庫 分頁順序")
    t = replace_once(t, "<title>", "<title>示範版｜", "知識庫 標題")
    t = replace_once(t, "</body>", badge + switch + "</body>", "知識庫 標籤")
    # 示範版沒有 AI：不發外部請求，直接列出最相近的紀錄，字也照實說
    t = replace_once(t, "  try{\n    const resp=await fetch('https://api.anthropic.com/v1/messages',",
        "  try{ throw new Error('demo');  // 示範版：不連外部 AI\n    const resp=await fetch('',", "知識庫 不連AI")
    t = replace_once(t, "src.textContent='本機模式';", "src.textContent='示範版：列出最相近的紀錄（真實版會請 AI 整理）';", "知識庫 來源字")
    t = replace_once(t, "<h2>🤖 AI 智慧搜尋</h2>", "<h2>🔍 智慧搜尋</h2>", "知識庫 標題字")
    t = replace_once(t, "AI 從知識庫找出解決方法</p>", "從知識庫找出以前的解決方法</p>", "知識庫 說明字")
    t = replace_once(t, "🤖 AI 分析結果 <span", "💡 最相近的解法 <span", "知識庫 結果框")
    t = replace_once(t, "'知識庫無相符紀錄，AI 將根據通用知識回答'", "'知識庫還沒有相關紀錄，可以按「＋ 新增紀錄」記下來'", "知識庫 查無")
    t = replace_once(t, "bd.textContent='⏳ AI 分析中...';", "bd.textContent='⏳ 搜尋中...';", "知識庫 搜尋中")
    # 清除後能回到示範資料
    t = replace_once(t,
        "function clearCache(){ if(confirm('確定清除？')){localStorage.removeItem(SK);records=[];saveLocal();renderKBStats();renderList();showT('已清除','warn');} }",
        "function clearCache(){ if(confirm('還原成一開始的示範資料？')){records=defaultRecs();saveLocal();renderKBStats();renderList();showT('已還原示範資料','ok');} }",
        "知識庫 還原")
    t = replace_once(t, "🗑 清除本機快取</button>", "↺ 還原示範資料</button>", "知識庫 還原鈕")
    # 設定頁文字改成示範版說法
    t = replace_once(t, "💡 雙向同步：在網頁新增/編輯/刪除會即時寫入試算表；直接編輯試算表後，網頁每 30 秒會自動拉取最新資料。",
        "💡 示範版只存在你的瀏覽器。真實版連上 Google 試算表後，新增、修改、刪除都會寫回試算表，大家看到同一份。", "知識庫 同步說明")
    t = replace_once(t, "資料同時儲存在瀏覽器本機（localStorage）和 Google Sheets。清除快取後若已連線，下次開啟會自動從 Sheets 重新載入。",
        "示範版的資料只存在這個瀏覽器。按「還原示範資料」會回到一開始的範例紀錄。", "知識庫 儲存說明")
    t = replace_once(t, '>✅ 連線成功！讀取 8 筆紀錄</div>', '></div>', "知識庫 快照殘留")
    return t


I18N = ROOT / "tools" / "i18n"

# 英文版：先換掉語言設定與 localStorage 鍵（demo_en_ 開頭），再套對照表
EN_OVERRIDES = {
    "scheduler": [
        ('<html lang="zh-TW">', '<html lang="en">'),
        ("const SK = 'lab_sched_v1';", "const SK = 'demo_en_lab_sched_v1';"),
        ("const GAS_KEY = 'lab_sched_gas_url';", "const GAS_KEY = 'demo_en_lab_sched_gas_url';"),
        ("localStorage.getItem('lab_onboard_dismissed')", "localStorage.getItem('demo_en_lab_onboard_dismissed')"),
        ("localStorage.setItem('lab_onboard_dismissed', '1')", "localStorage.setItem('demo_en_lab_onboard_dismissed', '1')"),
        # 英文星期縮寫要用斜線隔開（中文「一三五」可以連寫，英文不行）
        ("recurMap[r.expId] = r.weekdays.map(d => DOW[d]).join('');",
         "recurMap[r.expId] = r.weekdays.map(d => DOW[d]).join('/');"),
    ],
    "qa-knowledge-base": [
        ('<html lang="zh-TW">', '<html lang="en">'),
        ("const SK='lab_kb_demo_v1', GAS_KEY='lab_kb_demo_gas';", "const SK='demo_en_lab_kb_v1', GAS_KEY='demo_en_lab_kb_gas';"),
        ("const NB_KEY = 'lab_kb_notebooklm_url';", "const NB_KEY = 'demo_en_lab_kb_nb_url';"),
        # 英文版：0 天顯示 Today；CSV 欄位比對兩邊都轉小寫（英文有大小寫，中文沒有）
        ("`${days||'今'}天前`", "(days ? `${days}d ago` : 'Today')"),
        ("const hdrs=pr(lines[0]).map(h=>h.toLowerCase().trim());",
         "const hdrs=pr(lines[0]).map(h=>{const v=h.toLowerCase().trim();const o=new String(v);"
         "o.includes=x=>v.includes(String(x).toLowerCase());return o;});"),
        # 英文標籤比較長：手機上頂列改成兩行（標題一行、分頁一行），不超出螢幕
        ("@media(max-width:600px){.fr{grid-template-columns:1fr}",
         "@media(max-width:600px){.topbar{height:auto;flex-wrap:wrap;padding:8px 10px;gap:4px}"
         ".topbar .brand{width:100%;font-size:14px;padding-right:90px}.tabs{width:100%;justify-content:space-between;gap:2px}"
         ".tab{font-size:12px;padding:6px 4px;flex:1 1 0;min-width:0;line-height:1.3}.fr{grid-template-columns:1fr}"),
    ],
}


# 語言切換鈕的位置：知識庫右上角已有分頁按鈕，改放在下面那條狀態列的右邊
LANG_POS = {"qa-knowledge-base": "<style>@media (min-width:761px){.lang-switch{top:58px}}</style>\n",
            "scheduler": "<style>.lang-switch{top:60px}</style>\n"}


def build_en(slug, builder, table_name):
    zh = builder(BADGE_EN, to_zh_link(slug, LANG_POS.get(slug, "")))
    table = i18n_en.load_table(I18N / f"{table_name}.en.json")
    return i18n_en.apply(zh, table, EN_OVERRIDES[slug], label=f"EN {slug}")


def write(rel, html):
    out = DOCS / rel / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print("已產生", out.relative_to(ROOT))


def main():
    write("scheduler", build_scheduler(BADGE, to_en_link("scheduler", LANG_POS["scheduler"])))
    write("qa-knowledge-base", build_qa(BADGE, to_en_link("qa-knowledge-base", LANG_POS["qa-knowledge-base"])))
    write("en/scheduler", build_en("scheduler", build_scheduler, "scheduler"))
    write("en/qa-knowledge-base", build_en("qa-knowledge-base", build_qa, "qa"))


if __name__ == "__main__":
    main()

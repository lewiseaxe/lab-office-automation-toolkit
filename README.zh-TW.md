[English](README.md) | **繁體中文**

# 實驗室與業務自動化工具箱

> Lab & sales-ops automation toolkit built on Google Apps Script, Google Sheets and plain HTML.
> 在基因檢測實驗室實際上線使用過的 4 套主打工具（自動排班表、問題筆記本、新聞與研究文章 AI 摘要、名片小幫手），加上 2 個 AI 工作流範例（晨間整理、雲端資料夾整理）。

這些工具的共同目標是**把實驗室與業務每天重複、容易出錯的事交給程式**。它們都不需要自己架伺服器：
資料放在 Google 試算表，後端是 Google Apps Script，前端是單一 HTML 檔，可以放在 Cloudflare Pages 這類免費的靜態網站空間。

## 主打工具（4 套）

照實驗室與業務的實際流程量身打造、團隊每天在用的工具。

| # | 工具 | 解決什麼問題 | 技術 |
|---|---|---|---|
| 01 | [自動排班表](01-lab-scheduler/) | 每月人工排班要 2–3 小時，還要顧及技能等級、儀器容量、實驗前後順序 | 單檔 HTML ＋ Apps Script ＋ Sheets |
| 02 | [問題筆記本](02-lab-qa-knowledge-base/) | 儀器出問題的解法散在個人筆記和對話裡，同樣的問題一再重查 | 單檔 HTML ＋ Apps Script ＋ Sheets ＋ NotebookLM |
| 03 | [新聞與研究文章 AI 摘要](03-knowledge-hub/) | 業務沒時間讀大量文獻與產業新聞，競品與政府標案動態掌握不到 | Apps Script ＋ Gemini API ＋ RSS ＋ Web App |
| 06 | [名片小幫手（LINE 名片辨識）](06-business-card-line-bot/) | 名片散在每個人手機裡，同事離職就斷線，交接找不到人 | Apps Script ＋ LINE Messaging API ＋ Sheets |

## AI 工作流範例（2 個）

這兩件事現在都可以直接交給 AI 助理（例如 Claude）處理。放在這裡的重點不是程式本身，而是**怎麼替 AI 定規則**，以及**什麼時候該用程式、什麼時候該交給 AI**。

| # | 範例 | 解決什麼問題 | 重點 |
|---|---|---|---|
| 04 | [晨間整理](04-morning-admin-briefing/) | 每天早上花很多時間翻信件、對行程、想怎麼回信 | 給 AI 的完整指令與規則：信件怎麼分類、哪些只擬草稿不能自己寄 |
| 05 | [雲端硬碟捷徑管理](05-drive-shortcut-manager/) | 公司雲端資料夾又多又深，檔案難找，搬家怕搬錯 | 程式版讓檔案權限留在自己的 Google 帳號，適合不想把檔案交給 AI 的團隊；一般整理可以直接交給 AI |

每個資料夾裡都有自己的 `README.md`，寫明怎麼安裝、要填哪些設定。

## 線上試玩

6 個工具都有示範版，打開網頁就能用：https://lewiseaxe.github.io/lab-office-automation-toolkit/

示範版放在 `docs/`。自動排班表與問題筆記本由 [`tools/build_demo.py`](tools/build_demo.py) 從正式版產生：不連後端、排班免登入、實驗名稱換成「實驗1」「報告1」等代稱、知識庫預先放了幾筆虛構紀錄，資料只存在試玩者自己的瀏覽器。其他 4 個（新聞與研究文章 AI 摘要、名片小幫手、晨間整理、雲端資料夾整理）需要 LINE、Gmail、AI 或 Google 帳號才能真的運作，示範版是用虛構資料模擬出來的互動畫面。
改過排班或知識庫的正式版之後，重跑一次就會更新這兩個示範版：

```bash
python tools/build_demo.py
```

## 共通安裝概念（Apps Script 類工具）

1. 建一份 Google 試算表 → 選單「擴充功能 → Apps Script」。
2. 把資料夾裡 `apps-script/` 的 `.gs`／`.html` 檔貼進去（檔名照抄）。
3. 程式最上方的 `YOUR_SPREADSHEET_ID`、`YOUR_..._FOLDER_ID` 換成你自己的試算表／資料夾 ID。
   ID 就是網址中 `/d/` 後面那一長串。
4. 金鑰（Gemini API key、LINE token）**一律放在「專案設定 → 指令碼屬性」**，不要寫在程式碼裡。
5. 「部署 → 新增部署作業 → 網頁應用程式」，取得 `/exec` 網址，貼到前端 HTML 的 `DEFAULT_GAS_URL`。

## 關於這份公開版

這是從實際使用中的內部版本整理出來的公開版，已經做過去識別化：

- 公司、院所、醫師、同仁名稱一律改成佔位詞（例如「本公司」「範例醫院A」「小A」「競品A」）
- 實驗、產品、儀器名稱一律換成代稱（例如「實驗1」「報告1」「產品A」「儀器A」），程式裡的內部代號也一起換掉
- 試算表／資料夾 ID、部署網址、Email、電話、帳號一律改成 `YOUR_...` 或範例值
- 真實班表、問題紀錄、名片資料、客戶文宣檔名都沒有收錄
- 自動排班表的前端登入帳密改成 `admin`／`change-me`，**這只是示範用的前端擋門，不是真正的安全機制**

另外有三點要知道：
- 實驗流程的先後順序、資料夾分類的結構有保留，因為工具的邏輯建立在它們上面；但名稱都是代稱，看不出原本是哪些檢測或產品。
- 06 名片小幫手的核心辨識程式（`Code.gs`：名片圖片 → 文字欄位、寫入資料庫）沒有收錄在這裡，只收了 LINE 入口、備註功能、網頁版和圖文選單。
- 03 新聞與研究文章 AI 摘要、05 雲端資料夾整理的關鍵字與 AI 提示詞是範本，標了「換成你自己的」的地方，拿去用之前請改成你的產品與領域。

公開前用 [`tools/scan_secrets.py`](tools/scan_secrets.py) 掃過一次。你改過程式之後也可以自己再跑：

```bash
python tools/scan_secrets.py
```

## 作者與授權

作者：Yu Chuan (Vicky) Wu。以 [MIT License](LICENSE) 授權，可以自由使用、修改、商用，只要保留授權檔裡的作者與授權聲明。

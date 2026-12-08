[English](README.md) | **繁體中文**

# 02 問題筆記本

實驗室成員共用的儀器問題紀錄與查詢網頁：遇到錯誤代碼先搜尋，沒有就新增一筆，下一個人就不用重查。

> 🎬 **先看影片、直接試玩**：點下面的圖看一兩分鐘的介紹影片，或 [打開線上試玩](https://lewiseaxe.github.io/lab-office-automation-toolkit/qa-knowledge-base/)（資料都是虛構的，不用安裝）。
>
> [![介紹影片](../docs/videos/qa-knowledge-base.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/#qa-knowledge-base)

## 解決的問題

儀器出問題的原因與解法原本散在個人筆記和聊天紀錄裡，同樣的錯誤一再重查、重問。

## 功能（5 個頁籤）

- **🔍 智慧搜尋**：全文關鍵字＋標籤篩選，跨欄位標示命中處
- **🚨 待辦總攬**：列出「待處理」「確認中」的問題，自動算等待天數，依等待長短分色，原因未填的會標出
- **📋 問題紀錄**：新增／編輯／刪除；欄位含錯誤代碼、嚴重程度、原因分析、解決方案、標籤、SOP 文件連結、狀態
- **📚 NotebookLM**：直接開啟實驗室的 NotebookLM 筆記本，用 AI 問答查原廠 SOP
- **⚙️ 設定**：使用說明、JSON 匯出備份、清除快取

## 架構

```
index.html（單一檔案，放靜態網站空間）
   ├─ localStorage：本機快取
   ├─ apps-script/Code.gs ⇄ Google 試算表「知識庫」分頁
   └─ NotebookLM（外部連結）
```

## 安裝

1. 建一份 Google 試算表，開 Apps Script，貼上 `apps-script/Code.gs`。
2. 部署成網頁應用程式，複製 `/exec` 網址；用瀏覽器開 `你的網址/exec?action=ping`，看到開頭是 `{"ok":true,"pong":true` 就是通了。
3. `index.html` 裡：
   - `DEFAULT_GAS_URL` 換成你的 `/exec` 網址
   - `YOUR_SPREADSHEET_ID` 換成試算表 ID
   - `YOUR_NOTEBOOK_ID` 換成你的 NotebookLM 筆記本網址裡的 ID
4. 上傳 `index.html` 到靜態網站空間。

## 安全設定（必做）

- **一定要設通行碼**：Apps Script「專案設定 → 指令碼屬性」新增 `ACCESS_CODE`。沒設的話，後端一律拒絕讀寫（`ping` 只回報連得上，不給資料）。同事第一次開網頁會被要求輸入，之後記在自己的瀏覽器。
- **金鑰只放指令碼屬性**，絕不寫進 `index.html`（網頁原始碼任何人都看得到）。
- **網址等同鑰匙**：`/exec` 網址和網頁網址只給同事，不要公開貼出。

公開版已清空畫面上原本的問題紀錄；網頁載入時會從你自己的試算表抓資料。

> 註：網頁裡有一段從瀏覽器直接呼叫 Claude API 的 AI 輔助功能，程式裡沒有放金鑰，所以公開版這個功能不會動。
> 如果要啟用，請改成由 Apps Script 後端代為呼叫，金鑰放在指令碼屬性。不要把金鑰寫進前端 HTML，任何人都看得到。

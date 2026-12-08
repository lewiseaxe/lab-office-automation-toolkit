[English](README.md) | **繁體中文**

# 03 新聞與研究文章 AI 摘要

24 小時自動抓文獻與產業新聞，用 Gemini 摘要成業務看得懂、拿得出口的重點，每週一寄出知識週報。

> 🎬 **先看影片、直接試玩**：點下面的圖看一兩分鐘的介紹影片，或 [打開線上試玩](https://lewiseaxe.github.io/lab-office-automation-toolkit/literature-digest/)（資料都是虛構的，不用安裝）。
>
> [![介紹影片](../docs/videos/literature-digest.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/#literature-digest)

## 解決的問題

業務與行銷要消化大量醫學文獻和市場新聞，人工閱讀摘要很花時間；競品、法規與政府標案動態也難即時掌握。

## 功能

- **雙引擎**：
  - 文獻：把 PDF 丟進雲端硬碟「進件」資料夾 → AI 自動命名、摘要重點數據、整理醫師可能問的問題 → 寫入「文獻新知庫」
  - 新聞：讀試算表「RSS設定」分頁的 RSS 清單（PubMed、期刊、Google News、政府網站）→ 寫入「市場情報站」
- **先過關鍵字閘門再叫 AI**：不相關的新聞直接丟掉，省 AI 配額，也減少雜訊
- **業務對話切入點**：每則新聞附一句可以直接對客戶說的破冰話題
- **防重複**：標題正規化、近似重複判定
- **政府標案雷達**：用 RSS 追蹤標案關鍵字，寫入「政府標案」分頁
- **Web App**：手機可用的搜尋介面，分頁、標籤快篩、一鍵複製
- **知識週報**：每週一自動寄出本週新增的文獻、新聞與標案

## 檔案

| 檔案 | 說明 |
|---|---|
| `apps-script/Code.gs` | 主程式（CONFIG 集中在最上面） |
| `apps-script/WebApp.html` | 搜尋介面 |
| `data/RSS_import.tsv` | 範例 RSS 清單，可整份貼進「RSS設定」分頁 |
| `data/標案RSS_import.tsv` | 範例政府標案 RSS 清單 |
| `docs/` | 安裝與升級、PubMed RSS 建立教學、精選 RSS 清單、標案功能說明 |

## 安裝重點

1. 試算表開 Apps Script，貼上 `Code.gs` 與 `WebApp.html`。
2. `CONFIG` 裡填：`SHEET_ID`、`INBOX_FOLDER_ID`、`PROCESSED_FOLDER_ID`、`NOTIFY_EMAILS`、`WEBAPP_URL`。
3. **申請 Gemini API 金鑰**（第一次才需要，步驟出自 Google 官方說明 https://aistudio.google.com/docs/api-key ，2026-12-06 查證）：
   1. 用 Google 帳號打開 Google AI Studio 的金鑰頁：https://aistudio.google.com/apikey
   2. 第一次使用要先同意服務條款。新使用者會自動建立一個預設專案和一把金鑰。
   3. 沒看到金鑰就按「**Create API key**」建立一把。已經有 Google Cloud 帳號的人不會自動建專案，要先在「Dashboard → Projects → Import projects」匯入專案，再到「API Keys」頁建立。
   4. 複製金鑰，接著做下一步。
   > 金鑰跟密碼一樣：不要貼進程式碼、試算表或 GitHub。外流了就建一把新的、換上去，再停用舊的。免費層有用量限制，專案有時要先驗證才能用免費層；要用付費層才需要設定帳單，以 AI Studio 頁面上寫的為準。
4. **Gemini API 金鑰不要寫進程式**：Apps Script 編輯器左側「專案設定」→「指令碼屬性」→ 新增屬性，名稱 `GEMINI_API_KEY`、值貼金鑰 → 儲存（詳見 `docs/安裝與升級說明.md`）。
5. 重新整理試算表 → 選單「🤖 AI 分析 → ⏰ 初始化排版與排程」。

## 安全設定（必做）

- **金鑰只放「專案設定 → 指令碼屬性」**，絕不寫進程式碼或網頁。
- **部署網頁應用程式時「執行身分」選「我」**，存取權限盡量設「機構內任何人」。這個工具沒有通行碼，靠這兩個設定擋外人；寄週報、開關排程等管理功能只有你本人從選單、編輯器或排程才叫得動。
- **網頁網址等同鑰匙**：只給需要的同事，不要貼到公開的地方。

## 改成你的領域

`Code.gs` 是通用範本：產品線一律用代稱「產品A～產品F」，關鍵字是「產品A關鍵字1」這類佔位字，RSS 範例網址是 `example.com`。
上線前請搜尋「產品A」「競品A」「本公司的產品」「example.com」，換成你自己的產品、關鍵字、競爭對手與 RSS 來源。
要改的地方有四處：`CONFIG.INCLUDE_KEYWORDS`（關鍵字閘門）、`detectProductTag_` / `detectBidTag_`（自動貼產品標籤）、四段 AI 提示詞（`build...Prompt_`）、`data/` 的兩份 RSS 清單。
免費層與付費層的參數對照表在 `CONFIG` 上方。

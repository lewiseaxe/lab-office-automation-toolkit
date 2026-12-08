[English](README.md) | **繁體中文**

# 06 名片小幫手（LINE 名片辨識）

在 LINE 拍名片就自動辨識、存進全公司共用的名片資料庫；同事找人、交接都查得到。

> 🎬 **先看影片、直接試玩**：點下面的圖看一兩分鐘的介紹影片，或 [打開線上試玩](https://lewiseaxe.github.io/lab-office-automation-toolkit/business-card-bot/)（資料都是虛構的，不用安裝）。
>
> [![介紹影片](../docs/videos/business-card-bot.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/#business-card-bot)

**目的：交接不斷線。** 人走了，名片和聯絡紀錄還留在公司。

## 功能

- **LINE 拍照存名片**：單張或一次多張；雙面名片自動合併；已見過的人自動更新，不重複建檔
- **找人**：姓名、公司簡稱、部門、Email 網域、電話、場合、標籤都能搜
- **名片卡片**：打電話、📍 導航（自動整理地址再丟給 Google 地圖）、寄信、存通訊錄、複製資料；樓層房號另列一行
- **場合與標籤**：設定「這次的展會／拜訪」，之後存的名片自動記上；可加標籤分類
- **📝 備註**：任何同事都能註記「已離職」「換公司了」，名字旁直接顯示
- **✏️ 修改資料**：搜尋到之後直接改
- **電腦版網頁**：批次上傳、搜尋、標籤篩選、備註
- **圖文選單**：聊天室下方 6 格按鈕（拍名片、選照片、找人、我存的、標籤、怎麼用）
- **通行碼驗證**：第一次使用要輸入通行碼，避免外人查到名片資料

## 檔案

| 檔案 | 說明 |
|---|---|
| `apps-script/Code.gs` | 辨識主程式：名片圖片 → Gemini 辨識成欄位、比對「是否見過這個人」、存進 Contacts 分頁、搜尋、產生聯絡人卡片（.vcf） |
| `apps-script/appsscript.json` | Apps Script 專案設定（時區、網頁應用程式權限、需要的授權範圍） |
| `apps-script/LINE.gs` | LINE webhook 入口（`doPost`）、指令處理、Flex 卡片 |
| `apps-script/Notes.gs` | 聯絡人備註功能（存在「ContactNotes」分頁） |
| `apps-script/Index.html` | 電腦版網頁 |
| `apps-script/RichMenu.gs` | 用程式建立 LINE 圖文選單（`setupRichMenu()`） |
| `assets/richmenu_2500x1686.jpg` | 圖文選單圖片 |
| `tools/make_richmenu_image.py` | 產生選單圖的小腳本（Pillow） |

> 六個 `.gs`／`.html` 檔要放在**同一個** Apps Script 專案裡才能跑（`LINE.gs` 會呼叫 `Code.gs` 裡的 `ss_()`、`prop_()` 等共用函式）。
> 要看到 `appsscript.json`，先在 Apps Script 的「專案設定」勾選「在編輯器中顯示『appsscript.json』資訊清單檔案」。

## 需要的指令碼屬性

| 名稱 | 說明 |
|---|---|
| `GEMINI_API_KEY` | （必填）Gemini API 金鑰，申請步驟見 [03 的說明](../03-knowledge-hub/README.zh-TW.md) |
| `LINE_CHANNEL_TOKEN` | LINE Messaging API 的 Channel access token（長期） |
| `LINE_WEBHOOK_KEY` | 自訂亂數字串；Webhook 網址寫成 `.../exec?key=這串字串` |
| `ACCESS_CODE` | （一定要設）同事第一次使用要輸入的通行碼；沒設的話網頁一律拒絕讀寫 |
| `RICHMENU_IMAGE_ID` | （用程式建選單才需要）雲端硬碟上選單圖的檔案 ID |
| `DAILY_LIMIT` | （選填，預設 200）每天最多辨識幾張，保護免費額度 |
| `GEMINI_MODEL` | （選填）要用的 Gemini 模型；沒填就用程式裡的預設 |
| `SHEET_ID` | （選填）指令碼不是從試算表裡開的才需要，填試算表 ID |
| `TAGS` | （選填）預設的標籤清單，用頓號或逗號分開 |

`VCF_SECRET` 不用自己填，第一次產生聯絡人卡片時程式會自動建立。

金鑰與通行碼只放在指令碼屬性，不要寫進程式碼，也不要放進教學影片或截圖。

## 安全設定（必做）

- **一定要設 `ACCESS_CODE`**：沒設的話，電腦版網頁一律拒絕讀寫。通行碼只給同事。
- **金鑰（Gemini、LINE）只放指令碼屬性**，絕不寫進程式碼或 `Index.html`。
- **網址等同鑰匙**：網頁網址和含 `key=` 的 Webhook 網址都不要公開貼出。
- `setupRichMenu`／`removeRichMenu` 只有部署者本人在編輯器執行才會動，網頁上的人叫不動。

## 安裝概要

1. 在 LINE Official Account Manager 建官方帳號（服務地區請選對國家），開啟 Messaging API。
2. Apps Script 部署成網頁應用程式，把 `/exec?key=...` 填進 LINE Developers 的 Webhook URL，開啟「使用 Webhook」。
3. 圖文選單二選一：在 OA Manager 手動上傳 `assets/` 的圖片並設定 6 格動作；或照 `RichMenu.gs` 開頭的步驟用程式建立。
4. `Index.html` 裡的 `@your-bot-id` 換成你的官方帳號 ID。

# 安裝與分享指南

本文說明如何安裝此 Skill 以及如何分享給他人。

## 📦 檔案清單

此套件包含 6 個檔案：

```
morning-admin-briefing/
├── SKILL.md          — Skill 核心（含完整提示詞）
├── QUICKSTART.md     — 快速開始指南
├── README.zh-TW.md         — 功能總覽
├── ADVANCED.md       — 進階設定
├── INDEX.md          — 檔案導航
└── INSTALLATION.md   — 本檔案
```

---

## 🚀 安裝步驟（第一次安裝）

### 方式 1：簡潔版（只用 SKILL.md 的提示詞）

**Step 1：** 打開 Claude Code

**Step 2：** 進入 **Settings → Connectors**
- 連接 **Gmail**
- 連接 **Google Calendar**

**Step 3：** 側邊欄點擊 **Scheduled** → **Create New Task**

**Step 4：** 填入以下內容
- **Task ID:** `morning-admin-brief`
- **Description:** 每天早上整理郵件和行程簡報
- **Schedule Type:** Recurring (Cron)
- **Cron Expression:** `0 8 * * *`
- **Prompt:** 打開 `SKILL.md`，複製「## 完整提示詞」段落內 ``` 標記內的所有文字

**Step 5：** 點擊 **Create** → 完成！

### 方式 2：詳細版（先讀說明後安裝）

1. 先讀 `README.zh-TW.md` 瞭解功能（5 分鐘）
2. 再讀 `QUICKSTART.md` 的詳細步驟（10 分鐘）
3. 按照 `QUICKSTART.md` 安裝（10 分鐘）
4. 完成！

---

## 📋 安裝後的驗證

安裝完成後，建議執行一次測試：

1. 側邊欄 **Scheduled**，找到 **morning-admin-brief**
2. 點擊 **⋮** → **Run Now**
3. 稍等 30 秒～2 分鐘
4. ✅ 簡報產出，代表安裝成功

---

## 🎁 分享給他人

### 方式 1：分享整個資料夾（推薦）

**Step 1：** 壓縮整個 `morning-admin-briefing/` 資料夾
```bash
zip -r morning-admin-briefing.zip morning-admin-briefing/
```

**Step 2：** 通過郵件、雲端、USB 等方式分享 ZIP 檔案

**Step 3：** 對方收到後，解壓縮並按 `QUICKSTART.md` 安裝

### 方式 2：分享核心提示詞（給熟悉 Claude 的人）

若對方已熟悉 Claude Code 和排程任務，直接分享 `SKILL.md` 內的「## 完整提示詞」段落。對方可以直接複製貼到排程任務，5 分鐘內完成。

### 方式 3：逐個分享文件（透過雲端）

1. 上傳所有 `.md` 檔案到 Google Drive / Dropbox / OneDrive
2. 分享連結給對方
3. 對方下載後按 `QUICKSTART.md` 安裝

### 方式 4：複製整段提示詞（給臨時夥伴）

若只是想讓某人試用一次，直接複製 `SKILL.md` 裡的完整提示詞，發給對方。對方在自己的 Claude Code 中新建排程任務並貼上即可。

---

## 🔄 更新和維護

### 我想更新提示詞

若發現簡報效果可以改進，編輯 `SKILL.md` 中的「## 完整提示詞」段落，然後：

1. 複製新的提示詞
2. 進入排程任務的 **Edit**
3. 更新 **Prompt** 欄
4. 點擊 **Save**
5. 下次執行時生效

### 我想分享更新版本

編輯完 `SKILL.md` 後：

1. 重新壓縮 `morning-admin-briefing/` 資料夾
2. 分享新的 ZIP 檔案給對方
3. 對方解壓覆蓋舊檔案即可

---

## 📱 在不同設備上使用

### 在個人電腦和筆記本上使用同一個帳號

若你在不同設備上都要使用此 Skill：

1. 在每台設備上都安裝一次（連接 Gmail + Google Calendar）
2. 各個排程任務會獨立運行，不會互相影響
3. 所有設備讀取同一個 Gmail 帳號，所以簡報內容會一致

### 在不同 Google 帳號上使用

若要在多個帳號上使用：

1. 先安裝一個帳號版本
2. 複製整個 `morning-admin-briefing/` 資料夾，重新命名為 `morning-admin-briefing-account2/`
3. 在另一個帳號上同樣安裝（會提示連接新帳號的 Gmail）
4. 兩個帳號的簡報會獨立產出

---

## 🐛 排查安裝問題

### 問題 1：「連接器尚未連接」

**原因：** Gmail 或 Google Calendar 沒連接

**解決：**
1. 進入 Claude Code → Settings → Connectors
2. 搜尋 Gmail，點擊 **Connect**
3. 搜尋 Google Calendar，點擊 **Connect**
4. 重新執行排程任務

### 問題 2：第一次執行很慢或卡住

**原因：** 第一次會要求工具授權

**解決：**
1. 等待授權提示出現
2. 核准所有權限
3. 之後就會恢復正常速度

### 問題 3：簡報是空的或很少郵件

**原因：** Skill 只讀最近 24 小時的新信

**解決：**
1. 檢查是否有新郵件（開啟 Gmail 查看）
2. 若沒新信，簡報就會很簡短（正常現象）
3. 若想檢視更久前的郵件，編輯提示詞改為「過去 48 小時」

### 問題 4：郵件分類錯誤

**原因：** AI 有時判斷不完美

**解決：**
1. 手動檢視郵件確認（正常現象，不是 Bug）
2. 若想調整分類標準，見 `ADVANCED.md` 編輯

### 問題 5：Cron 表達式有語法錯誤

**原因：** 時間格式不對

**解決：**
1. 見 `ADVANCED.md` 的「Cron 表達式基礎」表格
2. 確保格式為 `分鐘 小時 日 月 星期`
3. 例如 `0 8 * * *` 是正確的

---

## ✅ 完整檢查清單

安裝前：
- [ ] 有 Claude Code（不是 claude.ai 網頁版）
- [ ] 有 Google 帳號
- [ ] 已下載/複製所有 `.md` 檔案
- [ ] 已讀過 `QUICKSTART.md` 的前 3 步

安裝中：
- [ ] 成功連接 Gmail 連接器
- [ ] 成功連接 Google Calendar 連接器
- [ ] 正確填入排程任務的所有欄位
- [ ] 完整複製了 `SKILL.md` 中的提示詞
- [ ] 點擊了 **Create**

安裝後：
- [ ] 按了 **Run Now** 進行測試
- [ ] 簡報產出（可能為空或簡短，但沒有錯誤訊息）
- [ ] 確認了排程任務已在 **Scheduled** 列表中

---

## 🎓 後續步驟

安裝完成後：

**Step 1：** 隔天早上 8:00 查看簡報
- 檢查格式是否符合預期
- 檢查郵件分類是否準確

**Step 2：** 若想客製化
- 改時間 → `ADVANCED.md` 「改變執行時間」
- 改分類 → `ADVANCED.md` 「改變郵件分類標準」
- 改其他 → `ADVANCED.md` 其他章節

**Step 3：** 若想分享
- 壓縮 `morning-admin-briefing/` 資料夾
- 分享 ZIP 檔案給他人
- 他們按 `QUICKSTART.md` 安裝即可

---

## 📞 常見安裝問題

| Q | A |
|---|---|
| 提示詞要複製多少？ | 複製 `SKILL.md` 中「## 完整提示詞」段落內 ``` 與 ``` 之間的全部文字 |
| Cron 為什麼要改？ | 只有你想改執行時間時才改（預設 8:00 也很好） |
| 為什麼要連接兩個連接器？ | Gmail 讀郵件，Google Calendar 讀行程。都需要。 |
| 可以只用 Gmail 不用 Calendar 嗎？ | 可以。Skill 會自動跳過沒連接的連接器 |
| 提示詞複製貼錯了怎麼辦？ | 進入排程任務 Edit，重新複製正確的提示詞，Save 即可 |
| 第一次為什麼要等這麼久？ | 第一次執行時系統會要求授權工具。之後會變快。 |
| 我可以在手機上用嗎？ | 不行。Claude Code 只有桌面版。 |

---

## 🎉 大功告成！

安裝完成後，你每天早上都會自動收到一份整理好的行政簡報。

**享受節省下來的時間！** ☕📧✅

---

**問題或建議？** 參考 `SKILL.md` 的「常見問題 (FAQ)」或 `ADVANCED.md` 的客製化指南。

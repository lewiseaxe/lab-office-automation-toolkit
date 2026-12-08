// ================================================================
// 知識中心 — Google Apps Script（優化版 v2）
// 更新重點：
//  1) 【降雜訊】新聞在送 AI 前先過「相關性關鍵字閘門」，不相關 / 明顯雜訊直接丟棄，
//     不浪費 AI 配額、也不進試算表。AI 端再做第二層相關性把關。
//  2) 【更好聊】新聞新增「業務對話切入點」欄位——直接給業務一句可用的破冰話題。
//  3) 【更穩】API Key 改存 Script Properties（不寫死在程式碼）、標題正規化防重、
//     設定檢查、可調參數集中在 CONFIG。
//  4) 新聞時間窗 90 天 → 30 天（可調）。
// ================================================================

// ================================================================
// 【方案切換對照表】改下面幾個 CONFIG 值即可，程式其餘不用動
// ----------------------------------------------------------------
//                     免費層(20次/天)   付費全速
//   AI_SLEEP_MS          13000            2000
//   LIT_MAX_PER_FEED         1              12（或 0=不限）
//   NEWS_MAX_PER_FEED        1               4
//   LIT_MIN_SCORE           2（想更嚴改3）    2
//   NEWS_MIN_SCORE          2                2
//   目前＝免費層速度(AI_SLEEP_MS 13000)，但每 feed 量放大到 3（LIT/NEWS_MAX=3）。
//   想更省配額就把兩個 MAX 改回 1；開通 Gemini 付費後，改成右欄數值即可全速跑。
// ================================================================
const CONFIG = {
  // ---- 基本設定（請填）----
  GEMINI_MODEL: 'gemini-3.5-flash',
  MAX_RETRY: 4,
  RETRY_BASE_DELAY: 5000,
  INBOX_FOLDER_ID:     'YOUR_INBOX_FOLDER_ID',
  PROCESSED_FOLDER_ID: 'YOUR_PROCESSED_FOLDER_ID',
  SHEET_ID:            'YOUR_SPREADSHEET_ID',
  SHEET_NAME_PDF:   '文獻新知庫',
  SHEET_NAME_NEWS:  '市場情報站',
  SHEET_NAME_RSS:   'RSS設定',
  SHEET_NAME_BID:   '政府標案',
  NOTIFY_EMAILS: ['you@example.com'],
  WEBAPP_URL: 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec', // 知識中心 Web App 網址（週報連結用）

   // ---- 【新】降雜訊/篩選設定（貼合免費層每天 20 次：每則都先過門檻，把配額花在最相關的）----
  NEWS_DAYS_WINDOW: 30,   // 一般新聞只看幾天內
  POLICY_DAYS_WINDOW: 200, // 政府政策 feed(含 .gov.tw)回看較久：補助/篩檢方案常是幾個月前公告，30 天窗會抓不到
  NEWS_MIN_SCORE:   2,    // 新聞相關性門檻（強詞=2分、弱詞=1分）
  LIT_MIN_SCORE:    3,    // 文獻相關性門檻（目前＝3，較嚴；低於此分＝不夠相關，直接丟、不叫 AI。想放寬收更多文獻改 2）

  // ---- 每 feed 上限（免費層 20 次/天建議設 1；付費全速把 MAX 放大、AI_SLEEP_MS 改 2000）----
  NEWS_MAX_PER_FEED: 3,   // 每個「新聞」feed 每次最多取幾則（免費層省配額建議 1；付費全速 4）
  LIT_MAX_PER_FEED:  3,   // 每個「文獻」feed 每次最多取幾則（免費層省配額建議 1；付費全速 12，或 0=不限）
  LIT_DAYS_WINDOW:   60,  // 文獻回看天數
  AI_SLEEP_MS:       13000, // 免費層：13 秒（每分鐘僅 5 次）；付費全速改 2000
  NEWSLETTER_MAX:     8,  // 產業電子報每次最多處理幾則（去重＋每日排程會把剩下的接續補完）
  NEWSLETTER_NAME:   '產業電子報',                 // 寫進「產品標籤」欄與提示視窗的顯示名稱（可改成你訂的電子報名稱）
  NEWSLETTER_FROM:   'newsletter@example.com',  // 電子報寄件者（讀信箱用；換成你訂閱的電子報寄件地址）
  NEWSLETTER_HOME:   'https://example.com',     // 文章連結抓不到時的備用連結（換成該電子報的首頁）
  NEWSLETTER_SUBJECT: "YOUR_NAME's Topics",   // 「精選報」＝主旨開頭是這個的信(你自訂主題的那封)，整封收(你已篩過)
  NEWSLETTER_BROAD_SUBJECTS: ['Daily News', 'Weekly Digest'],   // 「較雜報」＝這些主旨開頭的信：只挑「標題含相關關鍵字(過門檻)」的文章才叫 AI，其餘丟掉省配額。設 [] 可完全不讀
  NEWSLETTER_DAYS:    3,    // 只讀最近幾天的新信（避開昨天以前尚未篩選的舊信；每天排程自動跑，抓得到當天新的）
  // 電子報標題排除詞（含這些字＝與本公司無關的主題 → 直接丟，不叫 AI）。把這裡換成「跟你無關」的主題字，想更嚴/更鬆就加減字
  NEWSLETTER_EXCLUDE: [
    'excluded topic 1','excluded topic 2','excluded topic 3'
  ],
  // 判斷為「文獻 feed」的網址/名稱特徵（命中即路由進文獻庫）
  LITERATURE_HOST_HINTS: [
    // 預設只認 PubMed 與名稱含「期刊 / journal」的 feed；要加其他期刊，把它的網域片段加進來（例：'your-journal-site.example'）
    'pubmed', '期刊', 'journal'
  ],

  // ---- 【新｜政府標案】bidscan 台灣標案雷達 RSS（結構化、不經 AI、零配額）----
  BID_DAYS_WINDOW: 180,   // 標案回看天數（標案頻率低，窗開寬一點）
  BID_HOST_HINT: 'bidscan.tw',   // 命中此網址＝標案 feed，路由進「政府標案」表、不叫 AI
  // 標案雜訊排除：與你的產品線無關的類別（標題命中即丟）。這是範例，請依實際撈到的雜訊增修
  BID_EXCLUDE_KEYWORDS: [
    // 畜牧/食品/環境/資安/設施
    '牛','豬','雞','鴨','鵝','羊隻','家畜','家禽','水產','漁業','飼料','獸醫','動物','寵物',
    '食品','土壤','水質','農作','植物','菸','菸品','毒品','鑑識','RFID',
    // 社福/照顧/托育/教育（關鍵字模糊比對時容易撈進這類，全部排除）
    '托育','托嬰','親子館','幼兒園','幼稚園','安親','課後','身心障礙','日間照顧','日間作業','長照','長期照顧',
    '兒少','老人','銀髮','失能','營養午餐','供餐','社區作業','庇護','就業服務','日間服務',
    // 實驗室設備耗材（若你賣的是服務而非設備，可排除這類；反之請刪掉這一組）
    '顯微鏡','離心機','冷凍櫃','液態氮','鋼瓶'
  ],

  // ★★ 把這裡換成你自己的產品與關鍵字 ★★
  // 核心主題關鍵字（命中會加分：4 個字元以上＝強詞 2 分、較短＝弱詞 1 分）。每個產品放它的名稱、同義詞、常見縮寫、相關技術詞
  INCLUDE_KEYWORDS: [
    // 產品A
    '產品A','產品A關鍵字1','產品A關鍵字2','產品A關鍵字3',
    // 產品B
    '產品B','產品B關鍵字1','產品B關鍵字2','產品B關鍵字3',
    // 產品C
    '產品C','產品C關鍵字1','產品C關鍵字2','產品C關鍵字3',
    // 產品D
    '產品D','產品D關鍵字1','產品D關鍵字2','產品D關鍵字3',
    // 產品E
    '產品E','產品E關鍵字1','產品E關鍵字2','產品E關鍵字3',
    // 產品F
    '產品F','產品F關鍵字1','產品F關鍵字2','產品F關鍵字3',
    // 通用產業／技術／法規詞（業務有用動態；請依你的產業增減）
    '基因檢測','分子診斷','實驗室自動化','精準醫療','健保給付','法規','政府補助',
    // 競品公司名（讓競品情報能通過相關性閘門）
    '競品A','競品A英文名','競品B','競品B子品牌','競品C','競品D','競品E','競品F',
    // 英文關鍵字（讓英文期刊/PubMed 摘要也能評分，才能篩掉不相關的英文文獻）
    'product a keyword 1','product b keyword 1','product c keyword 1',
    'genetic testing','molecular diagnostics','laboratory automation','precision medicine'
  ],

  // 明顯雜訊關鍵字（命中大幅扣權重，避免財經／娛樂／廣告混入）
  EXCLUDE_KEYWORDS: [
    '股價','股票','漲停','跌停','財報','法說','營收','除息','ETF','加密貨幣','大盤','股市','爆料同學會','盤中','籌碼',
    '徵才','招聘','求職','房地產','建案','購物','折扣','優惠碼','抽獎','命理','星座',
    '藝人','明星','網紅','八卦','偶像','球員','賽事','彩券','詐騙','政黨','立委選舉','娛樂'
  ]
};

// ================================================================
// 【設定／金鑰】API Key 存在「專案設定 → 指令碼屬性」，不寫在程式碼裡
//   首次使用：Apps Script 編輯器左側「專案設定」（齒輪）→「指令碼屬性」→ 新增屬性
//   名稱填 GEMINI_API_KEY、值貼你的金鑰 → 儲存。之後要換金鑰也是在這裡改。
//   ⚠️ 安全：名稱以底線結尾的函式（例如 getApiKey_）網頁上的人無法用 google.script.run 呼叫；
//   金鑰只在伺服器端讀取，絕不回傳給網頁。
// ================================================================
function getApiKey_() {
  const k = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!k) throw new Error('尚未設定 API 金鑰：請到「專案設定 → 指令碼屬性」新增 GEMINI_API_KEY');
  return k;
}

// 【安全】管理功能守門：只允許「試算表選單／編輯器執行／排程觸發器」呼叫，網頁上的人呼叫會被拒絕。
//   依據（Google 官方說明）：
//   - 時間觸發器的事件物件帶 triggerUid（觸發器 ID），不會傳到網頁，外人猜不到。
//   - 網頁應用程式設「執行身分：我」時，網頁訪客的 Session.getActiveUser() 取不到 email（或是別人的 email），
//     不會等於執行者本人；自己從選單或編輯器執行時兩者相同。
//   ⚠️ 部署網頁應用程式時「執行身分」務必選「我」。
function requireAdmin_(evt) {
  if (evt && evt.triggerUid) {
    const uid = String(evt.triggerUid);
    if (ScriptApp.getProjectTriggers().some(t => String(t.getUniqueId()) === uid)) return;
  }
  let active = '', effective = '';
  try { active = Session.getActiveUser().getEmail() || ''; } catch (e) {}
  try { effective = Session.getEffectiveUser().getEmail() || ''; } catch (e) {}
  if (active && active === effective) return;
  throw new Error('這個功能只能從試算表選單、Apps Script 編輯器或排程執行，網頁上不能呼叫。');
}
function assertConfig_() {
  const miss = [];
  if (!CONFIG.SHEET_ID) miss.push('SHEET_ID');
  if (!CONFIG.INBOX_FOLDER_ID) miss.push('INBOX_FOLDER_ID');
  if (!CONFIG.PROCESSED_FOLDER_ID) miss.push('PROCESSED_FOLDER_ID');
  try { getApiKey_(); } catch (e) { miss.push('GEMINI_API_KEY（到「專案設定 → 指令碼屬性」新增）'); }
  if (miss.length) throw new Error('設定不完整，缺少：' + miss.join('、'));
}

// ================================================================
// 【共用】Gemini API 呼叫器：含重試（503/500 指數退避；429 區分每分鐘限流=重試、每日配額=中止）
// ================================================================
function callGeminiWithRetry_(payload) {
  const model = CONFIG.GEMINI_MODEL;
  const apiKey = getApiKey_();
  let lastError = '';
  let quotaExceeded = false;
  for (let attempt = 0; attempt < CONFIG.MAX_RETRY; attempt++) {
    try {
      const res = UrlFetchApp.fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true }
      );
      const code = res.getResponseCode();
      if (code === 200) return { ok: true, text: res.getContentText(), model: model };
      if (code === 429) {
        const body = res.getContentText();
        // 區分「每分鐘速率限制」(可等一下重試) 與「每日配額用盡」(直接中止)
        const perDay = /per\s*day|PerDay|daily|GenerateRequestsPerDay|quota.*day/i.test(body);
        if (!perDay && attempt < CONFIG.MAX_RETRY - 1) {
          lastError = `HTTP 429 (每分鐘速率限制，等候後重試)`;
          Utilities.sleep(CONFIG.RETRY_BASE_DELAY * Math.pow(2, attempt));   // 5s→10s→20s，跨過分鐘窗口
          continue;
        }
        lastError = `HTTP 429 (每日配額用盡): ${body.substring(0, 120)}`;
        quotaExceeded = true; break;
      }
      if (code === 503 || code === 500) {
        lastError = `HTTP ${code}: ${res.getContentText().substring(0, 80)}`;
        if (attempt < CONFIG.MAX_RETRY - 1) Utilities.sleep(CONFIG.RETRY_BASE_DELAY * Math.pow(2, attempt));
        continue;
      }
      lastError = `HTTP ${code}: ${res.getContentText().substring(0, 80)}`; break;
    } catch (e) {
      lastError = `例外：${e.message}`;
      Utilities.sleep(CONFIG.RETRY_BASE_DELAY);
    }
  }
  return { ok: false, text: lastError, quotaExceeded: quotaExceeded };
}

// ================================================================
// 【共用】彈窗、標題正規化（防重）
// ================================================================
function showProcessAlert_(dupArr, successCount, typeName, skippedCount) {
  try {
    const ui = SpreadsheetApp.getUi();
    const skipLine = skippedCount ? `\n🔕 已自動略過 ${skippedCount} 則低相關/雜訊新聞。` : '';
    if (dupArr.length > 0) {
      const dupText = dupArr.slice(0, 3).join('\n') + (dupArr.length > 3 ? '\n...等' : '');
      ui.alert(`⚠️ 發現重複的${typeName}`, `以下項目已存在，已略過：\n\n${dupText}\n\n✅ 本次新增 ${successCount} 筆。${skipLine}`, ui.ButtonSet.OK);
    } else {
      ui.alert(`✅ ${typeName} 更新完成`, `成功新增 ${successCount} 筆最新資料。${skipLine}`, ui.ButtonSet.OK);
    }
  } catch (e) {}
}
// 標題正規化：去空白/標點/大小寫，避免「同一則但標點不同」重覆進表
function normalizeTitle_(t) {
  return (t || '').toString().toLowerCase().replace(/[\s　\-–—_：:，,。.、!！?？「」『』（）()\[\]【】]/g, '').trim();
}
// 網址正規化：去掉 ? 與 # 之後的追蹤參數、結尾斜線（PubMed RSS 每次帶不同 utm/fc/ff，去掉才比得到重複）
function stripUrl_(u) {
  return (u || '').toString().split('?')[0].split('#')[0].replace(/\/+$/, '').toLowerCase().trim();
}
// 新聞標題判重專用：Google News 會在標題尾巴加「 - 出處」「| 分類」，同一則跨媒體/跨查詢會長不一樣，
// 先把這些尾綴去掉再正規化，才比得出重複。(只用在情報/新聞；文獻不用，避免副標被誤砍而誤刪)
function newsTitleKey_(t) {
  let s = (t || '').toString();
  for (let i = 0; i < 3; i++) {
    const before = s;
    s = s.replace(/[ 　]?[-–—][ 　][^-–—|｜]{1,40}$/, '');   // 末端「- 出處」(破折號後必有空白，避開 ABC-1 之類含連字號的專有名詞寫法)
    s = s.replace(/[ 　]*[|｜][ 　]?[^-–—|｜]{1,25}$/, '');   // 末端「| 分類」
    if (s === before) break;
  }
  return normalizeTitle_(s);
}
// 新聞「近似重複」判定：跨媒體同一則、標題差幾個字（如「競品B打造AI」vs「競品B數位以AI打造」）
// 用字元涵蓋率：若較短一方的字有 ≥90% 出現在另一方 → 視為同一則。只對「夠長」的標題做，短標題不判以免誤刪。
function newsTitleClose_(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length < 10 || b.length < 10) return false;
  const A = {}, B = {}; let na = 0, nb = 0;
  for (const c of a) { if (!A[c]) { A[c] = 1; na++; } }
  for (const c of b) { if (!B[c]) { B[c] = 1; nb++; } }
  let inter = 0; for (const c in A) { if (B[c]) inter++; }
  return inter / Math.min(na, nb) >= 0.9;   // 一方幾乎被另一方涵蓋
}

// ================================================================
// 【新｜降雜訊核心】相關性評分閘門（不呼叫 AI，零配額成本）
//   回傳 { score, hits, noise }
// ================================================================
function scoreRelevance_(text) {
  const t = (text || '').toString().toLowerCase();
  let score = 0; const hits = [];
  CONFIG.INCLUDE_KEYWORDS.forEach(k => {
    if (t.indexOf(k.toLowerCase()) >= 0) { score += (k.length >= 4 ? 2 : 1); hits.push(k); }
  });
  let noise = false;
  for (const n of CONFIG.EXCLUDE_KEYWORDS) { if (t.indexOf(n.toLowerCase()) >= 0) { noise = true; break; } }
  return { score, hits, noise };
}
// 綜合判斷：是否值得送 AI
function passesGate_(rel) {
  if (rel.noise && rel.score < CONFIG.NEWS_MIN_SCORE * 2) return false; // 有雜訊詞且相關性不夠高 → 丟
  return rel.score >= CONFIG.NEWS_MIN_SCORE;
}

// ================================================================
// 【模組一】PDF 文獻處理（8 欄，維持相容；強化話術 prompt）
// ================================================================
function processNewPdfs(evt) { requireAdmin_(evt);
  assertConfig_();
  const inboxFolder = DriveApp.getFolderById(CONFIG.INBOX_FOLDER_ID);
  const processedFolder = DriveApp.getFolderById(CONFIG.PROCESSED_FOLDER_ID);
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME_PDF) || ss.insertSheet(CONFIG.SHEET_NAME_PDF);
  const files = inboxFolder.getFiles();

  let dupFiles = [], successCount = 0, foundFilesCount = 0, debugLog = [];
  const existingData = sheet.getDataRange().getValues();
  const existingTitles = existingData.map(r => normalizeTitle_(r[1]));
  const existingUrls = existingData.map(r => r[7]);

  while (files.hasNext()) {
    foundFilesCount++;
    const file = files.next();
    const fileName = file.getName();
    const fileUrl = file.getUrl();
    debugLog.push(`📄 偵測到：${fileName}`);

    if (existingTitles.includes(normalizeTitle_(fileName)) || existingUrls.includes(fileUrl)) {
      debugLog.push(' ↳ ⚠️ 已存在，略過'); dupFiles.push(fileName);
      try { file.moveTo(processedFolder); } catch (e) {}
      continue;
    }
    if (file.getMimeType() !== MimeType.PDF) {
      debugLog.push(` ↳ ❌ 非 PDF（${file.getMimeType()}），略過`); continue;
    }

    try {
      debugLog.push(' ↳ 🔄 呼叫 AI...');
      const base64Data = Utilities.base64Encode(file.getBlob().getBytes());
      const payload = { contents: [{ parts: [{ text: buildPdfPrompt_() }, { inline_data: { mime_type: 'application/pdf', data: base64Data } }] }], generationConfig: { responseMimeType: 'application/json' } };
      const apiResult = callGeminiWithRetry_(payload);
      if (!apiResult.ok) {
        debugLog.push(` ↳ ❌ API 失敗: ${apiResult.text.substring(0, 120)}...`);
        if (apiResult.quotaExceeded) { debugLog.push('\n🛑 配額耗盡，整批中止。'); break; }
        continue;
      }
      const responseText = JSON.parse(apiResult.text).candidates[0].content.parts[0].text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(responseText);
      const finalTitle = parsed.title || fileName;

      if (existingTitles.includes(normalizeTitle_(finalTitle))) {
        debugLog.push(' ↳ ⚠️ AI 標題已存在，略過'); dupFiles.push(finalTitle);
        try { file.moveTo(processedFolder); } catch (e) {}
        continue;
      }

      sheet.appendRow([ new Date(), finalTitle, parsed.origTitle || fileName, parsed.source || 'PDF 上傳', parsed.tag || detectProductTag_(parsed.summary), parsed.summary, parsed.dataHighlights, parsed.conclusion || '', fileUrl ]);
      applyRowStyle_(sheet);
      try { file.moveTo(processedFolder); debugLog.push(' ↳ ✅ 完成並歸檔'); }
      catch (e) { debugLog.push(' ↳ ⚠️ 已寫入，但無法歸檔'); }
      successCount++;
      Utilities.sleep(8000);
    } catch (e) {
      debugLog.push(` ↳ ❌ 崩潰：${e.message}`);
    }
  }

  if (successCount === 0 && foundFilesCount > 0 && dupFiles.length === 0) {
    try { SpreadsheetApp.getUi().alert('⚠️ PDF 診斷報告（新增 0 筆）', debugLog.join('\n'), SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
  } else if (foundFilesCount === 0) {
    try { SpreadsheetApp.getUi().alert('⚠️ 查無檔案', '進件資料夾是空的，或無讀取權限。', SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
  } else {
    showProcessAlert_(dupFiles, successCount, 'PDF文獻');
  }
}

// ================================================================
// 【模組一-B】重新分析「已處理資料夾」的 PDF（清空試算表後補回用）
//   直接掃已處理資料夾，凡不在試算表(依原始連結)者就重新分析並寫回；不搬檔、可重複跑、撞配額自動停。
// ================================================================
function reprocessProcessedPdfs(evt) { requireAdmin_(evt);
  assertConfig_();
  const folder = DriveApp.getFolderById(CONFIG.PROCESSED_FOLDER_ID);
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME_PDF) || ss.insertSheet(CONFIG.SHEET_NAME_PDF);
  const data = sheet.getDataRange().getValues(), H = data[0] || [];
  const urlCol = H.findIndex(h => String(h).indexOf('連結') >= 0);
  const existUrls = data.map(r => urlCol >= 0 ? r[urlCol] : '');
  const existTitles = data.map(r => normalizeTitle_(r[1]));

  const files = folder.getFiles();
  let found = 0, ok = 0, dup = 0, quota = false;
  while (files.hasNext()) {
    const file = files.next();
    if (file.getMimeType() !== MimeType.PDF) continue;
    found++;
    const fileUrl = file.getUrl(), fileName = file.getName();
    if (existUrls.includes(fileUrl)) { dup++; continue; }
    try {
      const base64 = Utilities.base64Encode(file.getBlob().getBytes());
      const payload = { contents: [{ parts: [{ text: buildPdfPrompt_() }, { inline_data: { mime_type: 'application/pdf', data: base64 } }] }], generationConfig: { responseMimeType: 'application/json' } };
      const r = callGeminiWithRetry_(payload);
      if (!r.ok) { if (r.quotaExceeded) { quota = true; break; } continue; }
      const parsed = JSON.parse(JSON.parse(r.text).candidates[0].content.parts[0].text.replace(/```json/gi, '').replace(/```/g, '').trim());
      const finalTitle = parsed.title || fileName;
      if (existTitles.includes(normalizeTitle_(finalTitle))) { dup++; continue; }
      sheet.appendRow([ new Date(), finalTitle, parsed.origTitle || fileName, parsed.source || 'PDF 上傳', parsed.tag || detectProductTag_(parsed.summary), parsed.summary, parsed.dataHighlights, parsed.conclusion || '', fileUrl ]);
      applyRowStyle_(sheet);
      existUrls.push(fileUrl); existTitles.push(normalizeTitle_(finalTitle));
      ok++;
      Utilities.sleep(8000);
    } catch (e) {}
  }
  const tail = quota ? '\n\n🛑 配額用盡，已中止；配額恢復後再點一次會自動接續（已補的會略過）。' : '';
  try { SpreadsheetApp.getUi().alert(quota ? '🛑 配額用盡（已補一部分）' : '✅ 重新分析完成', `已處理資料夾共 ${found} 個 PDF\n✅ 本次重新分析 ${ok} 筆\n⏭ 已在庫、略過 ${dup} 筆${tail}`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

// ================================================================
// 【模組二】RSS 抓取（自動路由：期刊/PubMed → 文獻庫；新聞 → 情報站）
//   文獻用研究級分析（重點數據+話術+可問醫師問題）；新聞用情報+業務切入點。
//   以 NEWS_MAX_PER_FEED / LIT_MAX_PER_FEED 控制「文獻為主、新聞為輔」的比例。
// ================================================================
function isLiteratureFeed_(feed) {
  const hay = ((feed.url || '') + ' ' + (feed.name || '') + ' ' + (feed.tag || '')).toLowerCase();
  return CONFIG.LITERATURE_HOST_HINTS.some(h => hay.indexOf(h.toLowerCase()) >= 0);
}
// 由 feed 名稱萃取乾淨的期刊名（去掉 📚 與「期刊」字樣）
function cleanJournal_(name) {
  return String(name || '').replace(/📚/g, '').replace(/期刊/g, '').replace(/\s+/g, ' ').trim();
}

// ================================================================
// 【模組二-C】政府標案 RSS（bidscan 台灣標案雷達）
//   來源 feed 的 description = 機關｜狀態｜金額｜標的分類（全形直線分隔），
//   完全結構化，不需 AI、零 Gemini 配額。以 guid 跨關鍵字防重。
// ================================================================
// 是否為標案 feed（網址含 bidscan.tw）
function isBidFeed_(feed) {
  const hay = ((feed.url || '') + ' ' + (feed.name || '')).toLowerCase();
  return hay.indexOf(CONFIG.BID_HOST_HINT) >= 0;
}
// 標案產品標籤：先用文獻/新聞的偵測；標案措辭較特殊（常用正式品名），再補一層 fallback
// ★ 把這裡換成你自己的產品與關鍵字 ★（填標案公告裡會出現的用語）
function detectBidTag_(t) {
  const tag = detectProductTag_(t);
  if (tag !== '文獻') return tag;
  const s = (t || '').toString();
  if (/產品A標案用語1|產品A標案用語2/.test(s)) return '產品A';
  if (/產品B標案用語1|產品B標案用語2/.test(s)) return '產品B';
  if (/產品C標案用語1|產品C標案用語2/i.test(s)) return '產品C';
  if (/產品D標案用語1|產品D標案用語2/.test(s)) return '產品D';
  return '其他';
}
// 標案雜訊排除（畜牧/食品/環境等非產品線；標題命中即丟）
function isBidNoise_(title) {
  const t = (title || '').toString();
  return CONFIG.BID_EXCLUDE_KEYWORDS.some(n => t.indexOf(n) >= 0);
}
// 建立/重設「政府標案」表頭
function initBidSheet_(sheet) {
  sheet.getRange(1, 1, 1, 11).setValues([['公告日期', '標案名稱', '招標機關', '標案狀態', '預算/決標金額', '標的分類', '產品標籤', '官方公告連結', '標案編號', '週報精選(標★)', '加入日期(系統)']])
    .setBackground('#7a4e0d').setFontColor('white').setFontWeight('bold');
  [90, 320, 190, 90, 120, 150, 90, 150, 130, 100, 130].forEach((w, i) => sheet.setColumnWidth(i + 1, w));
  sheet.setFrozenRows(1);
  return sheet;
}

function fetchBidRSS(evt) { requireAdmin_(evt);
  assertConfig_();
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const sheetBid = ss.getSheetByName(CONFIG.SHEET_NAME_BID) || initBidSheet_(ss.insertSheet(CONFIG.SHEET_NAME_BID));
  const sheetRss = ss.getSheetByName(CONFIG.SHEET_NAME_RSS);
  if (!sheetRss) return;
  if (sheetBid.getLastRow() === 0) initBidSheet_(sheetBid);

  // 只挑 bidscan 的 feed（沒被停用）
  const rssData = sheetRss.getDataRange().getValues().slice(1);
  const bidFeeds = [];
  rssData.forEach((r, idx) => {
    const url = (r[1] || '').toString();
    if (r[3] !== '停用' && url.startsWith('http') && url.toLowerCase().indexOf(CONFIG.BID_HOST_HINT) >= 0) {
      bidFeeds.push({ name: r[0], url: url, tag: r[2], row: idx + 2 });
    }
  });
  if (!bidFeeds.length) {
    try { SpreadsheetApp.getUi().alert('尚無標案 feed', '請到「RSS設定」加入 bidscan.tw 的 RSS 連結（格式：https://bidscan.tw/api/rss?q=關鍵字），再點一次本項。', SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
    return;
  }

  // 既有標案：以「標案編號(guid)」防重，退而用去參數連結
  const data = sheetBid.getDataRange().getValues(), H = data[0] || [];
  const cId = H.findIndex(h => String(h).indexOf('編號') >= 0);
  const cUrl = H.findIndex(h => String(h).indexOf('連結') >= 0);
  const seen = {};
  for (let i = 1; i < data.length; i++) {
    const gid = cId >= 0 ? String(data[i][cId] || '') : '';
    const u = cUrl >= 0 ? stripUrl_(data[i][cUrl]) : '';
    if (gid) seen['g:' + gid] = 1;
    if (u && u.indexOf('google.') < 0) seen['u:' + u] = 1;   // Google 搜尋連結去參數後會全撞在一起，不當 url 去重鍵；改靠 guid
  }

  const now = Utilities.formatDate(new Date(), 'GMT+8', 'yyyy/MM/dd HH:mm');
  const windowMs = CONFIG.BID_DAYS_WINDOW * 86400000;
  let totalNew = 0, totalDup = 0, totalSkip = 0;

  for (const feed of bidFeeds) {
    let feedNew = 0, feedDup = 0, feedSkip = 0, feedTotal = 0;
    try {
      let items = parseRSSFeed_(feed.url);
      feedTotal = items.length;
      items = items.map(it => { const d = new Date(it.pubDate); return { it: it, ts: isNaN(d.getTime()) ? Date.now() : d.getTime() }; })
                   .filter(x => (Date.now() - x.ts) <= windowMs)
                   .sort((a, b) => b.ts - a.ts);
      for (const x of items) {
        const it = x.it;
        const gid = it.guid || '';
        const ukey = (it.link && it.link.indexOf('google.') < 0) ? stripUrl_(it.link) : '';   // 同上：Google 連結不當 url 去重鍵，純靠 guid 判重
        if ((gid && seen['g:' + gid]) || (ukey && seen['u:' + ukey])) { feedDup++; totalDup++; continue; }
        if (isBidNoise_(it.title)) { feedSkip++; totalSkip++; continue; }
        // description = 機關｜狀態｜金額｜標的分類
        const p = String(it.description || '').split('｜').map(s => s.trim());
        // 連結：已決標案 RSS 會帶 pcc 官方連結→直接用；招標中案 RSS 只給 Google 搜尋（bidscan 尚無 pcc 內部 id）→改存 bidscan 詳情頁（精準定位該案）
        const bidUrl = bidLinkOf_(it.link, gid, it.title);
        // 狀態校正：RSS 標「招標中」者，再查 detail API 分辨是否其實是「公開徵求(訪價)」
        let bidStatus = p[1] || '';
        if (/招標中/.test(bidStatus)) { bidStatus = normalizeBidStatus_(bidStatus, bidNoticeType_(gid)); Utilities.sleep(300); }
        sheetBid.appendRow([ new Date(x.ts), it.title, p[0] || '', bidStatus, p[2] || '', p[3] || '', detectBidTag_(it.title), bidUrl, gid, '', new Date() ]);
        applyRowStyle_(sheetBid);
        if (gid) seen['g:' + gid] = 1;
        if (ukey) seen['u:' + ukey] = 1;
        feedNew++; totalNew++;
      }
      const statusText = feedTotal === 0 ? '⚠️ Feed 為空' : (feedNew === 0 ? '✅ 已是最新' : `✅ 新增 ${feedNew}`);
      sheetRss.getRange(feed.row, 5, 1, 4).setValues([[now, feedTotal, statusText, `[標案] 取 ${feedTotal}｜新增 ${feedNew}｜重複 ${feedDup}｜排除 ${feedSkip}`]]);
    } catch (e) {
      sheetRss.getRange(feed.row, 5, 1, 4).setValues([[now, '', '❌ 連線失敗', e.message || String(e)]]);
    }
    Utilities.sleep(1500);
  }
  applyRssStatusColors_(sheetRss);
  try { SpreadsheetApp.getUi().alert('🏛️ 政府標案抓取完成', `✅ 新增：${totalNew} 件\n🔁 重複略過：${totalDup} 件\n🔕 排除雜訊：${totalSkip} 件`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

// 政府電子採購網標案查詢頁（招標中案 pcc 無法直連，導到這頁請使用者自行以標案名稱搜尋）
var PCC_SEARCH_URL = 'https://web.pcc.gov.tw/prkms/tender/common/basic/indexTenderBasic';
// 標案連結：已決標案 RSS 會帶 pcc 官方連結→直接用；招標中案 RSS 只給 Google 搜尋（bidscan/pcc 皆無可直連的 pkPmsMain）
// →一律導到 pcc 標案查詢頁，卡片上再附「用等標期＋標案名稱搜尋」說明。
function bidLinkOf_(link, gid, title) {
  if (link && String(link).indexOf('pcc.gov.tw') >= 0) return link;
  return PCC_SEARCH_URL;
}
// 卡片是否要顯示「到 pcc 查詢頁自行搜尋」說明（連結是查詢頁、非官方直連公告時）
function isBidSearchLink_(url) {
  return !!(url && String(url).indexOf('indexTenderBasic') >= 0);
}
// 台灣標案雷達詳情頁：由 guid(分類碼｜案號)＋標題組出，精準定位單一標案
function bidscanDetailUrl_(gid, title) {
  const key = String(gid || '').replace('｜', '~').replace('|', '~');
  if (!key) return 'https://bidscan.tw/';
  return 'https://bidscan.tw/t/' + key + '/' + encodeURIComponent(String(title || ''));
}
// 查 bidscan detail API 拿公告類型(type)：RSS 只給「招標中」，但「公開徵求(採購法§34訪價)」其實還不能投標，
// 這個訊號只存在 detail API 的 type 欄，所以要多打一次才能分辨。
function bidNoticeType_(gid) {
  try {
    const url = 'https://bidscan.tw/api/tender?key=' + encodeURIComponent(String(gid || ''));
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    if (res.getResponseCode() !== 200) return '';
    const j = JSON.parse(res.getContentText() || '{}');
    return String(j.type || '');
  } catch (e) { return ''; }
}
// 正規化標案狀態：公開徵求(訪價)不是真招標 → 標清楚；其餘沿用 RSS 狀態
function normalizeBidStatus_(rssStatus, noticeType) {
  if (/公開徵求/.test(String(noticeType || ''))) return '公開徵求(訪價)';
  return rssStatus;
}

// 一次性回填：把「政府標案」表既有列的 Google 搜尋連結改成 bidscan 詳情頁；pcc 官方連結保留不動。
function backfillBidLinks(evt) { requireAdmin_(evt);
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME_BID);
  if (!sheet || sheet.getLastRow() < 2) {
    try { SpreadsheetApp.getUi().alert('沒有可回填的標案資料'); } catch (e) {}
    return;
  }
  const data = sheet.getDataRange().getValues(), H = data[0];
  const cT = H.findIndex(h => String(h).indexOf('名稱') >= 0 || String(h).indexOf('標案名稱') >= 0);
  const cU = H.findIndex(h => String(h).indexOf('連結') >= 0);
  const cId = H.findIndex(h => String(h).indexOf('編號') >= 0);
  if (cU < 0 || cId < 0) { try { SpreadsheetApp.getUi().alert('找不到連結或編號欄'); } catch (e) {} return; }
  let fixed = 0;
  for (let i = 1; i < data.length; i++) {
    const oldUrl = String(data[i][cU] || '');
    if (!oldUrl || oldUrl.indexOf('pcc.gov.tw') >= 0) continue;  // 已是 pcc 官方連結（含查詢頁）→跳過
    const newUrl = bidLinkOf_(oldUrl, data[i][cId], cT >= 0 ? data[i][cT] : '');
    if (newUrl && newUrl !== oldUrl) { sheet.getRange(i + 1, cU + 1).setValue(newUrl); fixed++; }
  }
  try { SpreadsheetApp.getUi().alert('🔗 標案連結回填完成', `已改寫 ${fixed} 列（Google→政府電子採購網查詢頁）；pcc 官方直連保留不動。`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

// 一次性回填：重新判定既有「招標中」案是否其實是「公開徵求(訪價)」，是就改標清楚。
function recheckBidNotices(evt) { requireAdmin_(evt);
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME_BID);
  if (!sheet || sheet.getLastRow() < 2) { try { SpreadsheetApp.getUi().alert('沒有標案資料'); } catch (e) {} return; }
  const data = sheet.getDataRange().getValues(), H = data[0];
  const cSt = H.findIndex(h => String(h).indexOf('狀態') >= 0);
  const cId = H.findIndex(h => String(h).indexOf('編號') >= 0);
  if (cSt < 0 || cId < 0) { try { SpreadsheetApp.getUi().alert('找不到狀態或編號欄'); } catch (e) {} return; }
  let checked = 0, changed = 0;
  for (let i = 1; i < data.length; i++) {
    const st = String(data[i][cSt] || '');
    if (!/招標中/.test(st)) continue;   // 只重判還標著「招標中」的
    const gid = String(data[i][cId] || '');
    if (!gid) continue;
    const norm = normalizeBidStatus_(st, bidNoticeType_(gid)); checked++;
    if (norm !== st) { sheet.getRange(i + 1, cSt + 1).setValue(norm); changed++; }
    Utilities.sleep(300);
  }
  try { SpreadsheetApp.getUi().alert('🔎 重新判定招標中案性質完成', `檢查 ${checked} 件招標中案，改標為「公開徵求(訪價)」${changed} 件。`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

function fetchNewsRSS(evt) { requireAdmin_(evt);
  assertConfig_();
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const sheetNews = ss.getSheetByName(CONFIG.SHEET_NAME_NEWS) || ss.insertSheet(CONFIG.SHEET_NAME_NEWS);
  const sheetLit  = ss.getSheetByName(CONFIG.SHEET_NAME_PDF)  || ss.insertSheet(CONFIG.SHEET_NAME_PDF);
  const sheetRss  = ss.getSheetByName(CONFIG.SHEET_NAME_RSS);
  if (!sheetRss) return;

  const rssData = sheetRss.getDataRange().getValues().slice(1);
  const activeFeeds = [];
  rssData.forEach((r, idx) => {
    if (r[3] !== '停用' && r[1] && r[1].toString().startsWith('http')) {
      activeFeeds.push({ name: r[0], url: r[1], tag: r[2], row: idx + 2 });
    } else if (r[3] === '停用') {
      sheetRss.getRange(idx + 2, 7).setValue('⏸ 已停用');
    }
  });

  const newsData = sheetNews.getDataRange().getValues();
  const newsWide = newsData[0] && newsData[0].length >= 7;
  const existNewsTitles = newsData.map(r => newsTitleKey_(r[1]));   // 情報用「去出處」標題防重
  const existNewsUrls   = newsData.map(r => stripUrl_(r[newsWide ? 6 : 4]));   // 去參數比對

  const litData = sheetLit.getDataRange().getValues();
  const litH = litData[0] || [];
  const litUrlCol  = litH.findIndex(h => String(h).indexOf('連結') >= 0);
  const litOrigCol = litH.findIndex(h => String(h).indexOf('原文標題') >= 0);   // 用「原文(英文)標題」防重，AI 中文標題每次會變
  const existLitTitles = litData.map(r => normalizeTitle_(litOrigCol >= 0 ? r[litOrigCol] : r[1]));
  const existLitUrls   = litData.map(r => stripUrl_(r[litUrlCol >= 0 ? litUrlCol : 6]));   // PubMed 網址每次帶不同追蹤參數，去參數才比得到重複

  let dupNews = [], newsCount = 0, litCount = 0, skippedCount = 0, quotaHit = false;
  const now = Utilities.formatDate(new Date(), 'GMT+8', 'yyyy/MM/dd HH:mm');

  for (const feed of activeFeeds) {
    if (isBidFeed_(feed)) continue;   // 標案 feed 交給 fetchBidRSS 結構化處理，不進 AI 新聞/文獻路由（零配額）
    const isLit = isLiteratureFeed_(feed);
    const isPolicy = /\.gov\.tw/.test(feed.url || '');   // 政府政策 feed（主管機關官網等）→ 用較長回看窗，才抓得到較早的補助/政策公告
    const windowMs = (isLit ? CONFIG.LIT_DAYS_WINDOW : (isPolicy ? CONFIG.POLICY_DAYS_WINDOW : CONFIG.NEWS_DAYS_WINDOW)) * 86400000;
    const cap = isLit ? CONFIG.LIT_MAX_PER_FEED : CONFIG.NEWS_MAX_PER_FEED;
    let feedNew = 0, feedDup = 0, feedFresh = 0, feedTotal = 0, feedSkip = 0, feedFail = 0;
    try {
      let items = parseRSSFeed_(feed.url);
      feedTotal = items.length;
      // 時間窗內、依日期新到舊排序
      items = items.map(it => { const d = new Date(it.pubDate); return { it: it, ts: isNaN(d.getTime()) ? NaN : d.getTime() }; })
                   .filter(x => !isNaN(x.ts) && (Date.now() - x.ts) <= windowMs)
                   .sort((a, b) => b.ts - a.ts);
      feedFresh = items.length;
      // 【dedup + 相關性門檻 先行（不叫 AI）】先濾掉已抓過的、再濾掉不夠相關的，最後才取前 cap 則「最新且相關」的送 AI
      const dupT = isLit ? existLitTitles : existNewsTitles;
      const dupU = isLit ? existLitUrls : existNewsUrls;
      const minScore = isLit ? CONFIG.LIT_MIN_SCORE : CONFIG.NEWS_MIN_SCORE;
      const gated = [];
      for (const x of items) {
        const titKey = isLit ? normalizeTitle_(x.it.title) : newsTitleKey_(x.it.title);   // 文獻用原標題、情報用去出處標題
        const fuzzyDup = !isLit && dupT.some(k => newsTitleClose_(k, titKey));   // 情報再擋「跨媒體近似重複」
        if (dupT.includes(titKey) || dupU.includes(stripUrl_(x.it.link)) || fuzzyDup) { feedDup++; if (!isLit) dupNews.push(x.it.title); continue; }
        const rel = scoreRelevance_((x.it.title || '') + ' ' + (x.it.description || ''));
        const pass = isLit ? (rel.score >= minScore) : passesGate_(rel);   // 文獻/新聞都先過關鍵字門檻，把配額留給相關的
        if (!pass) { skippedCount++; feedSkip++; continue; }
        x.rel = rel; gated.push(x);
      }
      const picks = cap > 0 ? gated.slice(0, cap) : gated;   // cap=0=不限量

      for (const x of picks) {
        const item = x.it, pubDate = new Date(x.ts), rel = x.rel;
        if (isLit) {
          // ---- 路由：文獻庫 ----
          const res = callGeminiTextEx_(buildLiteratureTextPrompt_(item.title, item.description || item.title));
          if (res.quotaExceeded) { quotaHit = true; break; }
          const a = res.data;
          if (!a) { feedFail++; Utilities.sleep(CONFIG.AI_SLEEP_MS); continue; }   // AI 無回應/解析失敗（多半是配額或被限流）
          if (a && a.relevant === false) { skippedCount++; feedSkip++; Utilities.sleep(CONFIG.AI_SLEEP_MS); continue; }
          if (a && a.summary) {
            const title = a.title || item.title;
            const source = cleanJournal_(feed.name) + ' · ' + Utilities.formatDate(pubDate, 'GMT+8', 'yyyy');   // 期刊 · 年份
            sheetLit.appendRow([ pubDate, title, item.title || '', source, a.tag || detectProductTag_(title + ' ' + a.summary), a.summary, a.dataHighlights || '', a.conclusion || '', item.link ]);
            applyRowStyle_(sheetLit);
            existLitTitles.push(normalizeTitle_(item.title));   // 用原文標題防重（穩定）
            existLitUrls.push(stripUrl_(item.link));
            litCount++; feedNew++;
          }
          Utilities.sleep(CONFIG.AI_SLEEP_MS);
        } else {
          // ---- 路由：情報站 ----
          const res = callGeminiTextEx_(buildNewsPrompt_(item.title, item.description || item.title));
          if (res.quotaExceeded) { quotaHit = true; break; }
          const a = res.data;
          if (!a) { feedFail++; Utilities.sleep(CONFIG.AI_SLEEP_MS); continue; }   // AI 無回應/解析失敗（多半是配額或被限流）
          if (a && a.relevant === false) { skippedCount++; feedSkip++; Utilities.sleep(CONFIG.AI_SLEEP_MS); continue; }
          if (a && a.summary) {
            const infoId = 'N-' + Utilities.formatDate(new Date(), 'GMT+8', 'yyyyMMdd-HHmmss');
            sheetNews.appendRow([ infoId, item.title, pubDate, a.tag || feed.tag || (rel.hits[0] || '產業動態'), a.summary, a.talkingPoint || '', item.link ]);
            applyRowStyle_(sheetNews);
            existNewsTitles.push(newsTitleKey_(item.title));
            existNewsUrls.push(stripUrl_(item.link));
            newsCount++; feedNew++;
          }
          Utilities.sleep(CONFIG.AI_SLEEP_MS);
        }
      }
      if (quotaHit) {
        sheetRss.getRange(feed.row, 5, 1, 4).setValues([[now, feedTotal, '🛑 AI 配額耗盡', `已寫入 ${feedNew} 筆後中止；等配額重置(約下午3點)或明天排程會自動續跑`]]);
        break;
      }

      const kind = isLit ? '文獻' : '新聞';
      const win = isLit ? CONFIG.LIT_DAYS_WINDOW : (isPolicy ? CONFIG.POLICY_DAYS_WINDOW : CONFIG.NEWS_DAYS_WINDOW);
      const failNote = feedFail ? `｜🛑AI沒回應 ${feedFail}(多半配額)` : '';
      let statusText, detail;
      if (feedTotal === 0) { statusText = '⚠️ Feed 為空'; detail = '此 RSS 沒有任何內容'; }
      else if (feedFresh === 0) { statusText = `⚠️ 無 ${win} 天內新文`; detail = `全部 ${feedTotal} 篇都過期`; }
      else if (feedNew === 0 && feedFail > 0) { statusText = '🛑 AI 沒回應(配額?)'; detail = `[${kind}] 窗內 ${feedFresh}｜重複 ${feedDup}｜過濾 ${feedSkip}${failNote}`; }
      else if (feedNew === 0) { statusText = '✅ 已是最新'; detail = `[${kind}] 窗內 ${feedFresh}｜重複 ${feedDup}｜過濾 ${feedSkip}`; }
      else { statusText = `✅ 新增 ${feedNew}`; detail = `[${kind}] 取 ${feedTotal}｜窗內 ${feedFresh}｜重複 ${feedDup}｜過濾 ${feedSkip}${failNote}`; }
      sheetRss.getRange(feed.row, 5, 1, 4).setValues([[now, feedTotal, statusText, detail]]);

    } catch (e) {
      const msg = e.message || String(e);
      if (msg.indexOf('頻寬') >= 0 || msg.toLowerCase().indexOf('bandwidth') >= 0 || msg.toLowerCase().indexOf('quota') >= 0) {
        sheetRss.getRange(feed.row, 5, 1, 4).setValues([[now, '', '🚦 GAS 頻寬限流', '請 5 分鐘後重跑']]);
        applyRssStatusColors_(sheetRss);
        try { SpreadsheetApp.getUi().alert('🚦 GAS 頻寬限流', `已中止本次抓取。\n本次文獻 ${litCount}、情報 ${newsCount} 筆\n\n請等 5 分鐘後再試。`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e2) {}
        return;
      }
      sheetRss.getRange(feed.row, 5, 1, 4).setValues([[now, '', '❌ 連線失敗', msg]]);
    }
    Utilities.sleep(2000);
  }

  applyRssStatusColors_(sheetRss);
  // 抓取後自動清重複（靜默、不耗 AI；文獻＋情報都清）
  try { dedupeOneSheet_(CONFIG.SHEET_NAME_PDF, '原文標題', false); dedupeOneSheet_(CONFIG.SHEET_NAME_NEWS, '', true); } catch (e) {}
  try {
    const head = quotaHit ? '🛑 AI 配額耗盡，已中止' : '✅ RSS 抓取完成';
    const tail = quotaHit ? '\n\n配額約下午 3 點重置；屆時排程會自動續跑，或手動再點一次即可（已抓過的會自動略過）。' : '';
    SpreadsheetApp.getUi().alert(head,
      `📚 文獻新增：${litCount} 筆\n📰 情報新增：${newsCount} 筆\n🔕 過濾雜訊/不相關：${skippedCount} 則${dupNews.length ? `\n🔁 重複略過：${dupNews.length} 則` : ''}${tail}`,
      SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {}
}

// ================================================================
// 【模組二-B】手動投稿：貼網址或內文 → AI 摘要 → 進情報站
//   用途：RSS 抓不到的（如 Threads 熱門議題、特定文章、跨領域新聞）手動加入。
//   Threads/需登入頁面抓不到內文，請把貼文文字貼到 C 欄。
// ================================================================
function stripHtmlToText_(html) {
  return (html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ').trim();
}
function fetchArticleText_(url) {
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
  if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
  const html = res.getContentText();
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  return { title: stripHtmlToText_(title), text: stripHtmlToText_(html) };
}
function initManualSheet_(ss) {
  const sh = ss.getSheetByName('手動投稿') || ss.insertSheet('手動投稿');
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, 5).setValues([['網址 (貼新聞/文章連結)', '標題 (選填)', '貼上內文 (抓不到時填，如 Threads)', '產品標籤 (選填)', '狀態 (系統回寫)']])
      .setBackground('#6a4c93').setFontColor('white').setFontWeight('bold');
    [380, 200, 360, 110, 220].forEach((w, i) => sh.setColumnWidth(i + 1, w));
    sh.setFrozenRows(1);
  }
  return sh;
}
function addManualEntries(evt) { requireAdmin_(evt);
  assertConfig_();
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  let sh = ss.getSheetByName('手動投稿');
  if (!sh) { initManualSheet_(ss); try { SpreadsheetApp.getUi().alert('已建立「手動投稿」工作表', '請到「手動投稿」分頁：A 欄貼網址（Threads 請在 C 欄貼文字），填好後再點一次「手動加入情報」。', SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {} return; }
  const news = ss.getSheetByName(CONFIG.SHEET_NAME_NEWS) || ss.insertSheet(CONFIG.SHEET_NAME_NEWS);
  const rows = sh.getDataRange().getValues();
  const existTitles = news.getDataRange().getValues().map(r => normalizeTitle_(r[1]));
  let ok = 0, fail = 0, dup = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i], rowNo = i + 1;
    const url = (r[0] || '').toString().trim();
    let title = (r[1] || '').toString().trim();
    let content = (r[2] || '').toString().trim();
    const tag = (r[3] || '').toString().trim();
    if ((r[4] || '').toString().indexOf('✅') >= 0) continue;   // 已加入過
    if (!url && !content) continue;                             // 空列

    try {
      if (!content && url) {
        const f = fetchArticleText_(url);
        content = f.text;
        if (!title) title = f.title;
      }
      if (!title) title = url || '手動情報';
      if (!content || content.length < 40) {
        sh.getRange(rowNo, 5).setValue('❌ 抓不到內文，請在 C 欄貼上文字後重跑');
        fail++; continue;
      }
      if (existTitles.includes(normalizeTitle_(title))) { sh.getRange(rowNo, 5).setValue('⏭ 已存在，略過'); dup++; continue; }

      // 手動投稿＝使用者刻意挑選，略過相關性閘門；直接送 AI 摘要
      const a = callGeminiText_(buildNewsPrompt_(title, content.substring(0, 4000)));
      if (a && a.summary) {
        const id = 'M-' + Utilities.formatDate(new Date(), 'GMT+8', 'yyyyMMdd-HHmmss');
        news.appendRow([id, title, new Date(), a.tag || tag || '手動情報', a.summary, a.talkingPoint || '', url || '(手動輸入)']);
        applyRowStyle_(news);
        existTitles.push(normalizeTitle_(title));
        sh.getRange(rowNo, 5).setValue('✅ 已加入 ' + Utilities.formatDate(new Date(), 'GMT+8', 'MM/dd HH:mm'));
        ok++;
      } else {
        sh.getRange(rowNo, 5).setValue('❌ AI 分析失敗，稍後重跑');
        fail++;
      }
      Utilities.sleep(CONFIG.AI_SLEEP_MS);
    } catch (e) {
      sh.getRange(rowNo, 5).setValue('❌ ' + (e.message || e));
      fail++;
    }
  }
  try { SpreadsheetApp.getUi().alert('手動加入完成', `✅ 新增 ${ok} 筆\n⏭ 重複 ${dup} 筆\n❌ 失敗 ${fail} 筆\n\n（失敗多半是需登入/JS 頁面如 Threads → 請把貼文文字貼到 C 欄再重跑）`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

// ================================================================
// 【模組二-C】讀取產業電子報 → 抓標題 → 進情報站
//   適用：新聞網站擋爬蟲(403)、但會把每日/主題新聞寄到你信箱的電子報。程式只是讀你自己的 Gmail。
//   前提：用「這個試算表的 Google 帳號」訂閱該電子報，並在 CONFIG 填好 NEWSLETTER_FROM（寄件者）與主旨開頭。
// ================================================================
// 電子報連結整理：把 .../click/NUM/BASE64/HASH 這種追蹤器解碼成「真實文章網址」，並去掉追蹤參數
// （好處：①點連結直接到文章 ②同一篇不同追蹤網址會解成同一個 → 去重抓得到）
function cleanArticleUrl_(u) {
  u = String(u || '');
  if (!u) return CONFIG.NEWSLETTER_HOME;
  const m = u.match(/\/click\/[^\/]+\/([A-Za-z0-9_-]{20,})\//);   // 追蹤器中間那段 base64
  if (m) {
    try {
      let b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const dec = Utilities.newBlob(Utilities.base64Decode(b64)).getDataAsString('UTF-8');
      if (/^https?:\/\//i.test(dec)) u = dec;   // 解出真實網址
    } catch (e) {}
  }
  return u.split('?')[0].split('#')[0];   // 去掉 ? 與 # 之後的追蹤參數
}
function parseNewsletterEmail_(html) {
  const items = [], seen = {};
  const boiler = ['unsubscribe', 'customer service', 'about us', 'contact', 'advertise', 'privacy', 'view it in your browser', 'update my topics', 'opt out', '取消訂閱', 'my topics', 'manage newsletter', 'newsletter preferences', 'newsletters', 'preferences', 'sign up', 'log in', 'subscribe'];
  const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const url = m[1];
    const text = stripHtmlToText_(m[2]);
    if (!text || text.length < 25) continue;                                  // 太短的多半是導覽/按鈕
    if (boiler.some(b => text.toLowerCase().indexOf(b) >= 0)) continue;        // 略過頁尾/退訂等
    const key = normalizeTitle_(text);
    if (seen[key]) continue; seen[key] = 1;
    items.push({ title: text, url: url });
  }
  return items;
}
function fetchNewsletterBulletin(evt) { requireAdmin_(evt);
  assertConfig_();
  const curatedSubj = String(CONFIG.NEWSLETTER_SUBJECT || '').trim();          // 精選報(整封收)
  const broadSubjs = (CONFIG.NEWSLETTER_BROAD_SUBJECTS || []).map(s => String(s).trim()).filter(Boolean);   // 較雜報(關鍵字過濾)
  const days = parseInt(CONFIG.NEWSLETTER_DAYS, 10) || 3;
  const threads = GmailApp.search('from:' + CONFIG.NEWSLETTER_FROM + ' newer_than:' + days + 'd', 0, 20);
  if (!threads.length) {
    try { SpreadsheetApp.getUi().alert('找不到產業電子報', `收件匣近 ${days} 天沒有 ${CONFIG.NEWSLETTER_FROM} 的信。\n請確認：已用「這個試算表的 Google 帳號」訂閱該電子報、已收到信，且 CONFIG.NEWSLETTER_FROM 填的是它的寄件地址。`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
    return;
  }
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const news = ss.getSheetByName(CONFIG.SHEET_NAME_NEWS) || ss.insertSheet(CONFIG.SHEET_NAME_NEWS);
  const nd = news.getDataRange().getValues();
  const wide = nd[0] && nd[0].length >= 7;
  const existTitles = nd.map(r => normalizeTitle_(r[1]));
  const existUrls = nd.map(r => stripUrl_(r[wide ? 6 : 4]));

  // 逐封分類：主旨開頭＝精選報 → curated(整封收)；開頭＝較雜報 → 標記待關鍵字過濾；都不是 → 跳過
  let articles = [], seen = {};
  threads.forEach(th => th.getMessages().forEach(msg => {
    const subj = String(msg.getSubject() || '').trim();
    let curated;
    if (curatedSubj && subj.indexOf(curatedSubj) === 0) curated = true;
    else if (broadSubjs.some(b => subj.indexOf(b) === 0)) curated = false;
    else return;   // 不是我們要的電子報 → 跳過
    parseNewsletterEmail_(msg.getBody()).forEach(a => {
      const k = normalizeTitle_(a.title);
      if (!seen[k]) { seen[k] = 1; articles.push({ title: a.title, url: a.url, curated: curated }); }
    });
  }));

  let added = 0, dup = 0, excl = 0, offtopic = 0, quota = false, found = articles.length;
  const exWords = getNewsletterExclude_();   // 從「系統設定」表讀排除詞（可自行編輯）
  for (const a0 of articles) {
    if (added >= CONFIG.NEWSLETTER_MAX) break;
    const tl = String(a0.title || '').toLowerCase();
    if (exWords.some(w => tl.indexOf(w) >= 0)) { excl++; continue; }   // 標題含排除詞(與本公司無關的主題)→直接丟，不叫 AI
    // 較雜報(NEWSLETTER_BROAD_SUBJECTS)：標題要含相關關鍵字、過相關性門檻才叫 AI；精選報(NEWSLETTER_SUBJECT)你已篩過→免門檻
    if (!a0.curated && scoreRelevance_(a0.title).score < CONFIG.NEWS_MIN_SCORE) { offtopic++; continue; }
    const finalUrl = cleanArticleUrl_(a0.url);   // 解碼追蹤器→真實文章網址（也讓同篇去重抓得到）
    if (existTitles.includes(normalizeTitle_(a0.title)) || existUrls.includes(stripUrl_(finalUrl))) { dup++; continue; }
    const res = callGeminiTextEx_(buildNewsletterPrompt_(a0.title));   // 電子報只有標題，用產業知識寫較豐富的解讀
    if (res.quotaExceeded) { quota = true; break; }
    const a = res.data;
    if (a && a.summary) {
      const id = 'NL-' + Utilities.formatDate(new Date(), 'GMT+8', 'yyyyMMdd-HHmmss');
      news.appendRow([ id, a0.title, new Date(), CONFIG.NEWSLETTER_NAME, a.summary, a.talkingPoint || '', finalUrl ]);
      applyRowStyle_(news);
      existTitles.push(normalizeTitle_(a0.title));
      existUrls.push(stripUrl_(finalUrl));
      added++;
    }
    Utilities.sleep(CONFIG.AI_SLEEP_MS);
  }
  try { dedupeOneSheet_(CONFIG.SHEET_NAME_NEWS, '', true); } catch (e) {}   // 抓完自動清情報重複（去「- 出處」）
  try {
    SpreadsheetApp.getUi().alert(quota ? '🛑 配額用盡（已處理一部分）' : '✅ 產業電子報處理完成',
      `產業電子報共擷取 ${found} 則\n✅ 新增 ${added} 則、⏭ 重複 ${dup} 則、🔕 排除詞 ${excl} 則、🎯 較雜報不相關略過 ${offtopic} 則` + (quota ? '\n\n配額用完已中止，配額回來再點一次會接續。' : (found === 0 ? '\n\n⚠️ 擷取到 0 則——找不到符合主旨的信，或信件格式不同。請檢查 CONFIG 的 NEWSLETTER_SUBJECT / NEWSLETTER_BROAD_SUBJECTS，並用「顯示原始郵件」確認文章連結是一般 <a> 連結。' : '')),
      SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {}
}

// ================================================================
// 【自動排版】文獻 8 欄、新聞 8 欄（最後一欄＝週報精選，標★可指定進週報）
// ================================================================
function initializeSheet_() {
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);

  let s1 = ss.getSheetByName(CONFIG.SHEET_NAME_PDF) || ss.insertSheet(CONFIG.SHEET_NAME_PDF);
  s1.getRange(1, 1, 1, 10).setValues([['日期', '標題(AI生成)', '原文標題', '來源期刊', '產品標籤', '研究重點摘要', '重點摘要條列', '研究結論', '原始連結', '週報精選(標★)']]).setBackground('#0F2744').setFontColor('white').setFontWeight('bold');
  [90, 240, 260, 150, 80, 300, 280, 280, 140, 100].forEach((w, i) => s1.setColumnWidth(i + 1, w));
  s1.setFrozenRows(1);

  let s2 = ss.getSheetByName(CONFIG.SHEET_NAME_NEWS) || ss.insertSheet(CONFIG.SHEET_NAME_NEWS);
  s2.getRange(1, 1, 1, 8).setValues([['情報編號', '新聞/情報標題', '情報日期', '產品標籤', '情報摘要', '業務對話切入點', '新聞來源連結', '週報精選(標★)']]).setBackground('#1A73E8').setFontColor('white').setFontWeight('bold');
  [120, 300, 100, 90, 300, 260, 150, 110].forEach((w, i) => s2.setColumnWidth(i + 1, w));
  s2.setFrozenRows(1);

  let s3 = ss.getSheetByName(CONFIG.SHEET_NAME_RSS) || ss.insertSheet(CONFIG.SHEET_NAME_RSS);
  s3.getRange(1, 1, 1, 8).setValues([['頻道名稱 (僅供辨識)', 'RSS 連結 (必填)', '產品標籤 (如 產品A)', '狀態 (填寫 停用)', '最後檢查時間', '取得筆數', '健檢狀態', '詳細訊息']]).setBackground('#0d7a6e').setFontColor('white').setFontWeight('bold');
  [150, 400, 100, 90, 130, 80, 180, 280].forEach((w, i) => s3.setColumnWidth(i + 1, w));
  s3.setFrozenRows(1);

  initBidSheet_(ss.getSheetByName(CONFIG.SHEET_NAME_BID) || ss.insertSheet(CONFIG.SHEET_NAME_BID));   // 政府標案表

  initManualSheet_(ss);    // 手動投稿表
  initSettingsSheet_(ss);  // 系統設定表（週報排程/精選則數）
}

function applyRowStyle_(sheet) {
  const lr = sheet.getLastRow(), lc = sheet.getLastColumn();
  sheet.getRange(lr, 1, 1, lc).setWrap(true).setVerticalAlignment('top').setFontSize(10).setFontColor('#3C4043');
  sheet.setRowHeight(lr, 120);
}

// ================================================================
// 【設定表】系統設定（週報排程、精選則數）
// ================================================================
function initSettingsSheet_(ss) {
  const sh = ss.getSheetByName('系統設定') || ss.insertSheet('系統設定');
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, 3).setValues([['設定項目', '設定值', '說明']]).setBackground('#334155').setFontColor('white').setFontWeight('bold');
    [220, 260, 360].forEach((w, i) => sh.setColumnWidth(i + 1, w));
    sh.setFrozenRows(1);
  }
  // 缺哪列補哪列（不覆蓋既有值）；舊表也能自動補上新設定
  ensureSetting_(sh, '週報發送-星期', 1, '1=週一 2=週二 … 7=週日');
  ensureSetting_(sh, '週報發送-時間', 8, '0~23（點）。例：8 = 早上 8 點');
  ensureSetting_(sh, '週報精選-則數', 3, '精選總則數：人工在「週報精選(標★)」欄打★者一定全部保留；不足此數時，系統再依相關性自動補滿（只補文獻/情報）');
  ensureSetting_(sh, '週報每區最多則數', 5, '每個區塊（文獻/情報/標案）最多列幾則，避免信太長；沒列到的下週接續寄');
  ensureSetting_(sh, '週報正式收件人', '', '正式週報寄給誰；多個用逗號分隔，例：a@x.com, b@y.com。留空＝用程式內 NOTIFY_EMAILS');
  ensureSetting_(sh, '週報測試收件人', 'you@example.com', '「測試寄送」只會寄到這裡（可改）');
  ensureSetting_(sh, '週報標題-後綴', '', '接在信件標題「知識週報｜日期」後面（可留空）。例：本週重點');
  ensureSetting_(sh, '電子報-標題排除詞', (CONFIG.NEWSLETTER_EXCLUDE || []).join(', '), '逗號分隔。電子報標題含這些字就不收（填與你無關的主題）。可自行加減；留空＝用程式內建預設');
  return sh;
}
// 讀電子報標題排除詞：優先吃「系統設定」那列(逗號分隔)，空則回退程式內建 CONFIG.NEWSLETTER_EXCLUDE
function getNewsletterExclude_() {
  const raw = String(getSetting_('電子報-標題排除詞', '') || '').trim();
  const list = raw ? raw.split(/[,，、;；\n]+/).map(s => s.trim().toLowerCase()).filter(Boolean) : [];
  return list.length ? list : (CONFIG.NEWSLETTER_EXCLUDE || []).map(w => String(w).toLowerCase());
}
// 確保某設定列存在：已存在就不動、不存在才新增
function ensureSetting_(sh, key, dflt, note) {
  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) { if (String(rows[i][0]).trim() === key) return; }
  sh.appendRow([key, dflt, note || '']);
}
// 讀收件人：吃「系統設定」某列（可逗號/分號/空白分隔多個）；空則回退預設陣列
function getRecipients_(key, fallbackArr) {
  const raw = String(getSetting_(key, '') || '').trim();
  const list = raw ? raw.split(/[,;，；、\s]+/).map(s => s.trim()).filter(e => e.indexOf('@') > 0) : [];
  return list.length ? list : (fallbackArr || []).filter(e => e);
}
function getSetting_(key, dflt) {
  try {
    const sh = SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheetByName('系統設定');
    if (!sh) return dflt;
    const rows = sh.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === key) { const v = rows[i][1]; return (v === '' || v == null) ? dflt : v; }
    }
    return dflt;
  } catch (e) { return dflt; }
}
// 依「系統設定」建立/更新每週週報排程（無彈窗；供 setup 與選單共用）
function scheduleDigest_() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'sendWeeklyDigest') ScriptApp.deleteTrigger(t); });
  const wd = Math.max(1, Math.min(7, parseInt(getSetting_('週報發送-星期', 1), 10) || 1));
  const hr = parseInt(getSetting_('週報發送-時間', 8), 10); const hour = isNaN(hr) ? 8 : Math.max(0, Math.min(23, hr));
  const days = [null, ScriptApp.WeekDay.MONDAY, ScriptApp.WeekDay.TUESDAY, ScriptApp.WeekDay.WEDNESDAY, ScriptApp.WeekDay.THURSDAY, ScriptApp.WeekDay.FRIDAY, ScriptApp.WeekDay.SATURDAY, ScriptApp.WeekDay.SUNDAY];
  ScriptApp.newTrigger('sendWeeklyDigest').timeBased().everyWeeks(1).onWeekDay(days[wd]).atHour(hour).create();
  return { wd, hour };
}
function enableWeeklyDigest(evt) { requireAdmin_(evt);
  const s = scheduleDigest_();
  const zh = ['', '一', '二', '三', '四', '五', '六', '日'];
  try { SpreadsheetApp.getUi().alert('✅ 已開啟每週自動週報', `排程：每週${zh[s.wd]} ${s.hour} 點自動寄送。\n\n要改時間 → 到「系統設定」表改「週報發送-星期/時間」的值 → 再點一次本項即可。`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}
function disableWeeklyDigest(evt) { requireAdmin_(evt);
  let n = 0; ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'sendWeeklyDigest') { ScriptApp.deleteTrigger(t); n++; } });
  try { SpreadsheetApp.getUi().alert('⏸ 已關閉自動週報', `已移除 ${n} 個週報排程。\n要臨時寄一次可用「立即寄送週報」。`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

// ================================================================
// 【模組三】每週 Gmail 業務週報（⭐本週精選 + 全部；手動標★或自動挑選）
// ================================================================
function sendWeeklyDigest(evt) { requireAdmin_(evt); buildAndSendDigest_(false); }   // 正式：寄給全體 + 記錄「已寄」（排程呼叫此函式；事件參數用來確認真的是排程觸發）
function sendDigestTest(evt) { requireAdmin_(evt); buildAndSendDigest_(true);  }   // 測試：只寄給自己 + 不記錄、不影響正式週報
function buildAndSendDigest_(isTest) {
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const pdfSheet = ss.getSheetByName(CONFIG.SHEET_NAME_PDF);
  const newsSheet = ss.getSheetByName(CONFIG.SHEET_NAME_NEWS);
  const bidSheet = ss.getSheetByName(CONFIG.SHEET_NAME_BID);

  // 以「標題列名稱」定位欄位，容錯各版本結構
  function findCol(H, ...names) { for (const nm of names) { const i = H.findIndex(h => String(h).indexOf(nm) >= 0); if (i >= 0) return i; } return -1; }
  function toTs(v) { try { const d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? 0 : d.getTime(); } catch (e) { return 0; } }
  const within7 = ts => ts && ((Date.now() - ts) / 86400000 <= 7);

  function readSheet(sheet, type) {
    if (!sheet || sheet.getLastRow() < 2) return [];
    const rows = sheet.getDataRange().getValues(), H = rows[0];
    const cD = findCol(H, '日期'), cT = findCol(H, '標題'), cTag = findCol(H, '標籤'),
      cS = findCol(H, '摘要', '研究重點'), cC = findCol(H, '結論'), cU = findCol(H, '連結'), cP = findCol(H, '精選');
    return rows.slice(1).map((r, i) => ({ r: r, rowNum: i + 2 })).filter(x => x.r[cT]).map(({ r, rowNum }) => {
      const summary = String(r[cS] || ''), conclusion = cC >= 0 ? String(r[cC] || '') : '';
      return {
        type, ts: toTs(r[cD]),
        tag: String(r[cTag] || '') || (type === 'pdf' ? '文獻' : '情報'),
        title: String(r[cT] || ''), summary: summary, conclusion: conclusion,
        url: cU >= 0 ? r[cU] : '',
        picked: cP >= 0 && /★|⭐|\*/.test(String(r[cP] || '')),   // 只有 ★/⭐/＊ 才算人工精選；寫回「已發 日期」後就不再是精選
        score: scoreRelevance_(r[cT] + ' ' + summary + ' ' + conclusion).score,
        _sh: sheet, _r: rowNum, _pc: cP + 1
      };
    }).filter(x => within7(x.ts) || x.picked);   // 7 天內自動收；打★者不受 7 天限制（人工指定一定保留）
  }

  // 標案讀取（不做時間窗；入選與否交給 bidEligible 判斷）
  function readBids(sheet) {
    if (!sheet || sheet.getLastRow() < 2) return [];
    const rows = sheet.getDataRange().getValues(), H = rows[0];
    const cD = findCol(H, '公告日期', '日期'), cT = findCol(H, '標案名稱', '名稱'),
      cOrg = findCol(H, '招標機關', '機關'), cSt = findCol(H, '標案狀態', '狀態'), cAmt = findCol(H, '金額'),
      cCat = findCol(H, '標的分類', '分類'), cTag = findCol(H, '產品標籤', '標籤'), cU = findCol(H, '連結'),
      cId = findCol(H, '編號'), cP = findCol(H, '精選');
    return rows.slice(1).map((r, i) => ({ r: r, rowNum: i + 2 })).filter(x => x.r[cT]).map(({ r, rowNum }) => ({
      type: 'bid', ts: toTs(cD >= 0 ? r[cD] : ''),
      title: String(r[cT] || ''), org: String(cOrg >= 0 ? r[cOrg] : ''), status: String(cSt >= 0 ? r[cSt] : ''),
      amount: String(cAmt >= 0 ? r[cAmt] : ''), category: String(cCat >= 0 ? r[cCat] : ''),
      product: String(cTag >= 0 ? r[cTag] : ''), url: cU >= 0 ? r[cU] : '', bidId: String(cId >= 0 ? r[cId] : ''),
      picked: cP >= 0 && /★|⭐|\*/.test(String(r[cP] || '')),
      _sh: sheet, _r: rowNum, _pc: cP + 1
    }));
  }
  // 標案入選週報：還沒決標（招標中/意向徵詢/已截止/流標）或 本月結標（已決標且公告在本月）
  function bidEligible(b) {
    const s = b.status || '';
    if (s.indexOf('決標') < 0) return true;
    if (!b.ts) return false;
    const d = new Date(b.ts), n = new Date();
    return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
  }

  const pdfAll = readSheet(pdfSheet, 'pdf');
  const newsAll = readSheet(newsSheet, 'news');
  const bidAll = readBids(bidSheet).filter(b => bidEligible(b) || b.picked);   // 打★的標案不受「本月/決標」限制

  // 【不重複發】濾掉先前週報已寄過的項目（記錄存 Script Properties，保留 90 天）
  const sentMap = digestSentMap_();
  const keyOf = it => (it.type === 'bid' ? 'b:' + (it.bidId || stripUrl_(it.url) || normalizeTitle_(it.title))
    : it.type === 'news' ? 'n:' + (stripUrl_(it.url) || normalizeTitle_(it.title))
    : 'p:' + (stripUrl_(it.url) || normalizeTitle_(it.title)));
  const unsent = arr => arr.filter(it => !sentMap[keyOf(it)]);
  // 測試與正式都排除「先前已寄過」的項目（測試＝正式的真實預覽；測試仍不會記錄已寄）
  const byNew = arr => arr.slice().sort((a, b) => b.ts - a.ts);   // 新到舊
  // 本週「還沒寄過」的全部（標題括號＝這個全部則數，讓你知道當週產量）
  const pdfUnsent  = byNew(unsent(pdfAll));
  const newsUnsent = byNew(unsent(newsAll));
  const bidUnsent  = byNew(unsent(bidAll));
  // 信裡每類別只放最新 SEC 張「有文字」的精選卡，其餘引導到知識中心
  const SEC = parseInt(getSetting_('週報每區最多則數', 5), 10) || 5;
  const pdfItems  = pdfUnsent.slice(0, SEC);
  const newsItems = newsUnsent.slice(0, SEC);
  const bidItems  = bidUnsent.slice(0, SEC);
  if (pdfUnsent.length === 0 && newsUnsent.length === 0 && bidUnsent.length === 0) {
    if (isTest) { try { SpreadsheetApp.getUi().alert('沒有可寄的項目', '目前沒有符合條件的文獻/情報/標案可放進週報。', SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {} }
    return;   // 正式模式：沒有新項目就靜默不寄
  }
  const today = Utilities.formatDate(new Date(), 'GMT+8', 'yyyy/MM/dd');

  // ⭐ 本週精選：人工＋自動並存。你在「週報精選(標★)」欄打★的（文獻/情報/標案都算）一定全部放最上面；
  //   不足 N 則時，系統再依相關性分數自動補滿（只補文獻/情報），所以精選永遠不空、人工又永遠優先。
  const N = parseInt(getSetting_('週報精選-則數', 3), 10) || 3;
  const manual = pdfAll.concat(newsAll).concat(bidAll).filter(x => x.picked).sort((a, b) => b.ts - a.ts);  // 人工★：不受每區 5 則、7 天、已發過限制，一律精選
  const manualKeys = {};
  manual.forEach(f => { manualKeys[keyOf(f)] = true; });
  const autoFill = pdfItems.concat(newsItems)
    .filter(it => !manualKeys[keyOf(it)])
    .sort((a, b) => (b.score - a.score) || (b.ts - a.ts))
    .slice(0, Math.max(0, N - manual.length));   // 只補到湊滿 N 則
  const featured = manual.concat(autoFill);
  const pickMode = (manual.length && autoFill.length) ? '人工＋自動精選'
    : manual.length ? '人工精選' : '系統依相關性自動挑選';

  // ⭐精選挑走的，下面各區就不再重複顯示
  const featKeys = {};
  featured.forEach(f => { featKeys[keyOf(f)] = true; });
  const pdfShow  = pdfItems.filter(it => !featKeys[keyOf(it)]);
  const newsShow = newsItems.filter(it => !featKeys[keyOf(it)]);
  const bidShow  = bidItems.filter(it => !featKeys[keyOf(it)]);
  const featPdf  = featured.filter(f => f.type === 'pdf').length;
  const featNews = featured.filter(f => f.type === 'news').length;
  const featBid  = featured.filter(f => f.type === 'bid').length;

  function card(i) {
    const color = i.type === 'pdf' ? '#0d7a6e' : '#1a73e8';
    return `<div style="margin:0 0 16px;padding:12px 14px;border:1px solid #e5e7eb;border-radius:8px;">
      <a href="${i.url}" style="color:#0F2744;font-weight:bold;text-decoration:none;font-size:15px;">${i.title}</a>
      <span style="font-size:11px;background:${color};color:#fff;padding:2px 8px;border-radius:10px;margin-left:6px;">${i.tag}</span>
      <div style="font-size:13px;color:#555;margin-top:6px;line-height:1.6;">${String(i.summary).substring(0, 120)}…</div>
      ${i.conclusion ? `<div style="font-size:13px;margin-top:8px;padding:8px 10px;background:#eef5f3;border-radius:6px;"><b>研究結論：</b>${i.conclusion}</div>` : ''}
    </div>`;
  }
  function section(title, items, color, fullCount, shownElsewhere) {
    if (!items.length) return '';
    // 未在信中出現的則數 = 本週全部 − 本區卡片 − 已放到⭐精選的同類卡片
    const notShown = Math.max(0, fullCount - items.length - (shownElsewhere || 0));
    const more = notShown > 0
      ? `<div style="font-size:12px;color:#888;margin:-2px 0 18px;padding-left:2px;">＋另有 ${notShown} 則本週新增，請至 <a href="${webUrl}" style="color:#0d7a6e;font-weight:bold;">知識中心</a> 查看</div>`
      : '';
    return `<h3 style="color:${color};border-bottom:2px solid ${color};padding-bottom:6px;">${title}（${fullCount}）</h3>` + items.map(card).join('') + more;
  }
  // 標案卡片（結構化：機關/金額/分類/產品對應）
  function bidCard(b) {
    // 信件只呈現標案資訊；查看/連結到政府電子採購網都在「知識中心」網站上做（信末有大按鈕）
    return `<div style="margin:0 0 12px;padding:12px 14px;border:1px solid #e5e7eb;border-radius:8px;">
      <span style="color:#0F2744;font-weight:bold;font-size:15px;">${b.title}</span>
      <span style="font-size:11px;background:#7a4e0d;color:#fff;padding:2px 8px;border-radius:10px;margin-left:6px;">${b.status || '標案'}</span>
      <div style="font-size:13px;color:#555;margin-top:6px;line-height:1.7;">
        <b>機關：</b>${b.org || '—'}　<b>金額：</b>${b.amount || '未公開'}<br>
        <b>標的分類：</b>${b.category || '—'}　<b>產品對應：</b>${b.product || '—'}
      </div>
    </div>`;
  }
  function bidSection(items, fullCount, shownElsewhere) {
    if (!items.length) return '';
    const notShown = Math.max(0, fullCount - items.length - (shownElsewhere || 0));
    const more = notShown > 0
      ? `<div style="font-size:12px;color:#888;margin:-2px 0 18px;padding-left:2px;">＋另有 ${notShown} 件本月標案，請至 <a href="${webUrl}" style="color:#7a4e0d;font-weight:bold;">知識中心</a> 查看</div>`
      : '';
    return `<h3 style="color:#7a4e0d;border-bottom:2px solid #7a4e0d;padding-bottom:6px;">本月標案（${fullCount}）</h3>` + items.map(bidCard).join('') + more;
  }
  const featuredHtml = featured.length
    ? `<div style="background:#fffdf5;border:1px solid #f0e2b8;border-radius:10px;padding:14px 16px 4px;margin-bottom:20px;">
         <h3 style="color:#b8860b;margin:0 0 10px;">⭐ 本週精選（${featured.length}）<span style="font-size:12px;color:#999;font-weight:normal;">${pickMode}</span></h3>
         ${featured.map(f => f.type === 'bid' ? bidCard(f) : card(f)).join('')}
       </div>` : '';

  // 網址直接寫死，避免因 CONFIG 沒更新到而連結消失（CONFIG.WEBAPP_URL 有填就優先用）
  const baseUrl = CONFIG.WEBAPP_URL || 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec';
  // 加 openExternalBrowser=1：在 LINE 內點連結時，LINE 會改用手機預設瀏覽器(Chrome/Safari)開，避免內建瀏覽器卡住
  const webUrl = baseUrl + (baseUrl.indexOf('?') >= 0 ? '&' : '?') + 'openExternalBrowser=1';
  const htmlBody = `<div style="font-family:-apple-system,Arial,sans-serif;max-width:640px;margin:auto;">
    <h2 style="color:#0F2744;border-left:6px solid #0d7a6e;padding-left:10px;">知識週報｜${today}</h2>
    <p style="color:#888;font-size:13px;margin-bottom:4px;">本週共 ${pdfUnsent.length + newsUnsent.length + bidUnsent.length} 則（含本月標案 ${bidUnsent.length} 件）　醫學文獻新知（${pdfUnsent.length}）　市場情報（${newsUnsent.length}），下方每類精選 ${SEC} 則，其餘可點 <a href="${webUrl}" style="color:#0d7a6e;font-weight:bold;text-decoration:none;">知識中心</a> 看全部。</p>
    <p style="font-size:12px;color:#888;margin-top:0;">附上網址：<a href="${webUrl}" style="color:#0d7a6e;word-break:break-all;">${webUrl}</a></p>
    <p style="font-size:12px;color:#b0413e;margin:4px 0 0;background:#fdecea;border:1px solid #f5c6c2;border-radius:6px;padding:8px 10px;"><b>【手機開啟提醒】</b>請務必「複製」網址至 Chrome 或 Safari 開啟，請勿用 LINE 內建瀏覽器打開，以免畫面卡住無法滑動。</p>
    ${featuredHtml}
    ${bidSection(bidShow, bidUnsent.length, featBid)}
    ${section('醫學文獻新知', pdfShow, '#0d7a6e', pdfUnsent.length, featPdf)}
    ${section('市場情報', newsShow, '#1a73e8', newsUnsent.length, featNews)}
    <div style="text-align:center;margin:24px 0 8px;">
      <a href="${webUrl}" style="display:inline-block;padding:11px 26px;background:#0F2744;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:14px;">開啟知識中心</a>
    </div>
  </div>`;

  const recipients = isTest
    ? getRecipients_('週報測試收件人', ['you@example.com'])
    : getRecipients_('週報正式收件人', CONFIG.NOTIFY_EMAILS.filter(e => e));
  const titleSuffix = String(getSetting_('週報標題-後綴', '') || '').trim();
  const subject = (isTest ? '【測試】' : '') + '知識週報｜' + today + (titleSuffix ? ' ' + titleSuffix : '');
  // 一封信、全部收件人放「密件副本 BCC」群發：寄件備份只留一封、收件人彼此看不到名單
  if (recipients.length) {
    const meEmail = (Session.getActiveUser().getEmail() || recipients[0]);   // 收件者(To)＝自己，其餘全放 BCC
    try { GmailApp.sendEmail(meEmail, subject, '', { htmlBody: htmlBody, bcc: recipients.join(',') }); } catch (e) {}
  }

  if (isTest) {
    try { SpreadsheetApp.getUi().alert('🧪 測試信已寄出', '只寄到測試收件人：\n' + (recipients.join('、') || '（未設定，請到「系統設定」填「週報測試收件人」）') + '\n\n沒有寄給正式名單、也沒有標記成「已寄」，不影響正式週報。', SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
  } else {
    // 正式：把「本週抓到的全部」都記為已寄（不只信裡那 5 張），下週括號數字才會是真正的「本週新抓到」。
    // 沒放進信裡的仍在知識中心可查，不會遺失。
    pdfUnsent.concat(newsUnsent).concat(bidUnsent).forEach(it => { sentMap[keyOf(it)] = Date.now(); });
    digestSentSave_(sentMap);
    // 人工★精選寄出後：把該列「週報精選(標★)」欄的★清掉、改寫「已發 日期」（下次不再精選，且你看得到何時寄出）
    manual.forEach(f => {
      if (f._sh && f._pc && f._r) { try { f._sh.getRange(f._r, f._pc).setValue('已發 ' + today); } catch (e) {} }
    });
  }
}

// 週報「已寄項目」記錄（存 Script Properties，key→寄送時間；保留 90 天避免無限膨脹）
function digestSentMap_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('DIGEST_SENT') || '{}'); }
  catch (e) { return {}; }
}
function digestSentSave_(map) {
  const cutoff = Date.now() - 90 * 86400000;
  Object.keys(map).forEach(k => { if (map[k] < cutoff) delete map[k]; });
  PropertiesService.getScriptProperties().setProperty('DIGEST_SENT', JSON.stringify(map));
}
// 測試用：清掉「已寄」紀錄，讓下一次寄送重新包含所有符合項目
function resetDigestSent(evt) { requireAdmin_(evt);
  PropertiesService.getScriptProperties().deleteProperty('DIGEST_SENT');
  try { SpreadsheetApp.getUi().alert('✅ 已重置週報寄送紀錄', '下次「立即寄送週報」會重新納入所有符合條件的項目（含之前發過的）。', SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

// ================================================================
// 【模組四】Prompt 與 API
// ================================================================
// ★ 把下面四段提示詞裡的「產品A…產品F」與產品說明換成你自己的 ★（tag 選項要跟 detectProductTag_ 的標籤一致）
function buildPdfPrompt_() {
  return `你是資深的醫學學術業務(MSL)戰略分析師，服務對象是本公司業務團隊。本公司的產品：產品A、產品B、產品C、產品D、產品E、產品F（請換成你自己的產品說明）。最終目的是幫業務「有料、有話題」地與醫師或客戶對話。請分析這篇 PDF，嚴格以純 JSON 輸出，禁用陣列、禁止自問自答、各欄位直接給實質內容、開頭不要有欄位名。
{
 "title": "精鍊專業的繁體中文標題（30字內）。",
 "origTitle": "論文原本的完整標題，直接照抄 PDF 首頁上印的標題（通常為英文），不要翻譯、不要用檔名、不要自己改寫；找不到才留空字串。",
 "source": "期刊名稱與出版年份，格式範例 'Journal Name · 2024'；PDF 上找得到就填，找不到就留空字串。",
 "tag": "從 [產品A, 產品B, 產品C, 產品D, 產品E, 產品F, 其他] 擇一，最貼近本文主題。",
 "summary": "100字內，一段話講清楚：這篇研究做了什麼、對臨床/病人的意義。",
 "dataHighlights": "提取最關鍵的臨床數據（含 P-value、敏感度/特異度、樣本數等），每點用 \\n 換行，只留能說服醫師的硬數據。",
 "conclusion": "這篇研究的主要結論（作者的關鍵結論/發現），1-2 句，忠實反映論文原意；客觀陳述，不要加入與本公司產品的聯想或推論。"
}`;
}

function buildNewsPrompt_(title, content) {
  return `你是本公司的市場情報分析師。本公司的產品：產品A、產品B、產品C、產品D、產品E、產品F（請換成你自己的產品說明）。目標：幫「業務」把新聞轉成一個能跟醫師、客戶或合作單位聊的話題。請閱讀新聞，嚴格以純 JSON 輸出，繁體中文，禁止前言廢話。
【判斷】先判斷這則新聞是否與上述產品、本公司所在產業、相關法規給付或同業競品「真的相關」；若只是蹭關鍵字（例如字面相同但講的是別的事、產品縮寫剛好是股票代號）、財經股價、人事廣告等無關內容，relevant 設 false。
{
 "relevant": true 或 false,
 "tag": "從 [產品A, 產品B, 產品C, 產品D, 產品E, 產品F, 法規政策, 競品動態, 產業動態, 其他] 擇一。",
 "summary": "新聞重點條列，每點換行(\\n)，開頭不要加符號，200字內，只講事實重點。",
 "talkingPoint": "給業務的一句對話切入點（60字內）：面對醫師或客戶，可以怎麼用這則新聞自然開啟話題（例如問對方對此的看法、現況或常見疑問）。要具體、可直接說出口；不要臆測或聲稱這則新聞與本公司產品有關聯。"
}

新聞標題：${title}
新聞內容：${content}`;
}

// 產業電子報：只有「標題」，讓 AI 用產業知識寫出較豐富的「產業情報解讀」
function buildNewsletterPrompt_(title) {
  return `你是本公司的資深產業情報分析師，熟悉本公司所在產業的主要公司與技術（請換成你的產業、主要公司與技術）。本公司的產品：產品A、產品B、產品C、產品D、產品E、產品F（請換成你自己的產品說明）。以下是產業電子報的一則「新聞標題」（沒有內文）。請根據標題本身，加上你對其中提到之公司/技術的既有產業知識，寫出對本公司業務有用的情報解讀。嚴格以純 JSON 輸出、繁體中文、禁止前言廢話。
【重要】只根據標題與你對該公司/技術的通識做「解讀與意義」；【絕對不要編造】標題裡沒有的具體數字、金額、日期、引述或細節。若不確定就講方向性判斷，不要杜撰。
【相關性判斷 — 過濾雜訊】relevant=true 只留下與本公司所在領域「相關」的：上述產品與其相關技術平台、直接競品(如 競品A、競品B等)，或整體產業/市場/法規/併購/募資動態。
relevant=false 用於明顯無關的：其他領域的產品或研究、一般基礎科學研究、與本產業無關的財經或政策。寧可從嚴，把配額留給有用的。
{
 "relevant": true 或 false,
 "summary": "3~5 點條列，每點換行(\\n)、開頭不要加符號：(1)這則在講什麼(白話) (2)涉及的公司/技術是誰、在產業的角色或地位 (3)代表的產業趨勢或意義 (4)與本公司產品或所在領域的關聯(若有)。務實、資訊量足，但不杜撰具體數據。",
 "talkingPoint": "一句話(60字內)給業務的話題切入點：可以怎麼用這則產業動態跟醫師/同業/客戶聊、或看出什麼市場訊號。"
}

新聞標題：${title}`;
}

// 期刊/PubMed RSS：只有標題+摘要（純文字），產出與 PDF 相同的研究級 8 欄結構
function buildLiteratureTextPrompt_(title, abstract) {
  return `你是資深的醫學學術業務(MSL)戰略分析師，服務本公司。本公司的產品：產品A、產品B、產品C、產品D、產品E、產品F（請換成你自己的產品說明）。以下是一篇期刊論文的「標題與摘要」，請據此分析，幫業務與醫師或客戶對話。嚴格以純 JSON 輸出、繁體中文、禁用陣列、禁止前言廢話、各欄位直接給實質內容。
【相關性判斷 — 從嚴】只有當這篇「直接」涉及上述任一產品的主題（該產品檢測的對象、方法、臨床應用或指引）才算相關(relevant=true)。
若只是「沾到邊」——例如同一科別但與上述產品無關的一般臨床研究、與上述產品無關的疾病治療、純方法學/統計、動物實驗、無關的個案報告——一律 relevant 設 false，寧可從嚴。
{
 "relevant": true 或 false,
 "title": "精鍊專業的繁體中文標題（30字內）。",
 "tag": "從 [產品A, 產品B, 產品C, 產品D, 產品E, 產品F, 其他] 擇一。",
 "summary": "100字內，一段話講清楚：這篇研究做了什麼、對臨床/病人的意義。",
 "dataHighlights": "提取關鍵數據（P-value、敏感度/特異度、樣本數等），每點用 \\n 換行；摘要若無數據則寫 2-3 個重點發現。",
 "conclusion": "這篇研究的主要結論（作者的關鍵結論/發現），1-2 句，忠實反映論文原意；客觀陳述，不要加入與本公司產品的聯想或推論。"
}

論文標題：${title}
論文摘要：${abstract}`;
}

// 回傳 { data, quotaExceeded }；讓呼叫端可在配額耗盡時停下並提示
function callGeminiTextEx_(prompt) {
  try {
    const payload = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } };
    const apiResult = callGeminiWithRetry_(payload);
    if (!apiResult.ok) return { data: null, quotaExceeded: !!apiResult.quotaExceeded };
    const data = JSON.parse(JSON.parse(apiResult.text).candidates[0].content.parts[0].text.replace(/```json/gi, '').replace(/```/g, '').trim());
    return { data: data, quotaExceeded: false };
  } catch (e) { return { data: null, quotaExceeded: false }; }
}
function callGeminiText_(prompt) { return callGeminiTextEx_(prompt).data; }

// ================================================================
// 【模組五】工具、RSS 解析、健檢、選單與排程
// ================================================================
// ★ 把這裡換成你自己的產品與關鍵字 ★
//   每行一個產品：文字命中 regex 就回傳該產品標籤（由上往下，先命中先贏）；都沒命中回傳 '文獻'。
//   英文縮寫容易誤中其他單字，請像產品A那樣用 \b…\b 做「整字比對」（c 是轉成大寫後的文字）。
function detectProductTag_(t) {
  const s = (t || '').toString(); const c = s.toUpperCase();
  if (/產品A|產品A關鍵字1|產品A關鍵字2/.test(s) || /\bPRODUCT-A\b/.test(c)) return '產品A';
  if (/產品B|產品B關鍵字1|產品B關鍵字2/i.test(s)) return '產品B';
  if (/產品C|產品C關鍵字1|產品C關鍵字2/i.test(s)) return '產品C';
  if (/產品D|產品D關鍵字1|產品D關鍵字2/i.test(s)) return '產品D';
  if (/產品E|產品E關鍵字1|產品E關鍵字2/i.test(s)) return '產品E';
  if (/產品F|產品F關鍵字1|產品F關鍵字2/i.test(s)) return '產品F';
  return '文獻';
}

function parseRSSFeed_(u) {
  const res = UrlFetchApp.fetch(u, { muteHttpExceptions: true, followRedirects: true });
  const httpCode = res.getResponseCode();
  if (httpCode !== 200) throw new Error(`HTTP ${httpCode} (網址無回應或失效)`);
  const xml = res.getContentText();
  if (!xml || xml.length < 50) throw new Error('回應內容過短，可能不是 RSS');

  let doc;
  try { doc = XmlService.parse(xml); } catch (e) { throw new Error('XML 格式錯誤，無法解析'); }
  const root = doc.getRootElement();
  const items = [];

  // ① RSS 2.0：channel > item（無命名空間）
  const channel = root.getChild('channel');
  if (channel) {
    channel.getChildren('item').forEach(e => {
      items.push({ title: e.getChildText('title') || '', link: e.getChildText('link') || '', description: e.getChildText('description') || '', pubDate: e.getChildText('pubDate') || '', guid: e.getChildText('guid') || '' });
    });
  }
  if (items.length) return items;

  // ② RSS 1.0 / RDF：<item> 掛在根節點下，屬 rss1.0 命名空間，日期用 dc:date
  //    （許多學術期刊如 Genetics in Medicine、部分 Elsevier 期刊採此格式）
  const rss1Ns = XmlService.getNamespace('http://purl.org/rss/1.0/');
  const dcNs   = XmlService.getNamespace('http://purl.org/dc/elements/1.1/');
  root.getChildren('item', rss1Ns).forEach(e => {
    items.push({
      title: e.getChildText('title', rss1Ns) || '',
      link: e.getChildText('link', rss1Ns) || '',
      description: e.getChildText('description', rss1Ns) || '',
      pubDate: e.getChildText('date', dcNs) || ''
    });
  });
  if (items.length) return items;

  // ③ Atom：feed > entry
  const atomNs = XmlService.getNamespace('http://www.w3.org/2005/Atom');
  root.getChildren('entry', atomNs).forEach(e => {
    let link = '';
    const linkEl = e.getChild('link', atomNs);
    if (linkEl) { const h = linkEl.getAttribute('href'); link = h ? h.getValue() : (linkEl.getText() || ''); }
    items.push({ title: e.getChildText('title', atomNs) || '', link: link, description: e.getChildText('summary', atomNs) || e.getChildText('content', atomNs) || '', pubDate: e.getChildText('published', atomNs) || e.getChildText('updated', atomNs) || '' });
  });
  return items;
}

function testRSSFeeds(evt) { requireAdmin_(evt);
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const sheetRss = ss.getSheetByName(CONFIG.SHEET_NAME_RSS);
  if (!sheetRss) { try { SpreadsheetApp.getUi().alert('找不到 RSS設定 工作表'); } catch (e) {} return; }

  const rssData = sheetRss.getDataRange().getValues().slice(1);
  const now = Utilities.formatDate(new Date(), 'GMT+8', 'yyyy/MM/dd HH:mm');
  let okCount = 0, failCount = 0, skipCount = 0, bandwidthHit = false;
  const windowDays = CONFIG.NEWS_DAYS_WINDOW;

  for (let idx = 0; idx < rssData.length; idx++) {
    const r = rssData[idx], row = idx + 2;
    const url = r[1] ? r[1].toString() : '', status = r[3];
    if (status === '停用') { sheetRss.getRange(row, 5, 1, 4).setValues([[now, '', '⏸ 已停用', '']]); skipCount++; continue; }
    if (!url.startsWith('http')) { sheetRss.getRange(row, 5, 1, 4).setValues([[now, '', '❌ 連結格式錯', 'B 欄必須 http(s):// 開頭']]); failCount++; continue; }
    if (bandwidthHit) { sheetRss.getRange(row, 5, 1, 4).setValues([[now, '', '⏭ 暫停測試', '前面遭遇 GAS 頻寬限流，請 5 分鐘後重跑']]); continue; }

    try {
      const items = parseRSSFeed_(url);
      const fresh = items.filter(it => { const d = new Date(it.pubDate); return !isNaN(d.getTime()) && (Date.now() - d.getTime()) / 86400000 <= windowDays; });
      const total = items.length, freshN = fresh.length;
      if (total === 0) { sheetRss.getRange(row, 5, 1, 4).setValues([[now, 0, '⚠️ Feed 為空', '此 RSS 無文章']]); failCount++; }
      else if (freshN === 0) { sheetRss.getRange(row, 5, 1, 4).setValues([[now, total, `⚠️ 無 ${windowDays} 天內新文`, `全部 ${total} 篇都超過 ${windowDays} 天`]]); failCount++; }
      else { sheetRss.getRange(row, 5, 1, 4).setValues([[now, total, `✅ 正常 (${freshN}/${total})`, `最新：${(fresh[0].title || '').substring(0, 50)}`]]); okCount++; }
    } catch (e) {
      const msg = e.message || String(e);
      if (msg.indexOf('頻寬') >= 0 || msg.toLowerCase().indexOf('bandwidth') >= 0 || msg.toLowerCase().indexOf('quota') >= 0) {
        sheetRss.getRange(row, 5, 1, 4).setValues([[now, '', '🚦 GAS 頻寬限流', '非 RSS 壞掉，是 Apps Script 速率限制，5 分鐘後重跑']]); bandwidthHit = true; failCount++;
      } else { sheetRss.getRange(row, 5, 1, 4).setValues([[now, '', '❌ 連線失敗', msg]]); failCount++; }
    }
    Utilities.sleep(1500);
  }
  applyRssStatusColors_(sheetRss);
  try { SpreadsheetApp.getUi().alert('📡 RSS 健檢完成', `✅ 正常：${okCount}\n❌ 失敗：${failCount}\n⏸ 停用：${skipCount}\n\n詳見「RSS設定」E~H 欄。`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

function applyRssStatusColors_(sheetRss) {
  const lastRow = sheetRss.getLastRow();
  if (lastRow < 2) return;
  const statusRange = sheetRss.getRange(2, 7, lastRow - 1, 1);
  const bgColors = statusRange.getValues().map(r => {
    const s = (r[0] || '').toString();
    if (s.startsWith('✅')) return ['#d4edda'];
    if (s.startsWith('⚠️')) return ['#fff3cd'];
    if (s.startsWith('❌')) return ['#f8d7da'];
    if (s.startsWith('🚦')) return ['#ffe0b2'];
    if (s.startsWith('⏭')) return ['#e3f2fd'];
    if (s.startsWith('⏸')) return ['#e2e3e5'];
    return ['#ffffff'];
  });
  statusRange.setBackgrounds(bgColors);
}

// 清除單一工作表重複列：依標題或去參數網址判重，保留最先出現的一筆（不耗 AI 配額）
function dedupeOneSheet_(sheetName, titleHeaderPref, isNews) {
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 3) return 0;
  const data = sheet.getDataRange().getValues(), H = data[0];
  const titleCol = titleHeaderPref ? H.findIndex(h => String(h).indexOf(titleHeaderPref) >= 0) : -1;
  const urlCol = H.findIndex(h => String(h).indexOf('連結') >= 0);
  const seen = {}, toDelete = [], keptCores = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const rawTitle = titleCol >= 0 ? r[titleCol] : r[1];
    const tk = isNews ? newsTitleKey_(rawTitle) : normalizeTitle_(rawTitle);   // 情報去「- 出處」再比、文獻用原文標題
    const uk = stripUrl_(urlCol >= 0 ? r[urlCol] : '');
    // 情報再多一層「近似重複」比對（跨媒體同一則、標題差幾字）；文獻不做以免誤刪
    const fuzzyDup = isNews && tk && keptCores.some(c => newsTitleClose_(c, tk));
    if ((tk && seen['t:' + tk]) || (uk && seen['u:' + uk]) || fuzzyDup) { toDelete.push(i + 1); }
    else { if (tk) { seen['t:' + tk] = 1; keptCores.push(tk); } if (uk) seen['u:' + uk] = 1; }
  }
  toDelete.sort((a, b) => b - a).forEach(row => sheet.deleteRow(row));
  return toDelete.length;
}
// 一鍵清除「文獻新知庫」＋「市場情報站」的重複
function dedupeLiteratureSheet(evt) { requireAdmin_(evt);
  const lit = dedupeOneSheet_(CONFIG.SHEET_NAME_PDF, '原文標題', false);   // 文獻：原文(英文)標題最穩定
  const news = dedupeOneSheet_(CONFIG.SHEET_NAME_NEWS, '', true);          // 情報：用標題欄(第2欄)，去「- 出處」再比
  try { SpreadsheetApp.getUi().alert('✅ 清除重複完成', `📚 文獻移除 ${lit} 筆\n📰 情報移除 ${news} 筆\n（各保留最早的一筆，不耗 AI 配額）`, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

// 只花 1 次配額，測試 API 金鑰＋免費層是否還能用（關閉付費後用這個確認）
function testGeminiApi(evt) { requireAdmin_(evt);
  const ui = SpreadsheetApp.getUi();
  try { assertConfig_(); } catch (e) { try { ui.alert('❌ 設定未完成', e.message, ui.ButtonSet.OK); } catch (e2) {} return; }
  const r = callGeminiWithRetry_({ contents: [{ parts: [{ text: '回覆兩個字：正常' }] }], generationConfig: { temperature: 0 } });
  let title, msg;
  if (r.ok) {
    title = '✅ API 正常，可以繼續使用';
    msg = 'Gemini 有回應（目前＝免費層，約 20 次/天、5 次/分）。\n模型：' + CONFIG.GEMINI_MODEL + '\n\n關掉付費後金鑰照常運作，不用重辦。';
  } else if (r.quotaExceeded) {
    title = '🛑 金鑰正常，但今天配額用完了';
    msg = '金鑰沒問題，只是今天的免費額度(約 20 次/天)已用盡。\n\n請等「每日重置」後再測——約台灣時間下午 3~4 點（美國太平洋午夜）。\n重置後按同一顆按鈕若顯示✅就代表能繼續用。';
  } else {
    title = '❌ 呼叫失敗（不是每日配額）';
    msg = '錯誤訊息：\n' + r.text + '\n\n• Spend cap breached（支出上限已達）→ 專案還連在「已爆上限的付費帳單」上、沒掉回免費層。請到 console.cloud.google.com/billing/projects 找到該專案 → ⋮ →「停用帳單/取消連結」→ 專案變成無帳單即回免費層\n• API key not valid → 金鑰貼錯或被刪，請到「專案設定 → 指令碼屬性」重設 GEMINI_API_KEY\n• model not found → GEMINI_MODEL 名稱錯\n• SERVICE_DISABLED → 到 Google Cloud 重新「啟用」該專案的 Generative Language API（啟用 API≠綁帳單）';
  }
  try { ui.alert(title, msg, ui.ButtonSet.OK); } catch (e) {}
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🤖 AI 分析')
    .addItem('📄 立即分析 PDF (進件資料夾)', 'processNewPdfs')
    .addItem('🔄 重新分析已處理 PDF (補回文獻)', 'reprocessProcessedPdfs')
    .addItem('📰 立即抓取 RSS', 'fetchNewsRSS')
    .addItem('🏛️ 立即抓取 政府標案 (bidscan)', 'fetchBidRSS')
    .addItem('🔗 回填舊標案連結 (Google→政府電子採購網查詢頁)', 'backfillBidLinks')
    .addItem('🔎 重新判定招標中案 (抓出公開徵求/訪價)', 'recheckBidNotices')
    .addItem('📧 讀取產業電子報', 'fetchNewsletterBulletin')
    .addItem('➕ 手動加入情報 (手動投稿表)', 'addManualEntries')
    .addSeparator()
    .addItem('🔑 測試 API 金鑰 (只用 1 次配額)', 'testGeminiApi')
    .addItem('📡 RSS 健檢 (不耗 AI 配額)', 'testRSSFeeds')
    .addItem('🧹 清除重複 文獻+情報 (不耗 AI 配額)', 'dedupeLiteratureSheet')
    .addSeparator()
    .addItem('✉️ 正式寄送週報 (寄全體＋記錄已寄)', 'sendWeeklyDigest')
    .addItem('🧪 測試寄送週報 (只寄自己＋不記錄)', 'sendDigestTest')
    .addItem('♻️ 重置週報已寄紀錄 (要重發正式信才用)', 'resetDigestSent')
    .addItem('🔁 開啟/更新 每週自動週報', 'enableWeeklyDigest')
    .addItem('⏸ 關閉 自動週報', 'disableWeeklyDigest')
    .addSeparator()
    .addItem('⏰ 初始化排版與排程', 'setupAll')
    .addToUi();
}
function setupAll(evt) { requireAdmin_(evt); assertConfig_(); initializeSheet_(); setupTriggers_(); SpreadsheetApp.getUi().alert('✅ 初始化完成！'); }
function setupTriggers_() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processNewPdfs').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('fetchNewsRSS').timeBased().everyHours(6).create();   // 每 6 小時跑一次；撞配額停了也會自動接續補抓
  ScriptApp.newTrigger('fetchBidRSS').timeBased().everyHours(12).create();   // 政府標案每 12 小時；結構化、不耗 AI 配額
  ScriptApp.newTrigger('fetchNewsletterBulletin').timeBased().everyDays(1).atHour(16).create();  // 產業電子報每天 16 點讀一次（配額重置後優先拿）；去重＋撞配額自動接續
  scheduleDigest_();   // 依「系統設定」表的星期/時間建立週報排程
}

// ================================================================
// 【Web App】前端介面（見 doGet）；資料來源 getWebData
//   ⚠️ 安全：網頁（WebApp.html）只會呼叫 getWebData，它只讀試算表內容、不回傳金鑰、不做任何修改。
//   其他函式不是名稱以底線結尾（網頁叫不到），就是有 requireAdmin_ 守門。新增函式時請照這個規則。
//   不設定 X-Frame-Options 為 ALLOWALL：保持預設，不讓任意網站把這個頁面嵌進去。
// ================================================================
function doGet() {
  const html = HtmlService.createHtmlOutputFromFile('WebApp')
    .setTitle('知識中心')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return html;
}

function getWebData() {
  try {
    const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
    const pdfSheet = ss.getSheetByName(CONFIG.SHEET_NAME_PDF);
    const newsSheet = ss.getSheetByName(CONFIG.SHEET_NAME_NEWS);
    const bidSheet = ss.getSheetByName(CONFIG.SHEET_NAME_BID);
    let pdfs = [], news = [], bids = [];

    function safeDate(v) {
      try {
        if (v === '' || v === null || v === undefined) return { dateStr: '—', ts: 0 };
        const d = v instanceof Date ? v : new Date(v);
        if (isNaN(d.getTime())) return { dateStr: '—', ts: 0 };
        return { dateStr: Utilities.formatDate(d, 'GMT+8', 'MM/dd'), ts: d.getTime() };
      } catch (e) { return { dateStr: '—', ts: 0 }; }
    }

    if (pdfSheet && pdfSheet.getLastRow() > 1) {
      const prows = pdfSheet.getDataRange().getValues(), H = prows[0];
      const f = (...names) => { for (const nm of names) { const i = H.findIndex(h => String(h).indexOf(nm) >= 0); if (i >= 0) return i; } return -1; };
      const cD = f('日期'), cT = f('標題(AI', '標題'), cOrig = f('原文標題'), cJour = f('來源期刊'),
        cTag = f('產品標籤', '標籤'), cS = f('研究重點摘要', '摘要'), cHl = f('重點摘要條列', '條列'),
        cC = f('研究結論', '結論'), cU = f('原始連結', '連結');
      const g = (r, c) => c >= 0 ? String(r[c] || '') : '';
      pdfs = prows.slice(1).filter(r => r[cT]).map(r => {
        const dt = safeDate(r[cD]);
        return { type: 'pdf', dateStr: dt.dateStr, ts: dt.ts, year: dt.ts ? Utilities.formatDate(new Date(dt.ts), 'GMT+8', 'yyyy') : '',
          title: g(r, cT), origTitle: g(r, cOrig), journal: g(r, cJour), tag: g(r, cTag) || '文獻',
          summary: g(r, cS), highlights: g(r, cHl), conclusion: g(r, cC), url: g(r, cU) };
      });
    }
    if (newsSheet && newsSheet.getLastRow() > 1) {
      const rows = newsSheet.getDataRange().getValues();
      const wide = rows[0] && rows[0].length >= 7;   // 相容新(7欄)/舊(5欄)結構
      news = rows.slice(1).filter(r => r[1]).map(r => {
        const dt = safeDate(r[2]);
        return wide
          ? { type: 'news', dateStr: dt.dateStr, ts: dt.ts, title: String(r[1] || ''), tag: String(r[3] || '情報'), summary: String(r[4] || ''), talkingPoint: String(r[5] || ''), url: String(r[6] || '') }
          : { type: 'news', dateStr: dt.dateStr, ts: dt.ts, title: String(r[1] || ''), tag: '情報', summary: String(r[3] || ''), talkingPoint: '', url: String(r[4] || '') };
      });
    }
    if (bidSheet && bidSheet.getLastRow() > 1) {
      const rows = bidSheet.getDataRange().getValues(), H = rows[0];
      const f = (...names) => { for (const nm of names) { const i = H.findIndex(h => String(h).indexOf(nm) >= 0); if (i >= 0) return i; } return -1; };
      const cD = f('公告日期', '日期'), cT = f('標案名稱', '名稱'), cOrg = f('招標機關', '機關'),
        cSt = f('標案狀態', '狀態'), cAmt = f('金額'), cCat = f('標的分類', '分類'),
        cTag = f('產品標籤', '標籤'), cU = f('連結'), cId = f('編號');
      const g = (r, c) => c >= 0 ? String(r[c] || '') : '';
      bids = rows.slice(1).filter(r => r[cT]).map(r => {
        const dt = safeDate(r[cD]);
        return { type: 'bid', dateStr: dt.dateStr, ts: dt.ts,
          title: g(r, cT), org: g(r, cOrg), status: g(r, cSt), amount: g(r, cAmt), category: g(r, cCat),
          tag: g(r, cSt) || '標案', product: g(r, cTag), url: g(r, cU), bidId: g(r, cId) };
      });
    }
    return pdfs.concat(news).concat(bids).sort((a, b) => b.ts - a.ts);
  } catch (e) {
    return [{ type: 'pdf', dateStr: '—', ts: 0, title: '⚠️ 伺服器錯誤：' + e.message, tag: '錯誤', summary: e.toString(), highlights: '', conclusion: '', url: '' }];
  }
}

// ================================================================
// 【金鑰設定】不用寫程式：到「專案設定 → 指令碼屬性」新增 GEMINI_API_KEY（見檔案上方說明）。
//   金鑰絕不要寫進程式碼或網頁。
// ================================================================

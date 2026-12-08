// ╔══════════════════════════════════════════════════════════════╗
// ║  知識庫 API v3                                               ║
// ║  試算表欄位：ID, 日期, 通報人, 問題描述, 錯誤代碼,          ║
// ║              嚴重程度, 原因分析, 解決方案, 狀態,            ║
// ║              標籤, 文件連結                                  ║
// ║                                                              ║
// ║  【部署步驟】                                                ║
// ║  1. 全選 → 貼上此程式碼 → Ctrl+S                           ║
// ║  2. 部署 → 新增部署作業（第一次）                           ║
// ║     或：部署 → 管理部署作業 → ✏️ → 新版本 → 部署（之後）  ║
// ║  3. 類型：網頁應用程式                                       ║
// ║     執行身分：我                                             ║
// ║     存取：所有人                                             ║
// ║  4. 複製 /exec 網址 → 貼到知識庫網頁設定                   ║
// ║  5. 【必做】專案設定 → 指令碼屬性 → 新增 ACCESS_CODE         ║
// ║     （通行碼；沒設定會拒絕所有讀寫）                         ║
// ║                                                              ║
// ║  【測試】                                                    ║
// ║  瀏覽器開：你的網址/exec?action=ping                         ║
// ║  應看到：{"ok":true,"pong":true}                            ║
// ╚══════════════════════════════════════════════════════════════╝

const KB_SHEET = '知識庫';

// 試算表欄位（11 欄）
const KB_COLS = ['ID','日期','通報人','問題描述','錯誤代碼','嚴重程度','原因分析','解決方案','狀態','標籤','文件連結'];

// 中文欄位 → JS 內部 key
const KB_MAP = {
  'ID':       'id',
  '日期':     'date',
  '通報人':   'reporter',
  '問題描述': 'issue',
  '錯誤代碼': 'errorCode',
  '嚴重程度': 'severity',
  '原因分析': 'cause',
  '解決方案': 'solution',
  '狀態':     'status',
  '標籤':     'tags',
  '文件連結': 'sop_doc'
};

// ════════════════════════════════════════
// 入口
// ════════════════════════════════════════
function doGet(e) {
  if (!e || !e.parameter) {
    return jsonOut({ok:false, error:'請從瀏覽器呼叫，不要在編輯器執行 doGet。測試請用 TEST_連線狀態()'});
  }
  return handleReq(e);
}
function doPost(e) {
  if (!e || !e.postData) return jsonOut({ok:false, error:'No POST data'});
  return handleReq(e);
}

function handleReq(e) {
  let action = null, body = {};
  if (e.postData && e.postData.contents) {
    try { body = JSON.parse(e.postData.contents); action = body.action; } catch(_) {}
  }
  if (!action && e.parameter && e.parameter.action) {
    action = e.parameter.action;
  }
  if (!action) {
    return jsonOut({ok:true, pong:true, hint:'?action=ping 測試連線'});
  }

  // ping 只回報「連得上」，不讀任何資料；其餘動作都要先過通行碼
  if (action === 'ping') {
    return jsonOut({ok:true, pong:true, sheet:KB_SHEET, accessCodeSet: !!getAccessCode()});
  }
  const denied = checkAccess(body.code);
  if (denied) return jsonOut(denied);

  try {
    switch (action) {

      case 'read':
      case 'kb_read':
        return jsonOut({ok:true, success:true, records:kbAll()});

      case 'write':
      case 'kb_add':
        kbAdd(body.record || body);
        return jsonOut({ok:true, success:true});

      case 'update':
      case 'kb_update':
        kbUpdate(body.record || body);
        return jsonOut({ok:true, success:true});

      case 'delete':
      case 'kb_delete':
        kbDelete(body.id);
        return jsonOut({ok:true, success:true});

      default:
        return jsonOut({ok:false, error:'Unknown action: ' + action});
    }
  } catch(err) {
    return jsonOut({ok:false, error:err.message});
  }
}

// ════════════════════════════════════════
// 通行碼（安全設定，必做）
//   架設的人到「專案設定 → 指令碼屬性」新增 ACCESS_CODE，值自己訂一組通行碼。
//   沒設定 → 一律拒絕讀寫（避免網址外流就被任何人改資料）。
//   網頁第一次使用會請同事輸入通行碼，存在他自己的瀏覽器裡。
// ════════════════════════════════════════
function getAccessCode() {
  return PropertiesService.getScriptProperties().getProperty('ACCESS_CODE') || '';
}
function checkAccess(code) {
  const need = getAccessCode();
  if (!need) {
    return {ok:false, auth:'not_configured',
      error:'尚未設定通行碼：請架設的人到 Apps Script「專案設定 → 指令碼屬性」新增 ACCESS_CODE，設定前一律拒絕讀寫。'};
  }
  if (!code) return {ok:false, auth:'missing_code', error:'需要通行碼'};
  if (String(code) !== need) return {ok:false, auth:'bad_code', error:'通行碼錯誤'};
  return null;
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ════════════════════════════════════════
// 知識庫操作
// ════════════════════════════════════════
function kbSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(KB_SHEET);
  if (!sh) {
    sh = ss.insertSheet(KB_SHEET);
    sh.getRange(1, 1, 1, KB_COLS.length).setValues([KB_COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function ensureHeader(sh) {
  const cur = sh.getRange(1, 1, 1, KB_COLS.length).getValues()[0];
  if (cur[0] !== KB_COLS[0]) {
    sh.clearContents();
    sh.getRange(1, 1, 1, KB_COLS.length).setValues([KB_COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
}

// 讀取所有紀錄（轉換成 JS 物件，英文 key）
function kbAll() {
  const sh = kbSheet();
  ensureHeader(sh);
  const data = sh.getDataRange().getValues();
  if (data.length < 2) return [];

  return data.slice(1).map(row => {
    const obj = {};
    KB_COLS.forEach((col, i) => {
      const key = KB_MAP[col] || col;
      obj[key] = (row[i] === null || row[i] === undefined) ? '' : String(row[i]);
    });
    // 沒有 ID 的列也保留（試算表可能有空 ID 但有資料的列）
    if (!obj.id && !obj.issue) return null;
    // 標籤轉成陣列
    obj.tags = obj.tags ? obj.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
    return obj;
  }).filter(Boolean);
}

// JS 物件 → Sheets 列
function objToRow(r) {
  return KB_COLS.map(col => {
    const key = KB_MAP[col] || col;
    const v = r[key] !== undefined ? r[key] : r[col];
    if (Array.isArray(v)) return v.join(',');
    return v === null || v === undefined ? '' : String(v);
  });
}

function kbAdd(r) {
  const sh = kbSheet();
  ensureHeader(sh);
  if (!r.id) r.id = Date.now().toString();
  sh.appendRow(objToRow(r));
}

function kbUpdate(r) {
  const sh = kbSheet();
  ensureHeader(sh);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(r.id)) {
      sh.getRange(i + 1, 1, 1, KB_COLS.length).setValues([objToRow(r)]);
      return;
    }
  }
  kbAdd(r);
}

function kbDelete(id) {
  const sh = kbSheet();
  const data = sh.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) {
    if (String(data[i][0]) === String(id)) {
      sh.deleteRow(i + 1);
      return;
    }
  }
}

// ════════════════════════════════════════
// 在編輯器執行的測試函數
// ════════════════════════════════════════
function TEST_連線狀態() {
  Logger.log('試算表：' + SpreadsheetApp.getActiveSpreadsheet().getName());
  Logger.log('分頁：' + KB_SHEET);
  Logger.log('紀錄數：' + kbAll().length);
  Logger.log('✅ 連線正常！請重新部署即可在網頁使用。');
}

function TEST_讀取所有紀錄() {
  const records = kbAll();
  Logger.log('共 ' + records.length + ' 筆');
  Logger.log(JSON.stringify(records.slice(0,3), null, 2));
}

function TEST_新增一筆() {
  kbAdd({
    id: 'TEST_' + Date.now(),
    date: '2026-06-07',
    reporter: '測試',
    issue: '測試新增紀錄',
    errorCode: 'TEST-01',
    severity: '一般',
    cause: '測試原因',
    solution: '測試解決方案',
    status: '已解決',
    tags: ['測試'],
    sop_doc: ''
  });
  Logger.log('✅ 已新增測試紀錄');
}

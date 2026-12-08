// ╔══════════════════════════════════════════════════════════════╗
// ║  排班 API v3 (完整欄位版)                                   ║
// ║                                                              ║
// ║  ★ 固定連接的試算表（不論 Apps Script 綁在哪個檔案）         ║
// ║    試算表ID: YOUR_SPREADSHEET_ID   ║
// ║    部署網址: YOUR_DEPLOYMENT_ID ║
// ║                                                              ║
// ║  【分頁與欄位】                                              ║
// ║  ▸ 人員資料 (8 欄)                                          ║
// ║    人員ID, 姓名, 等級, 班別, 月上限天數,                    ║
// ║    可執行實驗IDs, 備註, 狀態                                 ║
// ║  ▸ 實驗項目 (10 欄)                                         ║
// ║    實驗項目ID, 實驗名稱, 分類類別, 所需等級, 預估工時,       ║
// ║    流程鏈, 週期天數, 所需人數, 前置依賴IDs, 備註             ║
// ║  ▸ 排班_YYYY_MM (8 欄, 由系統自動建立)                      ║
// ║  ▸ 月曆_YYYY_MM (由 make_cal_sheet 動態生成)                ║
// ║                                                              ║
// ║  【部署】                                                    ║
// ║  1. 試算表 → 擴充功能 → Apps Script → 全選貼上 → Ctrl+S    ║
// ║  2. 部署 → 新增部署作業 → 網頁應用程式                      ║
// ║     執行身分:我 / 存取:所有人 → 複製 /exec 網址            ║
// ║  3. 貼到排班網頁設定欄位（或寫入 HTML DEFAULT_GAS_URL）     ║
// ║  4. 【必做】專案設定 → 指令碼屬性 → 新增 ACCESS_CODE         ║
// ║     （通行碼；沒設定會拒絕所有讀寫）                         ║
// ║                                                              ║
// ║  【測試】用 TEST_ 函數，不要直接執行 doGet                   ║
// ╚══════════════════════════════════════════════════════════════╝

// ★ 固定試算表 ID — 不論此 Apps Script 是綁在哪個試算表上，
//   都強制使用這個試算表進行讀寫操作
const SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID';

// ── 分頁名稱 ─────────────────────────────────
const SH_STAFF = '人員資料';
const SH_EXP   = '實驗項目';
const SH_SCHED = '排班_';
const SH_MASTER = '排班總表';   // ★ 新:統一排班資料分頁（所有月份）

// ── 人員資料 (8 欄,加入「等級」) ──────────────
const STAFF_COLS = ['人員ID','姓名','等級','班別','月上限天數','可執行實驗IDs','備註','狀態'];
const STAFF_MAP  = {
  '人員ID':'id', '姓名':'name', '等級':'level', '班別':'shift',
  '月上限天數':'maxDays', '可執行實驗IDs':'expIds',
  '備註':'note', '狀態':'active'
};

// ── 實驗項目 (10 欄,加入「所需等級」「預估工時」「流程鏈」) ──
const EXP_COLS = ['實驗項目ID','實驗名稱','分類類別','所需等級','預估工時','流程鏈','週期天數','所需人數','前置依賴IDs','備註'];
const EXP_MAP  = {
  '實驗項目ID':'id', '實驗名稱':'name', '分類類別':'cat',
  '所需等級':'level', '預估工時':'hours', '流程鏈':'chain',
  '週期天數':'cycle', '所需人數':'headcount',
  '前置依賴IDs':'deps', '備註':'note'
};

// ── 排班 (8 欄, 不變) ────────────────────────
const SCHED_COLS = ['日期','實驗項目ID','實驗項目名稱','指派人員ID(逗號分隔)','指派人員姓名(逗號分隔)','確認排班人','更新時間','備註'];
// 排班總表多一個「月份」欄方便篩選
const MASTER_COLS = ['月份','日期','實驗項目ID','實驗項目名稱','指派人員ID(逗號分隔)','指派人員姓名(逗號分隔)','確認排班人','更新時間','備註'];

// ════════════════════════════════════════════
// doGet / doPost — 不要在編輯器直接執行!
// ════════════════════════════════════════════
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
  if (!action && e.parameter && e.parameter.action) action = e.parameter.action;
  if (!action) return jsonOut({ok:true, pong:true, hint:'?action=ping 測試連線'});

  // ping 只回報「連得上」，不讀任何資料；其餘動作都要先過通行碼
  if (action === 'ping') {
    return jsonOut({ok:true, pong:true, sheets:[SH_STAFF, SH_EXP], accessCodeSet: !!getAccessCode()});
  }
  const denied = checkAccess(body.code);
  if (denied) return jsonOut(denied);

  try {
    switch(action) {

      case 'init':
        return jsonOut({ok:true, data:{
          staff:       staffAll(),
          experiments: expAll(),
          schedMonths: schedListMonths()
        }});

      case 'staff_read':
        return jsonOut({ok:true, data:staffAll()});

      case 'staff_save':
        staffSave(body.staff || []);
        return jsonOut({ok:true, saved:true});

      case 'exp_read':
        return jsonOut({ok:true, data:expAll()});

      case 'exp_save':
        expSave(body.experiments || []);
        return jsonOut({ok:true, saved:true});

      case 'sched_read':
        return jsonOut({ok:true, data:schedRead(body.ym || (e.parameter && e.parameter.ym))});

      case 'sched_commit':
        return jsonOut({ok:true, data:schedCommit(body)});

      case 'sched_commit_full':
        // 一次性:寫入排班總表 + 生成月曆 + 整理分頁
        return jsonOut({ok:true, data:schedCommitFull(body)});

      case 'sched_load':
        return jsonOut(Object.assign({ok:true}, schedLoad(body.ym || (e.parameter && e.parameter.ym))));

      case 'organize_sheets':
        return jsonOut({ok:true, data:organizeSheets()});

      case 'migrate_to_master':
        return jsonOut({ok:true, data:migrateToMasterSheet()});

      case 'list_backups':
        return jsonOut({ok:true, data:listBackups()});

      case 'restore_backup':
        return jsonOut({ok:true, data:restoreFromBackup(body.name || (e.parameter && e.parameter.name))});

      case 'sched_list':
      case 'sched_months':
        return jsonOut({ok:true, data:schedListMonths()});

      case 'list_sheets':
        return jsonOut({ok:true, data:listAllSheets()});

      case 'hide_sheet':
        return jsonOut({ok:true, data:hideOrDeleteSheet(body.name, body.action || 'hide')});

      case 'make_cal':
      case 'make_cal_sheet':
        return jsonOut({ok:true, data:makeCalSheet(body.ym || (e.parameter && e.parameter.ym))});

      default:
        return jsonOut({ok:false, error:'Unknown action: ' + action});
    }
  } catch(err) {
    return jsonOut({ok:false, error:err.message});
  }
}

// ════════════════════════════════════════════
// 通行碼（安全設定，必做）
//   架設的人到「專案設定 → 指令碼屬性」新增 ACCESS_CODE，值自己訂一組通行碼。
//   沒設定 → 一律拒絕讀寫（避免網址外流就被任何人改資料）。
//   網頁第一次使用會請同事輸入通行碼，存在他自己的瀏覽器裡。
// ════════════════════════════════════════════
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
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ════════════════════════════════════════════
// 工具
// ════════════════════════════════════════════
function ss() {
  // 強制使用指定的試算表（不管 Apps Script 綁在哪個檔案）
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}
function getOrCreate(name) { return ss().getSheetByName(name) || ss().insertSheet(name); }

function ensureHeader(sh, cols) {
  const lastCol = Math.max(sh.getLastColumn(), 1);
  const lastRow = sh.getLastRow();

  // 空白分頁 → 直接設定標題
  if (lastRow === 0) {
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#f0f6fd');
    sh.setFrozenRows(1);
    return;
  }

  const cur = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(v => String(v).trim());
  const target = cols.map(String);

  // 完全相符 → 不動
  if (cur.length === target.length && target.every((c, i) => c === cur[i])) return;

  // 標題是新 schema 的前綴（缺尾部欄位）→ 補上新欄位標題，保留資料
  const isPrefix = cur.length < target.length && cur.every((c, i) => c === target[i]);
  if (isPrefix) {
    sh.getRange(1, 1, 1, target.length).setValues([target]).setFontWeight('bold').setBackground('#f0f6fd');
    sh.setFrozenRows(1);
    return;
  }

  // 第一欄相同但中段有變動（schema 改版）→ 改寫標題列，舊資料留著但會錯位
  // 警告:呼叫端（如 staffSave/expSave）會用 clearData 清空後重寫，所以這沒問題
  if (cur[0] === target[0]) {
    sh.getRange(1, 1, 1, target.length).setValues([target]).setFontWeight('bold').setBackground('#f0f6fd');
    sh.setFrozenRows(1);
    return;
  }

  // 完全不認識的標題 → 整個重設（這是新分頁誤用的情況）
  sh.clear();
  sh.getRange(1, 1, 1, target.length).setValues([target]).setFontWeight('bold').setBackground('#f0f6fd');
  sh.setFrozenRows(1);
}

function readAll(sh, cols) {
  ensureHeader(sh, cols);
  const data = sh.getDataRange().getValues();
  if (data.length < 2) return [];
  return data.slice(1).map(row => {
    const o = {};
    cols.forEach((c, i) => { o[c] = row[i] == null ? '' : String(row[i]); });
    return o;
  }).filter(r => r[cols[0]]);
}

function clearData(sh, cols) {
  const l = sh.getLastRow();
  if (l > 1) sh.getRange(2, 1, l-1, cols.length).clearContent();
}

// ════════════════════════════════════════════
// 人員資料
// ════════════════════════════════════════════
function staffAll() {
  const sh = getOrCreate(SH_STAFF);
  ensureHeader(sh, STAFF_COLS);
  return readAll(sh, STAFF_COLS).map(r => {
    const expIdsStr = r['可執行實驗IDs'] || '';
    return {
      id:       r['人員ID']       || '',
      name:     r['姓名']         || '',
      level:    parseInt(r['等級']) || 1,
      shift:    r['班別']         || 'weekday',
      maxDays:  parseInt(r['月上限天數']) || 22,
      expIds:   expIdsStr ? expIdsStr.split(',').map(s=>s.trim()).filter(Boolean) : [],
      note:     r['備註']         || '',
      active:   r['狀態']         || '在職'
    };
  });
}

function staffSave(staffArr) {
  const sh = getOrCreate(SH_STAFF);
  ensureHeader(sh, STAFF_COLS);
  clearData(sh, STAFF_COLS);
  const rows = staffArr.map(r => [
    r.id      || '',
    r.name    || '',
    r.level   || 1,
    r.shift   || 'weekday',
    r.maxDays || 22,
    Array.isArray(r.expIds) ? r.expIds.join(',') : (r.expIds || ''),
    r.note    || '',
    r.active  || '在職'
  ]);
  if (rows.length) sh.getRange(2, 1, rows.length, STAFF_COLS.length).setValues(rows);
}

// ════════════════════════════════════════════
// 實驗項目
// ════════════════════════════════════════════
function expAll() {
  const sh = getOrCreate(SH_EXP);
  ensureHeader(sh, EXP_COLS);
  return readAll(sh, EXP_COLS).map(r => {
    const depsStr = r['前置依賴IDs'] || '';
    return {
      id:        r['實驗項目ID'] || '',
      name:      r['實驗名稱']   || '',
      cat:       r['分類類別']   || 'oth',
      level:     parseInt(r['所需等級']) || 1,
      hours:     parseFloat(r['預估工時']) || 0,
      chain:     r['流程鏈']     || 'other',
      cycle:     parseInt(r['週期天數']) || 0,
      headcount: parseInt(r['所需人數']) || 1,
      deps:      depsStr ? depsStr.split(',').map(s=>s.trim()).filter(Boolean) : [],
      note:      r['備註']       || ''
    };
  });
}

function expSave(expArr) {
  const sh = getOrCreate(SH_EXP);
  ensureHeader(sh, EXP_COLS);
  clearData(sh, EXP_COLS);
  const rows = expArr.map(r => [
    r.id        || '',
    r.name      || '',
    r.cat       || 'oth',
    r.level     || 1,
    r.hours     || 0,
    r.chain     || 'other',
    r.cycle     || 0,
    r.headcount || 1,
    Array.isArray(r.deps) ? r.deps.join(',') : (r.deps || ''),
    r.note      || ''
  ]);
  if (rows.length) sh.getRange(2, 1, rows.length, EXP_COLS.length).setValues(rows);
}

// ════════════════════════════════════════════
// 排班
// ════════════════════════════════════════════
function schedShName(ym) { return SH_SCHED + ym.replace('-','_'); }

function schedListMonths() {
  return ss().getSheets()
    .map(s => s.getName())
    .filter(n => n.startsWith(SH_SCHED) && !n.startsWith('月曆'))
    .map(n => n.replace(SH_SCHED, '').replace('_','-'));
}

// 列出試算表所有分頁的名稱、列數、隱藏狀態，協助診斷多餘分頁
function listAllSheets() {
  const expected = new Set([SH_STAFF, SH_EXP]);
  // 加入 排班_YYYY_MM 與 月曆_YYYY_MM 的合法模式
  return ss().getSheets().map(s => {
    const name = s.getName();
    const isExpected = expected.has(name) ||
      /^排班_\d{4}_\d{2}$/.test(name) ||
      /^月曆_\d{4}_\d{2}$/.test(name);
    return {
      name,
      rows: s.getLastRow(),
      cols: s.getLastColumn(),
      hidden: s.isSheetHidden(),
      isExpected,
      suggestion: isExpected ? '保留' : '可考慮刪除/隱藏'
    };
  });
}

function hideOrDeleteSheet(name, action) {
  if (!name) throw new Error('請提供分頁名稱');
  // 不允許刪除主檔
  if (name === SH_STAFF || name === SH_EXP) {
    throw new Error('不可刪除主檔:' + name);
  }
  const sh = ss().getSheetByName(name);
  if (!sh) throw new Error('找不到分頁:' + name);
  if (action === 'delete') {
    ss().deleteSheet(sh);
    return { deleted: true, name };
  } else {
    sh.hideSheet();
    return { hidden: true, name };
  }
}

function schedRead(ym) {
  if (!ym) throw new Error('請提供 ym，例如 2026-06');
  const sh = getOrCreate(schedShName(ym));
  ensureHeader(sh, SCHED_COLS);
  const rows = readAll(sh, SCHED_COLS);
  const map = {};
  rows.forEach(r => {
    const date = r['日期'];
    if (!date) return;
    if (!map[date]) map[date] = [];
    map[date].push({
      expId:       r['實驗項目ID']           || '',
      expName:     r['實驗項目名稱']         || '',
      staffIds:    (r['指派人員ID(逗號分隔)']||'').split(',').map(x=>x.trim()).filter(Boolean),
      staffNames:  (r['指派人員姓名(逗號分隔)']||'').split(',').map(x=>x.trim()).filter(Boolean),
      confirmedBy: r['確認排班人'] || '',
      note:        r['備註'] || ''
    });
  });
  return { ym, schedule: map };
}

// 新版:回傳給 HTML 端用的格式，包含 schedule 與 rows 計數
function schedLoad(ym) {
  if (!ym) throw new Error('請提供 ym，例如 2026-06');

  // ★ 優先從排班總表讀（新架構）
  const master = ss().getSheetByName(SH_MASTER);
  if (master) {
    ensureHeader(master, MASTER_COLS);
    const rows = readAll(master, MASTER_COLS);
    const map = {};
    let count = 0;
    rows.forEach(r => {
      if (normalizeYm(r['月份'], r['日期']) !== ym) return;
      const date = normalizeDateString(r['日期']);
      if (!date) return;
      if (!map[date]) map[date] = [];
      map[date].push({
        expId:      r['實驗項目ID']||'',
        expName:    r['實驗項目名稱']||'',
        staffIds:   String(r['指派人員ID(逗號分隔)']||'').split(',').map(x=>x.trim()).filter(Boolean),
        staffNames: String(r['指派人員姓名(逗號分隔)']||'').split(',').map(x=>x.trim()).filter(Boolean),
        note:       r['備註']||''
      });
      count++;
    });
    if (count > 0) return { schedule: map, rows: count, ym, source: 'master' };
  }

  // 回退:從舊的 排班_YYYY_MM 分頁讀（向下相容）
  const shName = schedShName(ym);
  const sh = ss().getSheetByName(shName);
  if (!sh) return { ok: false, error: `找不到 ${ym} 的排班資料（排班總表 和 ${shName} 都沒有）`, schedule: {} };
  ensureHeader(sh, SCHED_COLS);
  const rows = readAll(sh, SCHED_COLS);
  const map = {};
  let count = 0;
  rows.forEach(r => {
    const date = normalizeDateString(r['日期']);
    if (!date) return;
    if (!map[date]) map[date] = [];
    map[date].push({
      expId:       r['實驗項目ID']           || '',
      expName:     r['實驗項目名稱']         || '',
      staffIds:    String(r['指派人員ID(逗號分隔)']||'').split(',').map(x=>x.trim()).filter(Boolean),
      staffNames:  String(r['指派人員姓名(逗號分隔)']||'').split(',').map(x=>x.trim()).filter(Boolean),
      note:        r['備註'] || ''
    });
    count++;
  });
  return { schedule: map, rows: count, ym, source: 'legacy' };
}

// 工具:把任何日期格式正規化為 yyyy-MM-dd 純字串
function normalizeDateString(dateRaw) {
  if (!dateRaw) return '';
  if (dateRaw instanceof Date) {
    return Utilities.formatDate(dateRaw, 'Asia/Taipei', 'yyyy-MM-dd');
  }
  const s = String(dateRaw).trim();
  const m1 = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m1) return m1[1] + '-' + String(m1[2]).padStart(2,'0') + '-' + String(m1[3]).padStart(2,'0');
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) return Utilities.formatDate(dt, 'Asia/Taipei', 'yyyy-MM-dd');
  return s.substring(0, 10);
}

function schedCommit(body) {
  const { ym, schedule, confirmedBy } = body;
  if (!ym) throw new Error('請提供 ym');
  const sh = getOrCreate(schedShName(ym));
  const existed = sh.getLastRow() > 1;  // 是否已有舊資料
  ensureHeader(sh, SCHED_COLS);
  clearData(sh, SCHED_COLS);
  const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
  const rows = [];
  Object.entries(schedule || {}).sort((a,b)=> a[0]<b[0]?-1:1).forEach(([date, tasks]) => {
    (tasks || []).forEach(t => {
      rows.push([
        date,
        t.expId   || '',
        t.expName || '',
        Array.isArray(t.staffIds)   ? t.staffIds.join(',')   : (t.staffIds   || ''),
        Array.isArray(t.staffNames) ? t.staffNames.join(',') : (t.staffNames || ''),
        confirmedBy || '系統',
        now,
        t.note || ''
      ]);
    });
  });
  if (rows.length) sh.getRange(2, 1, rows.length, SCHED_COLS.length).setValues(rows);
  sh.setTabColor('#2a7a4a');

  // ★ 在分頁名稱備註處顯示更新狀態
  // 用 setNote 在 A1 標題格上加註，使用者把滑鼠移上去就會看到
  try {
    const noteText = `${existed ? '🔄 更新於' : '✨ 首次建立'}：${now}\n共 ${rows.length} 筆任務`;
    sh.getRange(1, 1).setNote(noteText);
  } catch(_) {}

  return { committed: true, ym, rows: rows.length, updated: existed, updatedAt: now };
}

// ════════════════════════════════════════════
// 一次性:寫入排班總表 + 生成月曆 + 整理分頁
// （這是 HTML 端「確認排班」按鈕的入口）
// ════════════════════════════════════════════
function schedCommitFull(body) {
  const { ym, schedule, confirmedBy } = body;
  if (!ym) throw new Error('請提供 ym');

  // 0. ★ 寫入前自動備份（保留最近 10 份）
  const backupInfo = backupBeforeCommit(`commit_${ym}`);

  // 1. 寫入排班總表（統一一張表，所有月份）
  const masterRes = commitToMaster(ym, schedule, confirmedBy);

  // 2. 生成月曆視覺分頁
  const calRes = makeCalSheet(ym);

  // 3. 整理分頁順序 + 隱藏主檔
  const orgRes = organizeSheets();

  return {
    ym,
    rows: masterRes.rows,
    updated: masterRes.updated,
    updatedAt: masterRes.updatedAt,
    cal: calRes,
    organized: orgRes,
    backup: backupInfo
  };
}

// ════════════════════════════════════════════
// 備份系統:寫入前自動備份排班總表（保留最近 10 份）
// ════════════════════════════════════════════
const BACKUP_PREFIX = '_備份_';
const BACKUP_KEEP_COUNT = 10;

function backupBeforeCommit(reason) {
  const master = ss().getSheetByName(SH_MASTER);
  if (!master || master.getLastRow() < 2) {
    return { skipped: true, reason: '排班總表是空的，不需備份' };
  }
  const ts = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMdd_HHmmss');
  const backupName = BACKUP_PREFIX + ts;

  // 複製排班總表
  const backup = master.copyTo(ss());
  backup.setName(backupName);
  // 寫入備份元資料到 A1 備註
  try {
    backup.getRange(1, 1).setNote(
      `備份建立:${Utilities.formatDate(new Date(),'Asia/Taipei','yyyy-MM-dd HH:mm:ss')}\n` +
      `動作:${reason || '手動備份'}\n` +
      `筆數:${master.getLastRow() - 1}`
    );
  } catch(_) {}
  backup.hideSheet();  // 預設隱藏，不干擾使用者
  backup.setTabColor('#999');

  // 清理舊備份（保留最新 BACKUP_KEEP_COUNT 份）
  cleanupOldBackups();

  return { name: backupName, timestamp: ts, rows: master.getLastRow() - 1 };
}

function listBackups() {
  return ss().getSheets()
    .filter(s => s.getName().startsWith(BACKUP_PREFIX))
    .map(s => {
      const tsStr = s.getName().replace(BACKUP_PREFIX, '');
      // 格式 yyyyMMdd_HHmmss → 轉成可讀
      const display = tsStr.length === 15
        ? `${tsStr.substring(0,4)}-${tsStr.substring(4,6)}-${tsStr.substring(6,8)} ${tsStr.substring(9,11)}:${tsStr.substring(11,13)}:${tsStr.substring(13,15)}`
        : tsStr;
      let note = '';
      try { note = s.getRange(1, 1).getNote() || ''; } catch(_) {}
      return {
        name: s.getName(),
        timestamp: tsStr,
        display,
        rows: Math.max(0, s.getLastRow() - 1),
        note
      };
    })
    .sort((a, b) => a.timestamp > b.timestamp ? -1 : 1);  // 最新在前
}

function restoreFromBackup(backupName) {
  if (!backupName) throw new Error('請提供備份名稱');
  const backup = ss().getSheetByName(backupName);
  if (!backup) throw new Error('找不到備份:' + backupName);

  // 先把目前排班總表也備份起來（避免還原後想反悔）
  const safetyBackup = backupBeforeCommit('restore_safety');

  // 把備份內容寫回排班總表
  const master = getOrCreate(SH_MASTER);
  master.clear();
  const lastRow = backup.getLastRow();
  const lastCol = backup.getLastColumn();
  if (lastRow > 0 && lastCol > 0) {
    const data = backup.getRange(1, 1, lastRow, lastCol).getValues();
    master.getRange(1, 1, data.length, data[0].length).setValues(data);
    // 重新套用標題格式
    master.getRange(1, 1, 1, MASTER_COLS.length).setFontWeight('bold').setBackground('#f0f6fd');
    master.setTabColor('#2a7a4a');
    try {
      master.getRange(1, 1).setNote(
        `🔄 從備份還原\n` +
        `備份名稱:${backupName}\n` +
        `還原時間:${Utilities.formatDate(new Date(),'Asia/Taipei','yyyy-MM-dd HH:mm:ss')}\n` +
        `（還原前的版本已存在 ${safetyBackup.name}）`
      );
    } catch(_) {}
  }

  return {
    restored: backupName,
    rows: Math.max(0, lastRow - 1),
    safetyBackup: safetyBackup.name
  };
}

function cleanupOldBackups() {
  const backups = ss().getSheets()
    .filter(s => s.getName().startsWith(BACKUP_PREFIX))
    .sort((a, b) => a.getName() < b.getName() ? 1 : -1);  // newest first

  if (backups.length <= BACKUP_KEEP_COUNT) return 0;
  let deleted = 0;
  for (let i = BACKUP_KEEP_COUNT; i < backups.length; i++) {
    try {
      ss().deleteSheet(backups[i]);
      deleted++;
    } catch(_) {}
  }
  return deleted;
}

// 寫入排班總表（單一分頁，所有月份累積）
// 把「月份」欄正規化成 "YYYY-MM"（處理 Date 物件 / 各種字串格式）
// 若月份欄無法解析，退而從「日期」欄推算
function normalizeYm(monthCell, dateCell) {
  // 1. Date 物件
  if (monthCell instanceof Date) {
    return Utilities.formatDate(monthCell, 'Asia/Taipei', 'yyyy-MM');
  }
  // 2. 字串
  if (monthCell != null && monthCell !== '') {
    const s = String(monthCell).trim();
    // 已是 YYYY-MM 或 YYYY-MM-... → 取前 7 碼
    let mm = s.match(/^(\d{4})[-\/](\d{1,2})/);
    if (mm) return `${mm[1]}-${String(mm[2]).padStart(2,'0')}`;
    // 像 "Mon Jun 01 2026..." 之類 → 嘗試 Date.parse
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return Utilities.formatDate(d, 'Asia/Taipei', 'yyyy-MM');
    }
  }
  // 3. 退而求其次:從日期欄推算
  if (dateCell instanceof Date) {
    return Utilities.formatDate(dateCell, 'Asia/Taipei', 'yyyy-MM');
  }
  if (dateCell != null && dateCell !== '') {
    const ds = String(dateCell).trim();
    const dm = ds.match(/^(\d{4})[-\/](\d{1,2})/);
    if (dm) return `${dm[1]}-${String(dm[2]).padStart(2,'0')}`;
  }
  return '';
}

function commitToMaster(ym, schedule, confirmedBy) {
  const sh = getOrCreate(SH_MASTER);
  ensureHeader(sh, MASTER_COLS);
  const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');

  // 讀取現有資料
  const lastRow = sh.getLastRow();
  let existingData = [];
  if (lastRow > 1) {
    existingData = sh.getRange(2, 1, lastRow - 1, MASTER_COLS.length).getValues();
  }

  // 過濾掉「同月份」的舊資料（要被取代）
  // ★ 月份欄可能被 Sheets 轉成 Date 物件或各種格式，需正規化後比對
  const keptData = existingData.filter(r => {
    const cellYm = normalizeYm(r[0], r[1]);  // 傳入月份欄 + 日期欄當備援
    return cellYm !== ym;
  });
  const existed = existingData.length !== keptData.length;

  // 準備本月的新資料
  const newRows = [];
  Object.entries(schedule || {}).sort((a,b)=> a[0]<b[0]?-1:1).forEach(([date, tasks]) => {
    (tasks || []).forEach(t => {
      newRows.push([
        ym,                     // 月份
        date,                   // 日期
        t.expId   || '',
        t.expName || '',
        Array.isArray(t.staffIds)   ? t.staffIds.join(',')   : (t.staffIds   || ''),
        Array.isArray(t.staffNames) ? t.staffNames.join(',') : (t.staffNames || ''),
        confirmedBy || '系統',
        now,
        t.note || ''
      ]);
    });
  });

  // 合併:保留的舊資料 + 新月份資料，按月份+日期排序
  const allRows = keptData.concat(newRows).sort((a, b) => {
    if (a[0] !== b[0]) return a[0] < b[0] ? -1 : 1;  // 先比月份
    return a[1] < b[1] ? -1 : 1;                      // 再比日期
  });

  // 清空並重寫
  if (lastRow > 1) sh.getRange(2, 1, lastRow - 1, MASTER_COLS.length).clearContent();
  if (allRows.length) {
    // ★ 先把「月份」「日期」兩欄設為純文字格式，避免 Sheets 自動轉 Date
    sh.getRange(2, 1, allRows.length, 2).setNumberFormat('@');
    sh.getRange(2, 1, allRows.length, MASTER_COLS.length).setValues(allRows);
  }

  sh.setTabColor('#2a7a4a');

  // 標題列加備註
  try {
    sh.getRange(1, 1).setNote(`${existed ? '🔄 更新月份' : '✨ 新月份'}:${ym}\n本次寫入:${newRows.length} 筆\n總筆數:${allRows.length}\n更新時間:${now}`);
  } catch(_) {}

  return { rows: newRows.length, total: allRows.length, updated: existed, updatedAt: now };
}

// 整理分頁順序:月曆在前、主檔隱藏、舊月份排班可選擇隱藏
function organizeSheets() {
  const allSheets = ss().getSheets();
  const result = { repositioned: [], hidden: [] };

  // 找出各類分頁
  const masterSchedule = ss().getSheetByName(SH_MASTER);
  const calSheets = allSheets.filter(s => /^月曆_\d{4}_\d{2}$/.test(s.getName()))
                              .sort((a, b) => a.getName() < b.getName() ? 1 : -1);  // 月曆依日期降序（最新在前）
  const oldSchedSheets = allSheets.filter(s => /^排班_\d{4}_\d{2}$/.test(s.getName()));
  const staffSheet = ss().getSheetByName(SH_STAFF);
  const expSheet = ss().getSheetByName(SH_EXP);

  // 排序:月曆(新→舊) → 排班總表 → 舊月份排班 → 主檔
  let pos = 1;
  calSheets.forEach(s => {
    try { ss().setActiveSheet(s); ss().moveActiveSheet(pos++); result.repositioned.push(s.getName()); } catch(_) {}
  });
  if (masterSchedule) {
    try { ss().setActiveSheet(masterSchedule); ss().moveActiveSheet(pos++); result.repositioned.push(SH_MASTER); } catch(_) {}
  }

  // 隱藏舊的月份排班分頁（已合併到總表，不需要）
  oldSchedSheets.forEach(s => {
    try { if (!s.isSheetHidden()) { s.hideSheet(); result.hidden.push(s.getName()); } } catch(_) {}
  });
  // 隱藏主檔
  [staffSheet, expSheet].forEach(s => {
    if (s) try { if (!s.isSheetHidden()) { s.hideSheet(); result.hidden.push(s.getName()); } } catch(_) {}
  });

  // 最後把焦點放在最新的月曆
  if (calSheets[0]) try { ss().setActiveSheet(calSheets[0]); } catch(_) {}

  return result;
}

// 一次性遷移:把所有舊的 排班_YYYY_MM 分頁合併到排班總表
function migrateToMasterSheet() {
  const result = { migrated: [], totalRows: 0 };
  const oldSchedSheets = ss().getSheets().filter(s => /^排班_\d{4}_\d{2}$/.test(s.getName()));
  oldSchedSheets.forEach(sh => {
    const name = sh.getName();
    const ym = name.replace('排班_', '').replace('_', '-');
    const rows = readAll(sh, SCHED_COLS);
    const schedule = {};
    rows.forEach(r => {
      const date = r['日期'];
      if (!date) return;
      let dateStr = date;
      if (date instanceof Date) {
        dateStr = Utilities.formatDate(date, 'Asia/Taipei', 'yyyy-MM-dd');
      } else {
        dateStr = String(date).substring(0, 10);
      }
      if (!schedule[dateStr]) schedule[dateStr] = [];
      schedule[dateStr].push({
        expId: r['實驗項目ID']||'',
        expName: r['實驗項目名稱']||'',
        staffIds: String(r['指派人員ID(逗號分隔)']||'').split(','),
        staffNames: String(r['指派人員姓名(逗號分隔)']||'').split(','),
        note: r['備註']||''
      });
    });
    const res = commitToMaster(ym, schedule, '系統(遷移)');
    result.migrated.push({ ym, rows: res.rows });
    result.totalRows += res.rows;
  });
  return result;
}

// ════════════════════════════════════════════
// 月曆生成
// ════════════════════════════════════════════
function makeCalSheet(ym) {
  if (!ym) throw new Error('請提供 ym，例如 2026-06');
  const [year, month] = ym.split('-').map(Number);

  // ★ 優先從「排班總表」讀資料（新架構）
  // 退而從 排班_YYYY_MM 讀（舊架構相容）
  const schedMap = {};
  const master = ss().getSheetByName(SH_MASTER);
  let sourceLog = '';
  let totalLoaded = 0;

  if (master && master.getLastRow() > 1) {
    ensureHeader(master, MASTER_COLS);
    const masterData = master.getDataRange().getValues();
    const mhdrs = masterData[0].map(h => String(h).trim());
    const mMonthCol = mhdrs.indexOf('月份');
    const mDateCol  = mhdrs.indexOf('日期');
    const mExpNmCol = mhdrs.indexOf('實驗項目名稱');
    const mExpIdCol = mhdrs.indexOf('實驗項目ID');
    const mStfNmCol = mhdrs.indexOf('指派人員姓名(逗號分隔)');

    for (let i = 1; i < masterData.length; i++) {
      const row = masterData[i];
      if (String(row[mMonthCol]) !== ym) continue;
      const dateStr = normalizeDateString(row[mDateCol]);
      if (!dateStr) continue;
      if (!schedMap[dateStr]) schedMap[dateStr] = [];
      schedMap[dateStr].push({
        expName:    String(row[mExpNmCol] || row[mExpIdCol] || ''),
        staffNames: String(row[mStfNmCol] || '')
      });
      totalLoaded++;
    }
    sourceLog = `從排班總表讀取 ${totalLoaded} 筆`;
  }

  // 若總表沒資料 → 嘗試舊的 排班_YYYY_MM
  if (totalLoaded === 0) {
    const schedSh = ss().getSheetByName(schedShName(ym));
    if (schedSh && schedSh.getLastRow() > 1) {
      const schedData = schedSh.getDataRange().getValues();
      const hdrs = schedData[0].map(h => String(h).trim());
      const dateCol    = hdrs.indexOf('日期');
      const expNmCol   = hdrs.indexOf('實驗項目名稱');
      const expIdCol   = hdrs.indexOf('實驗項目ID');
      const staffNmCol = hdrs.indexOf('指派人員姓名(逗號分隔)');
      for (let i = 1; i < schedData.length; i++) {
        const row = schedData[i];
        const dateStr = normalizeDateString(row[dateCol]);
        if (!dateStr) continue;
        if (!schedMap[dateStr]) schedMap[dateStr] = [];
        schedMap[dateStr].push({
          expName:    String(row[expNmCol] || row[expIdCol] || ''),
          staffNames: String(row[staffNmCol] || '')
        });
        totalLoaded++;
      }
      sourceLog = `從舊版分頁 ${schedShName(ym)} 讀取 ${totalLoaded} 筆`;
    }
  }

  // 顏色對應（對齊 HTML 中的等級色階 + 同組顏色）
  // HTML 等級色:Lv1 綠(#EAF3DE) / Lv2 藍(#E6F1FB) / Lv3 紫(#EEEDFE)
  // HTML 同組色:前處理群青綠 / library群紫 / 報告群橘
  function getColor(name) {
    if (!name) return '#f0efea';
    // 同組顏色（優先）
    if (/前處理1|^前處理2/.test(name)) return '#d0eee8';                     // 前處理群 (青綠)
    if (/實驗9 library|實驗7|實驗8/.test(name)) return '#e8d8ff';  // library 群 (紫)
    if (/報告2|判讀|發報告/.test(name)) return '#ffe2c0';                     // 報告群 (橘)
    // Lv1 (一級前處理系列、樣本收件、值日)
    if (/樣本收件|前處理3|前處理3|值日/.test(name)) return '#EAF3DE';
    // Lv2 (實驗1/實驗2/實驗3)
    if (/實驗1 Day|實驗2|實驗2|實驗3/.test(name)) return '#E6F1FB';
    // Lv3 NGS 鏈
    if (/實驗5|上機排程|上機排程|實驗4 Day/.test(name)) return '#EEEDFE';
    // Lv3 實驗9 鏈
    if (/實驗9 Day1|實驗9 測濃度/.test(name)) return '#f5e0d0';
    return '#f0efea';
  }

  // 月曆分頁名稱
  const calName = '月曆_' + ym.replace('-', '_');
  const existed = ss().getSheetByName(calName) !== null;
  let calSh = ss().getSheetByName(calName);
  if (calSh) {
    // ★ 既有分頁:清除內容、保留分頁本身（讓使用者的書籤/連結不會失效）
    calSh.clear();
    calSh.clearFormats();
  } else {
    calSh = ss().insertSheet(calName);
  }

  const COLS = 2, ROWS = 9, TOTAL = 7 * COLS;
  const DOW = ['一','二','三','四','五','六','日'];
  const days = new Date(year, month, 0).getDate();
  const firstDow = (new Date(year, month - 1, 1).getDay() + 6) % 7;

  // 標題列
  calSh.getRange(1, 1, 1, TOTAL).merge()
    .setValue(`${year} 年 ${month} 月 排班月曆`)
    .setFontSize(16).setFontWeight('bold').setHorizontalAlignment('center')
    .setBackground('#185fa5').setFontColor('#ffffff');
  calSh.setRowHeight(1, 40);

  // 週標題
  DOW.forEach((d, i) => {
    const col = i * COLS + 1;
    calSh.getRange(2, col, 1, COLS).merge().setValue(d)
      .setFontWeight('bold').setHorizontalAlignment('center')
      .setBackground(i >= 5 ? '#fdecea' : '#f5f4f0')
      .setFontColor(i >= 5 ? '#c0392b' : '#333333');
  });
  calSh.setRowHeight(2, 28);

  // 日期格子
  let dayNum = 1, row = 3, colOff = firstDow;
  while (dayNum <= days) {
    for (let r = row; r < row + ROWS; r++) calSh.setRowHeight(r, 20);
    calSh.setRowHeight(row, 26);
    for (let d = colOff; d < 7 && dayNum <= days; d++) {
      const col = d * COLS + 1;
      const isWkd = d >= 5;
      const ds = `${year}-${String(month).padStart(2,'0')}-${String(dayNum).padStart(2,'0')}`;
      calSh.getRange(row, col, 1, COLS).merge().setValue(dayNum)
        .setFontSize(11).setFontWeight('bold').setHorizontalAlignment('left')
        .setBackground(isWkd ? '#fdf9f5' : '#ffffff')
        .setFontColor(isWkd ? '#c0392b' : '#222222')
        .setBorder(true, true, false, true, false, false, '#cccccc', SpreadsheetApp.BorderStyle.SOLID);
      (schedMap[ds] || []).forEach((t, ti) => {
        const tr = row + 1 + ti;
        if (tr >= row + ROWS) return;
        const color = getColor(t.expName);
        calSh.getRange(tr, col).setValue(t.expName)
          .setFontSize(9).setFontWeight('bold').setBackground(color)
          .setBorder(false, true, false, false, false, false, '#cccccc', SpreadsheetApp.BorderStyle.SOLID);
        calSh.getRange(tr, col + 1).setValue(t.staffNames)
          .setFontSize(9).setBackground(color)
          .setBorder(false, false, false, true, false, false, '#cccccc', SpreadsheetApp.BorderStyle.SOLID);
      });
      calSh.getRange(row + ROWS - 1, col, 1, COLS)
        .setBorder(false, true, true, true, false, false, '#cccccc', SpreadsheetApp.BorderStyle.SOLID);
      dayNum++;
    }
    colOff = 0;
    row += ROWS;
  }
  for (let c = 1; c <= TOTAL; c++) calSh.setColumnWidth(c, c % 2 === 1 ? 72 : 56);
  calSh.setFrozenRows(2);
  calSh.setTabColor('#185fa5');

  // ★ 在最後一列加入更新時間戳記
  const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
  const footerRow = row + 1;
  calSh.getRange(footerRow, 1, 1, TOTAL).merge()
    .setValue(`${existed ? '🔄 更新時間' : '✨ 建立時間'}：${now}　│　共 ${Object.values(schedMap).flat().length} 個任務`)
    .setFontSize(10).setFontColor('#888').setFontStyle('italic')
    .setHorizontalAlignment('right').setBackground('#fafaf7');

  try {
    ss().setActiveSheet(calSh);
    // 月曆放在排班總表後（新架構）或舊排班分頁後（舊架構）
    const anchor = ss().getSheetByName(SH_MASTER) || ss().getSheetByName(schedShName(ym));
    if (anchor) ss().moveActiveSheet(anchor.getIndex() + 1);
  } catch(_) {}

  return { created: !existed, updated: existed, sheetName: calName, tasks: Object.values(schedMap).flat().length, updatedAt: now, source: sourceLog };
}

// ════════════════════════════════════════════
// 在編輯器執行的測試函數
// ════════════════════════════════════════════
function TEST_連線狀態() {
  Logger.log('試算表:' + ss().getName());
  Logger.log('人員 ' + staffAll().length + ' 筆');
  Logger.log('實驗 ' + expAll().length + ' 筆');
  Logger.log('排班月份:' + JSON.stringify(schedListMonths()));
  Logger.log('✅ 連線正常!');
}
function TEST_讀人員()  { Logger.log(JSON.stringify(staffAll(), null, 2)); }
function TEST_讀實驗()  { Logger.log(JSON.stringify(expAll(), null, 2)); }
function TEST_生成月曆() { Logger.log(JSON.stringify(makeCalSheet('2026-06'))); }

/**
 * ════════════════════════════════════════════════════════════════
 * 【增補檔 v2】檔案建議（可下拉改目標資料夾）+ 說明超連結 + 分頁精簡
 * 用法：整份「接在你目前 Apps Script 編輯器內容的最末端」，儲存即可（不是覆蓋）。
 *       依賴你既有的 v5.3 + v5.5 函式。
 * ════════════════════════════════════════════════════════════════
 */


// ═══════════════════════════════════════════════════════════════
// ㉕ 💡 檔案建議清單（可下拉改目標資料夾）v2 — 2026-07-02
// ───────────────────────────────────────────────────────────────
//   ① buildFileSuggestions()   掃 SUGGEST_WATCH_FOLDERS，列出每個檔的
//      「建議位置 + 建議改名 + 版本判斷 + 信心」；「目標資料夾」欄是下拉選單，
//      建議不 OK 可改選別的資料夾（也能自己打路徑）。
//   ② 勾「採用」→ applyCheckedSuggestions() 只處理打勾的：歸位+改名+建捷徑。
//      · 目標沒改 → 依分類全自動（含建品項軸捷徑）
//      · 目標改了 → 就放到你選的那個資料夾（改名+版本管理，不自動建品項捷徑）
// ═══════════════════════════════════════════════════════════════

var SUGGEST_SHEET = '💡 檔案建議';

// 監看清單：這些資料夾「根層」的散落檔案會被列入建議。可自行加路徑。
var SUGGEST_WATCH_FOLDERS = [
  '📥 新檔收件匣',
  '2. 行銷文宣/2.1 產品文宣',
  '0. 母檔管理區'
];

/** 蒐集「可選的目標資料夾」路徑清單（給下拉選單用；依現有資料夾動態產生） */
function _suggestCandidateFolders() {
  var out = [];
  // 品項軸底下每個品項的 文宣品_DM / 同意書 / 簡報
  var axis = null;
  try { axis = _getFolderByPath('8. 品項分類軸'); } catch (e) {}  // 相容層會自動對應到 7.
  if (axis) {
    var axisName = axis.getName();  // 實際名稱（例如「7. 品項分類軸」）
    var it = axis.getFolders();
    while (it.hasNext()) {
      var nm = it.next().getName();
      out.push(axisName + '/' + nm + '/文宣品_DM');
      out.push(axisName + '/' + nm + '/同意書');
      out.push(axisName + '/' + nm + '/簡報');
    }
  }
  // 母檔管理區各子夾
  var mother = null;
  try { mother = _getFolderByPath('0. 母檔管理區'); } catch (e) {}
  if (mother) {
    var mit = mother.getFolders();
    while (mit.hasNext()) out.push('0. 母檔管理區/' + mit.next().getName());
  }
  // 2.1 產品文宣各品項
  var dm21 = null;
  try { dm21 = _getFolderByPath('2. 行銷文宣/2.1 產品文宣'); } catch (e) {}
  if (dm21) {
    var dit = dm21.getFolders();
    while (dit.hasNext()) out.push('2. 行銷文宣/2.1 產品文宣/' + dit.next().getName());
  }
  return out;
}

/** 產生建議清單（只讀、不動任何檔案） */
function buildFileSuggestions() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(SUGGEST_SHEET);
  if (ws) ws.clear(); else ws = ss.insertSheet(SUGGEST_SHEET);
  try { ws.getRange(1, 1, ws.getMaxRows(), 12).clearDataValidations(); } catch (e) {}

  ws.getRange('A1').setValue('產生時間：' + new Date().toLocaleString('zh-TW') +
    '　｜　「目標資料夾」欄可下拉改選；改好後勾「採用」，再執行「✅ 採用打勾的建議」')
    .setFontWeight('bold').setFontSize(11);
  var headers = ['採用', '檔名', '目前位置', '目標資料夾（可下拉改）', '建議改名（可改）', '版本判斷', '信心', 'FileID', '原建議'];
  ws.getRange(2, 1, 1, headers.length).setValues([headers])
    .setBackground('#1F3864').setFontColor('white').setFontWeight('bold');
  ws.setFrozenRows(2);

  var candidates = _suggestCandidateFolders();
  var rows = [];
  var cntKnown = 0, cntUnknown = 0;

  for (var w = 0; w < SUGGEST_WATCH_FOLDERS.length; w++) {
    var folder = null;
    try { folder = _getFolderByPath(SUGGEST_WATCH_FOLDERS[w]); } catch (e) {}
    if (!folder) continue;
    var it = folder.getFiles();
    while (it.hasNext()) {
      var f = it.next();
      if (f.getMimeType() === 'application/vnd.google-apps.shortcut') continue;
      var name = f.getName();
      var rule = _inboxClassify(name, f.getMimeType());

      var target = null, path = '', newName = name, verdict = '—', conf = '';
      if (!rule) {
        conf = '低（認不出，請下拉選資料夾）';
        path = '';
        cntUnknown++;
      } else {
        target = _inboxV2Resolve(rule);
        path = rule.targetPath;
        if (!target) path = rule.targetPath + '（找不到，請下拉改選）';
        if (rule.autoRename && rule.products && rule.products.length)
          newName = _inboxV2StandardName(name, rule.products[0]);
        verdict = _suggestVerdict(target, newName, f);
        conf = (rule.products && rule.products.length) ? '高' : '高（依關鍵字）';
        cntKnown++;
      }
      rows.push([false, name, SUGGEST_WATCH_FOLDERS[w], path, newName, verdict, conf, f.getId(), path]);
    }
  }

  if (rows.length > 0) {
    ws.getRange(3, 1, rows.length, headers.length).setValues(rows);
    ws.getRange(3, 1, rows.length, 1).insertCheckboxes();
    // 目標資料夾下拉
    if (candidates.length > 0) {
      var dv = SpreadsheetApp.newDataValidation().requireValueInList(candidates, true).setAllowInvalid(true).build();
      ws.getRange(3, 4, rows.length, 1).setDataValidation(dv);
    }
    for (var r = 0; r < rows.length; r++) {
      var cf = rows[r][6];
      ws.getRange(r + 3, 7).setBackground(cf.indexOf('低') !== -1 ? '#FFF9C4' : '#E8F5E9');
      ws.setRowHeight(r + 3, 26);
    }
  }
  [55, 230, 170, 320, 260, 190, 160, 220, 220].forEach(function(px, i){ ws.setColumnWidth(i + 1, px); });
  ws.hideColumns(8, 2); // 隱藏 H(FileID) + I(原建議)
  SpreadsheetApp.flush();

  Browser.msgBox(
    '💡 檔案建議產生完成！\n\n' +
    '共 ' + rows.length + ' 個檔（' + cntKnown + ' 個有明確建議、' + cntUnknown + ' 個認不出）\n\n' +
    '在「' + SUGGEST_SHEET + '」分頁：\n' +
    '1. 「目標資料夾」欄可**下拉改選**別的資料夾（不 OK 就改）\n' +
    '2. 「建議改名」欄可自己改\n' +
    '3. 在「採用」欄打勾\n' +
    '4. 執行「✅ 採用打勾的建議」'
  );
}

/** 只讀版本判斷（不動檔案） */
function _suggestVerdict(targetFolder, newName, file) {
  if (!targetFolder) return '—';
  try {
    var key = _docIdentityKey(newName);
    var ex = _scanFolderVersions(targetFolder, key);
    if (ex.length === 0) return '✅ 新增';
    var incMd5 = _fileMd5(file.getId());
    if (incMd5 && ex.some(function(e){ return e.md5 === incMd5; })) return '♻️ 內容重複（會略過）';
    var incDate = _docDateScore(newName, file);
    ex.sort(function(a, b){ return b.date - a.date; });
    if (incDate > ex[0].date) return '⬆️ 判為新版（舊版歸檔）';
    return '📥 判為舊版（存舊版夾）';
  } catch (e) { return '—'; }
}

/** 採用打勾的建議 */
function applyCheckedSuggestions() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(SUGGEST_SHEET);
  if (!ws || ws.getLastRow() < 3) { Browser.msgBox('請先執行「💡 產生檔案建議清單」'); return; }

  var last = ws.getLastRow();
  var data = ws.getRange(3, 1, last - 2, 9).getValues();
  var ok = 0, skip = 0, fail = 0, done = 0;

  for (var i = 0; i < data.length; i++) {
    var row = i + 3;
    if (data[i][0] !== true) continue;
    var origName = data[i][1];
    var curPath  = String(data[i][3] || '').replace('（找不到，請下拉改選）', '').trim();
    var editName = String(data[i][4] || '').trim();
    var fileId   = data[i][7];
    var origPath = String(data[i][8] || '').replace('（找不到，請下拉改選）', '').trim();
    if (!fileId) { ws.getRange(row, 6).setValue('❌ 無 FileID'); fail++; continue; }

    try {
      var file = DriveApp.getFileById(fileId);
      var rule = _inboxClassify(file.getName(), file.getMimeType());
      var changed = (curPath !== origPath);   // 使用者有沒有改目標
      var target = null, doShortcuts = false;

      if (!changed && rule) {
        target = _inboxV2Resolve(rule);
        doShortcuts = !!(rule.products && rule.products.length);
      } else {
        // 使用者改了目標（或本來認不出但手動選了）→ 就放到那個資料夾，不自動建品項捷徑
        if (!curPath) { ws.getRange(row, 6).setValue('❓ 未選目標資料夾'); skip++; ws.getRange(row, 1).setValue(false); continue; }
        target = _getFolderByPath(curPath);
      }
      if (!target) { ws.getRange(row, 6).setValue('❓ 找不到目標資料夾：' + curPath); skip++; ws.getRange(row, 1).setValue(false); continue; }

      var finalName = editName || file.getName();
      var vc = _placeWithVersionControl(file, target, finalName, rule || {});
      var masterId = vc.masterId, currentName = vc.currentName;

      var linked = [];
      if (doShortcuts) {
        var subName = (rule.category.indexOf('簡報') >= 0) ? '簡報' : INBOX_V2_DM_SUB;
        var linkList = (rule.category.indexOf('簡報(品項專屬)') >= 0) ? rule.products.slice(1) : rule.products;
        linkList.forEach(function(prod){
          var df = _inboxV2ResolveProductFolder(INBOX_V2_AXIS8, prod, subName);
          if (df) { _v2SyncShortcut(df, vc.oldMasterId || null, masterId, currentName); linked.push(_inboxV2ShortName(prod)); }
        });
      }

      var map = { DUP:'♻️ 重複略過', NEW:'✅ 已歸位', UPDATED:'⬆️ 已更新版本', OLDER:'📥 存為舊版' };
      ws.getRange(row, 6).setValue((map[vc.action] || vc.action) +
        (changed ? '（放你選的資料夾）' : '') +
        (currentName !== origName ? '｜改名→' + currentName : '') +
        (linked.length ? '｜捷徑→' + linked.join('/') : ''));
      ws.getRange(row, 1).setValue(false);
      ok++;
    } catch (e) {
      ws.getRange(row, 6).setValue('❌ ' + String(e).substring(0, 80));
      fail++;
    }
    done++;
    if (done % 10 === 0) SpreadsheetApp.flush();
  }

  SpreadsheetApp.flush();
  if (ok + skip + fail === 0) { Browser.msgBox('沒有打勾的列。請先在「採用」欄打勾再執行。'); return; }
  Browser.msgBox('採用完成！\n\n✅ 已處理：' + ok + '\n⏭️ 跳過：' + skip + '\n❌ 失敗：' + fail +
    '\n\n結果寫在「' + SUGGEST_SHEET + '」的「版本判斷」欄。');
}

// ── 註冊控制面板 + _catIcon ──
CONTROL_PANEL_ITEMS.push(
  { icon:'💡', cat:'檔案建議', name:'產生檔案建議清單', fn:'buildFileSuggestions',
    desc:'掃各資料夾列出建議位置/改名/版本判斷；目標資料夾可下拉改選（只讀不動）' },
  { icon:'✅', cat:'檔案建議', name:'採用打勾的建議',   fn:'applyCheckedSuggestions',
    desc:'只處理打勾的列：歸位＋改名＋建捷徑；目標有改就放你選的資料夾' }
);
(function _suggestPatchCatIcon() {
  if (typeof _catIcon !== 'function') return;
  var _prev = _catIcon;
  _catIcon = function(cat) { if (cat === '檔案建議') return '💡'; return _prev(cat); };
})();


// ═══════════════════════════════════════════════════════════════
// ㉖ 使用說明超連結 + 分頁精簡（隱藏不常用）v5.8（2026-07-02）
// ───────────────────────────────────────────────────────────────
//   • buildIntroSheet()  改寫：說明頁加「按了跑完→點藍字跳結果分頁」超連結
//   • organizeSheets()   改寫：常用分頁留前+可見，其餘隱藏（可右鍵取消隱藏）
//   • setupTidyHome()    一鍵：先整理分頁、再更新首頁（首頁清單就反映隱藏狀態）
//   • onOpen 最終版：重建/整理 子選單多一顆「🧹 整理分頁 + 更新首頁」
// ═══════════════════════════════════════════════════════════════

// 常用、要保持「可見」的分頁（順序 = 置前順序）。其餘一律隱藏。
var HOME_KEEP_VISIBLE = [
  '📖 使用說明', '🎯 快速面板', '💡 檔案建議', '📊 進度總覽', '🕐 執行歷史',
  '📈 自動同步日誌', '📅 每週維護日誌', '🗂️ 最近 30 天搬移紀錄',
  '🔎 重複與版本稽核', '📝 同意書同步結果', '🩺 按鈕健檢', '🔧 系統診斷'
];

// 「按了跑完 → 去哪看」：[功能(按鈕), 結果分頁名（''=無分頁,看執行紀錄）]
var HOME_RESULT_MAP = [
  ['📥 處理新檔 + 全部同步',      '📈 自動同步日誌'],
  ['💡 產生檔案建議清單',        '💡 檔案建議'],
  ['✅ 採用打勾的建議',          '💡 檔案建議'],
  ['📋 看今天結果',              '🕐 執行歷史'],
  ['🔎 檢查重複 / 新舊版',        '🔎 重複與版本稽核'],
  ['📝 同意書同步（Word/PDF）',   '📝 同意書同步結果'],
  ['📅 每週深度維護',            '📅 每週維護日誌'],
  ['🗂️ 收件匣搬移紀錄',          '🗂️ 最近 30 天搬移紀錄'],
  ['🩺 按鈕健檢',                '🩺 按鈕健檢'],
  ['🔧 系統診斷',                '🔧 系統診斷'],
  ['📊 更新儀表板 / 建捷徑',      '📊 進度總覽'],
  ['👀 收件匣預覽（不動）',        '']
];

function _homeGid(ss, name) {
  var sh = ss.getSheetByName(name);
  return sh ? sh.getSheetId() : null;
}

/** 分頁精簡：常用留前+可見，其餘隱藏 */
function organizeSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. 先把常用的顯示並置前
  var pos = 1;
  HOME_KEEP_VISIBLE.forEach(function(name){
    var sh = ss.getSheetByName(name);
    if (sh) { try { sh.showSheet(); } catch(e){} ss.setActiveSheet(sh); ss.moveActiveSheet(pos++); }
  });

  // 2. 切到首頁（避免等下隱藏到「目前所在」分頁而報錯）
  var home = ss.getSheetByName('📖 使用說明') || ss.getSheetByName(HOME_KEEP_VISIBLE[0]);
  if (home) ss.setActiveSheet(home);

  // 3. 不在常用清單的全部隱藏
  var keep = {};
  HOME_KEEP_VISIBLE.forEach(function(n){ keep[n] = true; });
  var hidden = 0, kept = 0;
  ss.getSheets().forEach(function(sh){
    var nm = sh.getName();
    if (keep[nm]) { kept++; return; }
    try { sh.hideSheet(); hidden++; } catch(e){ Logger.log('隱藏失敗 ' + nm + ': ' + e); }
  });

  ss.toast('常用 ' + kept + ' 個置前保留，其他 ' + hidden + ' 個已隱藏（可右鍵取消隱藏）', '🧹 分頁精簡', 7);
}

/** 一鍵：整理分頁 + 更新首頁說明 */
function setupTidyHome() {
  organizeSheets();
  buildIntroSheet();
  SpreadsheetApp.getActiveSpreadsheet().toast('分頁已精簡，首頁說明已更新（藍字可點跳頁）', '✅', 6);
}

/** 說明首頁（含超連結版）—覆蓋 v5.3 舊版 */
function buildIntroSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(INTRO_SHEET_NAME);
  if (!sh) sh = ss.insertSheet(INTRO_SHEET_NAME, 0);
  sh.clear();
  sh.setHiddenGridlines(true);
  sh.setColumnWidth(1, 30);
  sh.setColumnWidth(2, 300);
  sh.setColumnWidth(3, 320);
  sh.setColumnWidth(4, 300);
  sh.setColumnWidth(5, 30);

  var row = 1;

  // Banner
  sh.getRange(row, 2, 1, 3).merge()
    .setValue('📖 範例公司 — Drive 捷徑管理')
    .setFontSize(20).setFontWeight('bold')
    .setBackground('#1F3864').setFontColor('#ffffff')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  sh.setRowHeight(row, 50); row++;
  sh.getRange(row, 2, 1, 3).merge()
    .setValue('最後更新：' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm') +
      '　｜　選單在上方「🎯 工具」')
    .setFontSize(10).setFontColor('#666666').setFontStyle('italic')
    .setHorizontalAlignment('center');
  row += 2;

  // ── 區塊 1：按了跑完，去哪看 ──
  sh.getRange(row, 2, 1, 3).merge()
    .setValue('🔘 按了跑完，去哪看結果？（點藍字直接跳到那張分頁）')
    .setFontSize(14).setFontWeight('bold').setBackground('#E3F2FD').setFontColor('#0D47A1')
    .setBorder(null,null,true,null,null,null,'#0D47A1',SpreadsheetApp.BorderStyle.SOLID_THICK);
  sh.setRowHeight(row, 34); row++;

  sh.getRange(row, 2).setValue('功能（在 🎯 工具 選單）').setFontWeight('bold').setBackground('#CFD8DC');
  sh.getRange(row, 3).setValue('跑完去這張分頁看').setFontWeight('bold').setBackground('#CFD8DC');
  sh.getRange(row, 4).setValue('說明').setFontWeight('bold').setBackground('#CFD8DC');
  row++;

  var resultNote = {
    '📈 自動同步日誌':'每個任務成功/失敗一目了然',
    '💡 檔案建議':'建議清單；勾「採用」再套用',
    '🕐 執行歷史':'最近每次執行、耗時、狀態',
    '🔎 重複與版本稽核':'哪些檔重複、哪些有多版本',
    '📝 同意書同步結果':'每份母檔連到哪些品項',
    '📅 每週維護日誌':'每週深度維護的結果',
    '🗂️ 最近 30 天搬移紀錄':'搬到哪、可逐列 Undo',
    '🩺 按鈕健檢':'每顆按鈕是否正常',
    '🔧 系統診斷':'關鍵路徑是否找得到',
    '📊 進度總覽':'院所捷徑完成率'
  };

  HOME_RESULT_MAP.forEach(function(pair){
    sh.getRange(row, 2).setValue(pair[0]).setFontSize(11);
    if (pair[1] === '') {
      sh.getRange(row, 3).setValue('（無分頁）看 Apps Script 執行紀錄').setFontSize(10).setFontColor('#888888');
      sh.getRange(row, 4).setValue('預覽用，不動任何檔').setFontSize(10).setFontColor('#555555');
    } else {
      var gid = _homeGid(ss, pair[1]);
      if (gid !== null) {
        sh.getRange(row, 3).setFormula('=HYPERLINK("#gid=' + gid + '","' + pair[1] + '")')
          .setFontSize(11).setFontColor('#1155CC');
      } else {
        sh.getRange(row, 3).setValue(pair[1] + '（執行後才會建立）').setFontSize(10).setFontColor('#888888');
      }
      sh.getRange(row, 4).setValue(resultNote[pair[1]] || '').setFontSize(10).setFontColor('#555555');
    }
    sh.setRowHeight(row, 26); row++;
  });
  row += 1;

  // ── 區塊 2：全部分頁一覽 ──
  sh.getRange(row, 2, 1, 3).merge()
    .setValue('📑 全部分頁一覽（藍字＝可點跳頁；灰字＝已隱藏，可從底部分頁列右鍵取消隱藏）')
    .setFontSize(14).setFontWeight('bold').setBackground('#E3F2FD').setFontColor('#0D47A1')
    .setBorder(null,null,true,null,null,null,'#0D47A1',SpreadsheetApp.BorderStyle.SOLID_THICK);
  sh.setRowHeight(row, 34); row++;

  sh.getRange(row, 2).setValue('分頁').setFontWeight('bold').setBackground('#CFD8DC');
  sh.getRange(row, 3).setValue('狀態').setFontWeight('bold').setBackground('#CFD8DC');
  sh.getRange(row, 4).setValue('用途').setFontWeight('bold').setBackground('#CFD8DC');
  row++;

  var useNote = {
    '📖 使用說明':'本頁',
    '🎯 快速面板':'日常大按鈕',
    '💡 檔案建議':'新檔建議清單',
    '📊 進度總覽':'捷徑完成率',
    '🕐 執行歷史':'每次執行紀錄',
    '📈 自動同步日誌':'每日/手動同步結果',
    '📅 每週維護日誌':'每週維護結果',
    '🗂️ 最近 30 天搬移紀錄':'收件匣搬移+Undo',
    '🔎 重複與版本稽核':'重複/多版本清單',
    '📝 同意書同步結果':'同意書同步明細',
    '🩺 按鈕健檢':'按鈕自我檢查',
    '🔧 系統診斷':'路徑健檢',
    '🎛️ 詳細控制台':'勾選式按鈕面板',
    '🎛️ 控制台':'（舊）勾選面板',
    '📁 資料夾結構':'Drive 結構快照',
    '📁 資料夾選取':'勾選批次建捷徑',
    '🔍 掃描結果':'散落檔掃描',
    '🔗 自動掃描結果':'院所DM自動判斷',
    '📂 客製文宣處理結果':'院所客製文宣',
    '📋 母檔狀態':'母檔數量檢查',
    '🔗 建捷徑紀錄':'勾選建捷徑紀錄',
    '🔍 來源掃描結果':'來源檔清單',
    '🗂️ 實體驗證':'重編路徑抽驗',
    '🗂️ 重編日誌':'全站重編紀錄',
    '__預覽_重編操作__':'重編計畫預覽',
    '🔗 品項捷徑（180）':'（資料源）品項清單',
    '📢 文宣捷徑（58）':'（資料源）文宣清單',
    '說明':'（舊）說明頁'
  };

  ss.getSheets().forEach(function(s){
    var nm = s.getName();
    if (nm === INTRO_SHEET_NAME) return; // 本頁不列
    var hiddenState = s.isSheetHidden();
    if (hiddenState) {
      sh.getRange(row, 2).setValue(nm).setFontSize(10).setFontColor('#999999');
      sh.getRange(row, 3).setValue('已隱藏').setFontSize(10).setFontColor('#999999');
    } else {
      sh.getRange(row, 2).setFormula('=HYPERLINK("#gid=' + s.getSheetId() + '","' + nm + '")')
        .setFontSize(10).setFontColor('#1155CC');
      sh.getRange(row, 3).setValue('可見').setFontSize(10).setFontColor('#2E7D32');
    }
    sh.getRange(row, 4).setValue(useNote[nm] || '').setFontSize(9).setFontColor('#666666');
    sh.setRowHeight(row, 22); row++;
  });
  row += 1;

  // ── 區塊 3：常見問題（精簡） ──
  sh.getRange(row, 2, 1, 3).merge()
    .setValue('❓ 常見問題')
    .setFontSize(14).setFontWeight('bold').setBackground('#E3F2FD').setFontColor('#0D47A1')
    .setBorder(null,null,true,null,null,null,'#0D47A1',SpreadsheetApp.BorderStyle.SOLID_THICK);
  sh.setRowHeight(row, 34); row++;

  var faqs = [
    ['新檔要放哪？', '丟進 📥 新檔收件匣，或按「💡 產生檔案建議清單」看建議、勾了再套用。'],
    ['隱藏的分頁想找回來？', '底部分頁列 → 右鍵 →「取消隱藏工作表」→ 選要顯示的。或本頁清單灰字就是隱藏的。'],
    ['分頁又變多變亂？', '選單「🎯 工具 → 🔄 重建 / 整理版面 → 🧹 整理分頁 + 更新首頁」再跑一次。'],
    ['搬錯 / 做錯想復原？', '🗂️ 最近 30 天搬移紀錄 分頁可逐列 Undo。']
  ];
  faqs.forEach(function(f){
    sh.getRange(row, 2).setValue(f[0]).setFontSize(11).setFontWeight('bold').setBackground('#FFF3E0').setWrap(true);
    sh.getRange(row, 3, 1, 2).merge().setValue(f[1]).setFontSize(10).setFontColor('#555555').setBackground('#FFF3E0').setWrap(true);
    sh.setRowHeight(row, 40); row++;
  });

  sh.setFrozenRows(3);
  ss.setActiveSheet(sh);
  ss.moveActiveSheet(1);
  SpreadsheetApp.flush();
  SpreadsheetApp.getActiveSpreadsheet().toast('說明首頁已更新（藍字可點跳頁）', '📖', 5);
}

// ── 註冊控制面板 ──
CONTROL_PANEL_ITEMS.push(
  { icon:'🧹', cat:'使用說明', name:'⭐ 整理分頁 + 更新首頁', fn:'setupTidyHome',
    desc:'常用分頁留前+可見、其餘隱藏，並重建含超連結的說明首頁' }
);

// ── onOpen 最終版：重建/整理 子選單加入「🧹 整理分頁 + 更新首頁」 ──
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  var m  = ui.createMenu('🎯 工具');

  // 每天用
  m.addItem('📥 處理新檔 + 全部同步', 'quickRunAll');
  m.addItem('💡 產生檔案建議清單',   'buildFileSuggestions');
  m.addItem('✅ 採用打勾的建議',      'applyCheckedSuggestions');
  m.addItem('📋 看今天結果（日誌）',   'quickCheckLogs');
  m.addItem('🔎 檢查重複 / 新舊版',    'auditDuplicatesAndVersions');
  m.addItem('👀 收件匣預覽（不動任何檔）', 'previewInboxFolder');
  m.addSeparator();

  // 常用維護
  m.addItem('➕ 新增院所（先改變數再按）', 'addNewHospital');
  m.addItem('➕ 新增品項（先改變數再按）', 'addNewProduct');
  var consent = ui.createMenu('📝 同意書同步')
    .addItem('① 預覽 Word', 'previewSyncConsentFormWord')
    .addItem('② 正式執行 Word', 'syncConsentFormWord')
    .addSeparator()
    .addItem('① 預覽 PDF', 'previewSyncConsentFormPDF')
    .addItem('② 正式執行 PDF', 'syncConsentFormPDF');
  m.addSubMenu(consent);
  m.addItem('♻️ 補關鍵字後重掃待分類', 'reclassifyPendingFolder');
  m.addSeparator();

  // 設定 & 檢查
  m.addItem('🩺 30 秒快速診斷', 'quickDiagnose');
  m.addItem('🩺 按鈕健檢（驗證所有按鈕）', 'checkAllButtons');
  m.addItem('🔧 系統診斷（完整路徑表）', 'runDiagnostics');
  var auto = ui.createMenu('⏰ 自動化設定')
    .addItem('安裝每日 03:00 同步',   'installAutoSyncTrigger')
    .addItem('安裝每週一 04:00 維護', 'installWeeklyMaintenanceTrigger')
    .addItem('立即跑一次每週維護',    'weeklyMaintenance')
    .addSeparator()
    .addItem('停用每日同步',   'uninstallAutoSyncTrigger')
    .addItem('停用每週維護',   'uninstallWeeklyMaintenanceTrigger')
    .addItem('列出目前觸發器', 'showAutoSyncTriggers');
  m.addSubMenu(auto);
  var rebuild = ui.createMenu('🔄 重建 / 整理版面')
    .addItem('🧹 整理分頁 + 更新首頁', 'setupTidyHome')
    .addSeparator()
    .addItem('重建 🎯 快速面板',   'buildQuickPanel')
    .addItem('重建 🎛️ 詳細控制台', 'buildControlPanel')
    .addItem('重建 📖 使用說明',   'buildIntroSheet')
    .addItem('🧹 只整理分頁（隱藏不常用）', 'organizeSheets')
    .addItem('🛠️ 初始化控制台（建分頁+裝勾選觸發器）', 'setupControlPanel');
  m.addSubMenu(rebuild);
  m.addSeparator();

  // 🧰 進階（全部功能）
  var adv = ui.createMenu('🧰 進階（全部功能）');
  var order = [], byCat = {};
  for (var i = 0; i < CONTROL_PANEL_ITEMS.length; i++) {
    var it = CONTROL_PANEL_ITEMS[i];
    if (!byCat[it.cat]) { byCat[it.cat] = []; order.push(it.cat); }
    byCat[it.cat].push(it);
  }
  for (var c = 0; c < order.length; c++) {
    var cat = order[c];
    var sub = ui.createMenu((typeof _catIcon === 'function' ? _catIcon(cat) : '▶') + ' ' + cat);
    byCat[cat].forEach(function(x){ sub.addItem(x.icon + ' ' + x.name, x.fn); });
    adv.addSubMenu(sub);
  }
  m.addSubMenu(adv);

  m.addToUi();
}

// ═══════════════════════ ㉖ 說明超連結 + 分頁精簡 結束 ═══════════════════════

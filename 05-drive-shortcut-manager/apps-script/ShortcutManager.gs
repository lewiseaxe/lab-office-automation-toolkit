/**
 * ════════════════════════════════════════════════════════════════
 * 範例公司 ─ Google Drive 捷徑管理  完整合併版  v5.6
 * 合併日期：2026-07-02
 *
 * 2026-12-06 路徑更新：2.2 客製化文宣已併入 3. 院所分類軸並封存；
 *   ⑫ 兩個 2.2 函式改為只顯示說明、不再改名或建捷徑（改用 autoScanAndLinkHospitalDM）；
 *   runDiagnostics 改查 7. 品項分類軸 實際路徑；收件匣院所客製目標改 3. 院所分類軸。
 *   其餘「8. 品項分類軸」字串保留，由模組⑭ 自動翻成 7.（重編紀錄與還原需要舊名）。
 *
 * 本檔 = v5.3 核心 + v5.5 智慧收件匣/版本管理 + v5.6 每週維護/按鈕健檢
 *        已合併為單一檔，可「整份覆蓋」貼上（全選刪除後貼這一份）。
 *
 * 【貼上後三步驟驗證】
 *   1. 儲存（Ctrl+S）→ 若有語法錯誤 Apps Script 會立刻標紅，代表要重貼
 *   2. 執行 checkAllButtons()   → 看「🩺 按鈕健檢」分頁是否全綠
 *   3. 執行 runDiagnostics()    → 看關鍵路徑是否都找得到
 *
 * 【載入順序說明（重要）】
 *   後段（v5.5/v5.6）刻意重新定義了幾個函式來升級/修 bug：
 *     processInboxFolder / previewInboxFolder / _inboxClassify（v5.5）
 *     onEditDispatch / _execStart / _execEnd / onOpen（v5.6）
 *   在「單一檔案」裡，後定義者自動勝出，故此順序不可對調。
 * ════════════════════════════════════════════════════════════════
 */




/**
 * 範例公司 ─ Google Drive 捷徑管理腳本  ALL-IN-ONE v5.3
 * 日期：2026-04-23
 *
 * v5.3 新增(本版):
 *   - 模組 ⑮:每日自動同步 + 定時觸發器管理
 *   - 模組 ⑯:產品簡報母檔 → 各品項 簡報 捷徑自動建立
 *   - 修復工具:forceDeletePhantomAxis / createMissingJianbaoFolders
 *
 * 歷史版本:
 *   v5.2.2
 *
 * ╔════════════════════════════════════════════════════════╗
 * ║ ⭐ 一鍵全自動重編(最推薦):執行 runReorgFullAuto()       ║
 * ║    或在控制台分頁點「🚀 ⭐ 一鍵全自動(建議)」           ║
 * ║    會依序跑:Lite備份 → Preview → Verify → Step1~4      ║
 * ║    → 完整重掃 + snapshot                                ║
 * ║    跑完後「不需手改腳本」,舊業務函式由模組⑭ 自動翻譯    ║
 * ╚════════════════════════════════════════════════════════╝
 *
 * v5.2.2 更新(本版):
 *   - 新增 模組 ⑭ 重編後兼容層(PATH 舊→新自動翻譯)
 *   - 新增 runReorgFullAuto() 一鍵全自動執行器
 *   - 新增 scanFolderStructureLite() 快速結構備份(不算檔案)
 *
 * v5.2.1 修正:
 *   - REORG_PLAN 全部路徑字串補回空格(8. 品項分類軸 等)
 *   - previewFolderReorg() 改為純列表(不打 Drive API)
 *   - 新增 verifyFolderReorg() 輕量版實體驗證
 *   - _reorgResolvePath() 加 try/catch
 *   - 補 2.1 產品文宣底下的品項資料夾改名計畫(去「優惠」)
 *
 *
 * ★ 此腳本放在「捷徑管理試算表」Google 試算表的 Apps Script 內
 *   執行後自動更新試算表「完成？」欄，📊進度總覽即時計算完成率
 *
 * 【使用步驟】
 *   1. 上傳試算表到 Google Drive → 另存為 Google 試算表
 *   2. 擴充功能 → Apps Script → 貼入此腳本全文
 *   3. 左側「服務」→ 新增 Drive API v2
 *   4. 修改下方 ROOT_FOLDER_ID
 *   5. 依序執行函式
 *
 * 【執行順序建議】
 *   fixFolderName8()           → 修正 8.品項分類軸 資料夾名稱
 *   previewDMReorg()           → 預覽文宣整理計畫（不動任何檔案）
 *   runDMReorg()               → 重命名＋移動 A4-B5/三折頁/四折頁 → 品項資料夾 ＋ 建捷徑
 *   runAll()                   → 批次建立 180 個品項捷徑
 *   runDM()                    → 批次建立 58 個文宣捷徑
 *   retryFailed()              → 只重跑失敗（❌）的列
 *   clearFailed()              → 清除所有 ❌，準備重跑
 *   runT3_renameHospitalAxis() → 把舊名稱改為「3. 院所分類軸」
 *   runT1T2_deleteResiduals()  → 刪除 3.901 / 3.902 殘留資料夾
 *   addNewHospital()           → 新增院所資料夾（改變數後執行）
 *   addNewProduct()            → 新增品項資料夾（改變數後執行）
 */

// ══════════════════════════════════════════════════════════════
// ① 必填設定
// ══════════════════════════════════════════════════════════════

// 「公司業務」共用雲端硬碟根資料夾 ID
// 取得：Google Drive 開啟根資料夾 → 複製網址列最後一段
var ROOT_FOLDER_ID = "YOUR_ROOT_FOLDER_ID";

// ══════════════════════════════════════════════════════════════
// ② 試算表欄位對應（與試算表分頁結構一致）
// ══════════════════════════════════════════════════════════════

var SHEET_180  = "🔗 品項捷徑（180）";
var SHEET_58   = "📢 文宣捷徑（58）";
var DATA_START = 4;   // 資料從第 4 列開始

// 品項捷徑 180：B序號 C品項 D文件類型 E來源檔案 F來源路徑 G目標路徑 H完成? I備註
var C180 = { fname:5, src:6, dest:7, status:8, note:9 };

// 文宣捷徑 58：B序號 C品項資料夾 D來源檔案 E來源路徑 F目標路徑 G完成? H備註
var C58  = { fname:4, src:5, dest:6, status:7, note:8 };

// ══════════════════════════════════════════════════════════════
// ③ 資料夾管理變數
// ══════════════════════════════════════════════════════════════

var NEW_HOSPITAL_NUMBER = "3.127";
var NEW_HOSPITAL_NAME   = "新院所名稱";
var NEW_PRODUCT_CODE    = "53";
var NEW_PRODUCT_NAME    = "新品項名稱";

// ══════════════════════════════════════════════════════════════
// ④ 文宣整理對應表（A4-B5 / 三折頁 / 四折頁 → 品項資料夾）
// ══════════════════════════════════════════════════════════════

var DM_FILE_MAP = [
  // 格式：{ src:"來源資料夾內的相對路徑", newName:"整理後的檔名", ... }
  // 以下為示範，請換成你自己的文宣檔
  { src:"A4-B5/產品05/產品說明.pdf",
    newName:"05-07_產品05_產品說明_A4.pdf" },
  { src:"A4-B5/產品01/優勢說明.pdf",
    newName:"01_產品01_優勢說明_A4.pdf" },
  { src:"三折頁/產品09_三折頁.pdf",
    newName:"09-10_產品09_三折頁.pdf" },
];

// ══════════════════════════════════════════════════════════════
// ⑤ 主要執行函式
// ══════════════════════════════════════════════════════════════

/** 批次建立 180 個品項捷徑，完成後更新試算表 */
function runAll() {
  _runFromSheet(SHEET_180, C180, "品項捷徑（180）", false);
}

/** 批次建立 58 個文宣捷徑，完成後更新試算表 */
function runDM() {
  _runFromSheet(SHEET_58, C58, "文宣捷徑（58）", false);
}

/** 只重跑失敗（❌）的列 */
function retryFailed() {
  _runFromSheet(SHEET_180, C180, "品項重試", true);
  _runFromSheet(SHEET_58,  C58,  "文宣重試",  true);
}

/** 清除所有 ❌，準備重跑 */
function clearFailed() {
  _clearStatus(SHEET_180, C180.status);
  _clearStatus(SHEET_58,  C58.status);
  Browser.msgBox("已清除所有 ❌，可重新執行 runAll() / runDM()");
}

/** 預覽文宣整理計畫（不移動任何檔案） */
function previewDMReorg() {
  var base = "2. 行銷文宣/2.1 產品文宣";
  Logger.log("═══ 預覽模式（不移動任何檔案）═══\n");
  for (var i = 0; i < DM_FILE_MAP.length; i++) {
    var f = DM_FILE_MAP[i];
    Logger.log("[" + (i + 1) + "] " + f.src);
    Logger.log("    重命名 → " + f.newName);
    Logger.log("    移動至 → " + base + "/" + f.primary + "/");
    if (f.extra.length > 0) {
      Logger.log("    捷徑(2.1) → " + f.extra.join(" | "));
    }
    if (f.in8.length > 0) {
      Logger.log("    捷徑(8.)  → " + f.in8.map(function(x) {
        return "8. 品項分類軸/" + x + "/文宣品_DM";
      }).join(" | "));
    }
    Logger.log("");
  }
  Browser.msgBox(
    "預覽完成！共 " + DM_FILE_MAP.length + " 個檔案\n" +
    "請到「Apps Script → 執行紀錄」查看對應清單\n" +
    "確認後請執行 runDMReorg()"
  );
}

/** 正式執行文宣整理（重命名 + 移動 + 建捷徑） */
function runDMReorg() {
  var base21 = "2. 行銷文宣/2.1 產品文宣";
  var base8  = "8. 品項分類軸";
  var ok = 0, fail = 0, skip = 0;

  for (var i = 0; i < DM_FILE_MAP.length; i++) {
    var e = DM_FILE_MAP[i];
    try {
      var srcParts    = e.src.split("/");
      var srcFileName = srcParts[srcParts.length - 1];
      var srcDirRel   = srcParts.slice(0, -1).join("/");
      var srcFolder   = _getFolderByPath(base21 + "/" + srcDirRel);

      if (!srcFolder) {
        Logger.log("❌ [" + (i+1) + "] 找不到來源資料夾：" + srcDirRel);
        fail++; continue;
      }

      var files = srcFolder.getFilesByName(srcFileName);
      if (!files.hasNext()) {
        Logger.log("⚠️ [" + (i+1) + "] 找不到（可能已移動）：" + e.src);
        skip++; continue;
      }
      var file = files.next();

      var destFolder = _getFolderByPath(base21 + "/" + e.primary);
      if (!destFolder) {
        Logger.log("❌ [" + (i+1) + "] 找不到目標資料夾：" + e.primary);
        fail++; continue;
      }

      file.setName(e.newName);
      file.moveTo(destFolder);
      Logger.log("✅ [" + (i+1) + "] " + e.newName + " → " + e.primary);

      for (var j = 0; j < e.extra.length; j++) {
        var ef = _getFolderByPath(base21 + "/" + e.extra[j]);
        if (ef) { _makeShortcut(file.getId(), e.newName, ef.getId()); }
        else    { Logger.log("   ⚠️ extra 資料夾不存在：" + e.extra[j]); }
      }
      for (var k = 0; k < e.in8.length; k++) {
        var df = _getFolderByPath(base8 + "/" + e.in8[k] + "/文宣品_DM");
        if (df) { _makeShortcut(file.getId(), e.newName, df.getId()); }
        else    { Logger.log("   ⚠️ 8. 資料夾不存在：" + e.in8[k]); }
      }
      ok++;
    } catch (ex) {
      Logger.log("❌ [" + (i+1) + "] 例外：" + e.src + "\n   " + ex.toString());
      fail++;
    }
    if ((i + 1) % 10 === 0) {
      Logger.log("── 進度：" + (i + 1) + "/" + DM_FILE_MAP.length + " ──");
    }
  }
  var msg = "文宣整理完成！\n✅ " + ok + "  ❌ " + fail + "  ⚠️ " + skip;
  Logger.log(msg);
  Browser.msgBox(msg + "\n\n詳見「Apps Script → 執行紀錄」");
}

// ══════════════════════════════════════════════════════════════
// ⑥ 資料夾管理
// ══════════════════════════════════════════════════════════════

/** 修正 8.品項分類軸 資料夾名稱（去除括號備註） */
function fixFolderName8() {
  var oldName = "8. 品項分類軸(陸續調整中,尚未開放)";
  var newName = "8. 品項分類軸";
  var res = Drive.Files.list({
    q: "name=" + _q(oldName) +
       " and mimeType='application/vnd.google-apps.folder'" +
       " and trashed=false",
    includeItemsFromAllDrives: true,
    supportsAllDrives: true,
    corpora: "allDrives",
    fields: "files(id,name)"
  });
  if (!res.files || res.files.length === 0) {
    Browser.msgBox("找不到「" + oldName + "」\n可能已改名完成，無需處理。");
    return;
  }
  Drive.Files.update({ name: newName }, res.files[0].id, null,
    { supportsAllDrives: true });
  Browser.msgBox("✅ 改名完成！\n「" + oldName + "」\n→「" + newName + "」");
}

/** T-3：把舊院所資料夾改名為「3. 院所分類軸」 */
function runT3_renameHospitalAxis() {
  var oldPath = "3. 合約_同意書_報價單(用印版)";
  var newName = "3. 院所分類軸";
  var f = _getFolderByPath(oldPath);
  if (!f) {
    Browser.msgBox("找不到「" + oldPath + "」\n可能已改名完成。"); return;
  }
  f.setName(newName);
  Browser.msgBox("✅ T-3 完成！改名為「" + newName + "」");
}

/** T-1/T-2：刪除殘留的重複院所資料夾（移到垃圾桶） */
function runT1T2_deleteResiduals() {
  var toDelete = ["3.901 範例診所F", "3.902 範例診所G"];
  var parent = _getFolderByPath("3. 院所分類軸")
             || _getFolderByPath("3. 合約_同意書_報價單(用印版)");
  if (!parent) { Browser.msgBox("找不到院所分類軸資料夾"); return; }
  var deleted = [], notFound = [];
  for (var i = 0; i < toDelete.length; i++) {
    var fs = parent.getFoldersByName(toDelete[i]);
    if (fs.hasNext()) {
      fs.next().setTrashed(true); deleted.push(toDelete[i]);
    } else {
      notFound.push(toDelete[i]);
    }
  }
  var msg = "";
  if (deleted.length  > 0) msg += "✅ 已移到垃圾桶：\n" + deleted.join("\n") + "\n\n";
  if (notFound.length > 0) msg += "⚠️ 找不到（可能已刪除）：\n" + notFound.join("\n");
  Browser.msgBox(msg || "無操作");
}

/** 新增院所資料夾（含 6 個子資料夾） */
function addNewHospital() {
  var folderName = NEW_HOSPITAL_NUMBER + " " + NEW_HOSPITAL_NAME;
  var parent = _getFolderByPath("3. 院所分類軸");
  if (!parent) { Browser.msgBox("找不到「3. 院所分類軸」"); return; }
  if (parent.getFoldersByName(folderName).hasNext()) {
    Browser.msgBox("⚠️ 已存在：" + folderName); return;
  }
  var f = parent.createFolder(folderName);
  ["合約","同意書","報告範本","報價單","進院資料","文宣品_DM"].forEach(function(s) {
    f.createFolder(s);
  });
  Browser.msgBox("✅ 院所建立完成：" + folderName);
}

/** 新增品項資料夾（8.品項分類軸 + 2.1產品文宣 各建一個） */
function addNewProduct() {
  var folderName = NEW_PRODUCT_CODE + "_" + NEW_PRODUCT_NAME;
  var p8  = _getFolderByPath("8. 品項分類軸");
  var p21 = _getFolderByPath("2. 行銷文宣/2.1 產品文宣");
  if (!p8 || !p21) { Browser.msgBox("找不到目標資料夾，請確認根資料夾ID"); return; }
  if (!p8.getFoldersByName(folderName).hasNext()) {
    var f8 = p8.createFolder(folderName);
    ["同意書","報告範本","報價單","進院資料","文宣品_DM"].forEach(function(s) {
      f8.createFolder(s);
    });
  }
  if (!p21.getFoldersByName(folderName).hasNext()) {
    p21.createFolder(folderName);
  }
  Browser.msgBox("✅ 品項建立完成：" + folderName +
    "\n（8.品項分類軸 ＋ 2.1產品文宣）");
}

// ══════════════════════════════════════════════════════════════
// ⑦ 核心：從試算表讀取並執行捷徑建立
// ══════════════════════════════════════════════════════════════

function _runFromSheet(sheetName, cols, label, onlyRetry) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(sheetName);
  if (!ws) { Browser.msgBox("找不到分頁：" + sheetName); return; }

  var lastRow = ws.getLastRow();
  var ok = 0, fail = 0, skip = 0;
  Logger.log("═══ 開始：" + label + " ═══  共 " +
    (lastRow - DATA_START + 1) + " 列");

  for (var r = DATA_START; r <= lastRow; r++) {
    var statusCell    = ws.getRange(r, cols.status);
    var currentStatus = statusCell.getValue();

    if (currentStatus === "✅") { skip++; continue; }
    if (onlyRetry && currentStatus !== "❌") continue;

    var fname = String(ws.getRange(r, cols.fname).getValue());
    var src   = String(ws.getRange(r, cols.src).getValue());
    var dest  = String(ws.getRange(r, cols.dest).getValue());

    if (!fname || fname === "undefined" ||
        !src   || src   === "undefined" ||
        !dest  || dest  === "undefined") { skip++; continue; }

    var result = _createShortcutFromPath(fname, src, dest);

    if (result.success) {
      statusCell.setValue("✅");
      statusCell.setBackground("#C6EFCE");
      statusCell.setFontColor("#1E7E34");
      ok++;
      Logger.log("✅ [" + r + "] " + fname);
    } else {
      statusCell.setValue("❌");
      statusCell.setBackground("#FFC7CE");
      statusCell.setFontColor("#C0392B");
      var noteCell  = ws.getRange(r, cols.note);
      var existNote = String(noteCell.getValue() || "");
      if (existNote.indexOf("[錯誤") === -1) {
        noteCell.setValue(existNote +
          (existNote ? " " : "") + "[錯誤：" + result.error + "]");
      }
      fail++;
      Logger.log("❌ [" + r + "] " + fname + " → " + result.error);
    }

    if ((ok + fail) % 20 === 0) SpreadsheetApp.flush();
  }

  SpreadsheetApp.flush();
  var summary = label + " 完成！\n✅ 成功：" + ok +
                "\n❌ 失敗：" + fail + "\n⚠️ 跳過：" + skip;
  Logger.log(summary);
  Browser.msgBox(summary +
    "\n\n詳見試算表「完成？」欄位及「📊進度總覽」分頁");
}

function _clearStatus(sheetName, colStatus) {
  var ws = SpreadsheetApp.getActiveSpreadsheet()
             .getSheetByName(sheetName);
  if (!ws) return;
  for (var r = DATA_START; r <= ws.getLastRow(); r++) {
    var cell = ws.getRange(r, colStatus);
    if (cell.getValue() === "❌") {
      cell.setValue("");
      cell.setBackground(null);
      cell.setFontColor(null);
    }
  }
}

// ══════════════════════════════════════════════════════════════
// ⑧ 輔助函式
// ══════════════════════════════════════════════════════════════

/**
 * 建立捷徑主函式
 * 先在指定路徑找檔案；找不到時全 Drive 搜尋（fallback）
 */
function _createShortcutFromPath(fileName, srcPath, destPath) {
  try {
    var fileId = null;

    // 1. 在指定路徑找
    var srcFolder = _getFolderByPath(srcPath.replace(/\/+$/, ""));
    if (srcFolder) {
      var files = srcFolder.getFilesByName(fileName);
      if (files.hasNext()) fileId = files.next().getId();
    }

    // 2. Fallback：全 Drive 搜尋
    if (!fileId) {
      var res = Drive.Files.list({
        q: "name=" + _q(fileName) + " and trashed=false",
        includeItemsFromAllDrives: true,
        supportsAllDrives: true,
        corpora: "allDrives",
        fields: "files(id,name)"
      });
      if (res.files && res.files.length > 0) {
        fileId = res.files[0].id;
        Logger.log("   🔍 fallback 找到：" + fileName);
      }
    }

    if (!fileId) {
      return { success: false, error: "找不到檔案：" + fileName };
    }

    // 3. 找目標資料夾
    var destFolder = _getFolderByPath(destPath.replace(/\/+$/, ""));
    if (!destFolder) {
      return { success: false, error: "找不到目標資料夾：" + destPath };
    }

    // 4. 建捷徑
    _makeShortcut(fileId, fileName, destFolder.getId());
    return { success: true };

  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

/**
 * 在指定資料夾建立捷徑（已存在則跳過，避免重複）
 */
function _makeShortcut(fileId, name, parentId) {
  var existing = Drive.Files.list({
    q: "name=" + _q(name) +
       " and mimeType='application/vnd.google-apps.shortcut'" +
       " and trashed=false" +
       " and " + _qId(parentId) + " in parents",
    includeItemsFromAllDrives: true,
    supportsAllDrives: true,
    corpora: "allDrives",
    fields: "files(id)"
  });
  if (existing.files && existing.files.length > 0) return;
  Drive.Files.create(
    {
      name: name,
      mimeType: "application/vnd.google-apps.shortcut",
      parents: [parentId],
      shortcutDetails: { targetId: fileId }
    },
    null,
    { supportsAllDrives: true, fields: "id" }
  );
}

/**
 * 依路徑逐層查找資料夾（從根資料夾往下）
 * @param {string} path  例如 "2. 行銷文宣/2.1 產品文宣/產品05"
 * @returns {Folder|null}
 */
function _getFolderByPath(path) {
  var parts = path.replace(/^\/+|\/+$/g, "").split("/")
                  .filter(function(p) { return p.trim() !== ""; });
  if (parts.length === 0) return null;

  var current;
  try {
    current = DriveApp.getFolderById(ROOT_FOLDER_ID);
  } catch (e) {
    Logger.log("❌ 根資料夾 ID 錯誤：" + ROOT_FOLDER_ID);
    return null;
  }

  for (var i = 0; i < parts.length; i++) {
    var name = parts[i].trim();
    var res  = Drive.Files.list({
      q: "name=" + _q(name) +
         " and mimeType='application/vnd.google-apps.folder'" +
         " and trashed=false" +
         " and " + _qId(current.getId()) + " in parents",
      includeItemsFromAllDrives: true,
      supportsAllDrives: true,
      corpora: "allDrives",
      fields: "files(id,name)"
    });
    if (!res.files || res.files.length === 0) {
      Logger.log("找不到資料夾：" + name +
        "（在 " + parts.slice(0, i).join("/") + " 下）");
      return null;
    }
    current = DriveApp.getFolderById(res.files[0].id);
  }
  return current;
}

/**
 * 把字串包成 Drive API 查詢用的單引號格式
 * 處理名稱中出現的單引號（以 \' 跳脫）和反斜線
 * 例：_q("O'Brien") → "'O\\'Brien'"
 */
function _q(str) {
  var escaped = String(str)
    .replace(/\\/g, "\\\\")
    .replace(/'/g,  "\\'");
  return "'" + escaped + "'";
}

/**
 * 把資料夾/檔案 ID 包成查詢格式（ID 不含特殊字元，直接包單引號）
 */
function _qId(id) {
  return "'" + id + "'";
}

// ══════════════════════════════════════════════════════════════
// ⑨ 新功能：掃描 / 院所設定 / 母檔管理
// ══════════════════════════════════════════════════════════════

// ─── 掃描新檔案 ────────────────────────────────────────────────

/**
 * scanForNewFiles()
 * 掃描 2.1 產品文宣 根目錄和各品項資料夾，列出尚未整理的檔案
 * （不在品項子資料夾內、或檔名不符命名規則的檔案）
 * 結果寫入試算表新分頁「🔍 掃描結果」
 */
function scanForNewFiles() {
  var base21 = "2. 行銷文宣/2.1 產品文宣";
  var base8  = "8. 品項分類軸";
  var ss     = SpreadsheetApp.getActiveSpreadsheet();

  // 建立或清空掃描結果分頁
  var wsName = "🔍 掃描結果";
  var ws = ss.getSheetByName(wsName);
  if (ws) ws.clear();
  else    ws = ss.insertSheet(wsName);

  // 標題
  ws.getRange("A1").setValue("掃描時間：" + new Date().toLocaleString("zh-TW"));
  ws.getRange("A1").setFontWeight("bold");
  var headers = ["#","位置","檔案名稱","大小(bytes)","建議命名","建議目標資料夾","處理狀態"];
  ws.getRange(2, 1, 1, headers.length).setValues([headers]);
  ws.getRange(2, 1, 1, headers.length).setBackground("#1F3864").setFontColor("white").setFontWeight("bold");

  var rows = [];
  var count = 0;

  // 掃描 2.1 產品文宣 根目錄（不在子資料夾的散落檔案）
  var rootFolder = _getFolderByPath(base21);
  if (rootFolder) {
    var rootFiles = rootFolder.getFiles();
    while (rootFiles.hasNext()) {
      var f = rootFiles.next();
      count++;
      rows.push([count, base21 + "/（根目錄）", f.getName(), f.getSize(),
        "→ 需依命名規則重命名", "→ 移至對應品項資料夾", "⚠️ 待處理"]);
    }
  }

  // 掃描 8. 品項分類軸 各品項/各文件類型子資料夾，檢查是否為空
  var folder8 = _getFolderByPath(base8);
  if (folder8) {
    var products = folder8.getFolders();
    while (products.hasNext()) {
      var prodFolder = products.next();
      var prodName   = prodFolder.getName();
      var subFolders = prodFolder.getFolders();
      while (subFolders.hasNext()) {
        var sub = subFolders.next();
        var fileIter = sub.getFiles();
        if (!fileIter.hasNext()) {
          count++;
          rows.push([count, base8 + "/" + prodName + "/" + sub.getName(),
            "（空資料夾）", 0, "", "", "📭 尚無捷徑"]);
        }
      }
    }
  }

  // 寫入結果
  if (rows.length > 0) {
    ws.getRange(3, 1, rows.length, headers.length).setValues(rows);
    // 上色：待處理=橘，尚無捷徑=黃
    for (var r = 0; r < rows.length; r++) {
      var status = rows[r][6];
      var bg = status === "⚠️ 待處理" ? "#FFE0B2" :
               status === "📭 尚無捷徑" ? "#FFF9C4" : "#FFFFFF";
      ws.getRange(r + 3, 7).setBackground(bg);
    }
  }

  // 自動調整欄寬
  ws.setColumnWidth(2, 250);
  ws.setColumnWidth(3, 250);
  ws.setColumnWidth(5, 200);
  ws.setColumnWidth(6, 200);

  SpreadsheetApp.flush();
  Browser.msgBox(
    "掃描完成！共 " + count + " 筆\n\n" +
    "結果已寫入「🔍 掃描結果」分頁\n" +
    "• ⚠️ 待處理：散落在根目錄的檔案，需重命名並移至品項資料夾\n" +
    "• 📭 尚無捷徑：品項子資料夾為空，需執行 runAll() / runDM()"
  );
}

// ─── 院所分類軸設定 ────────────────────────────────────────────

/**
 * buildAllHospitalSubfolders()
 * 為 3. 院所分類軸 下所有院所資料夾建立標準子資料夾
 * （同意書 / 報告範本 / 報價單 / 進院資料 / 文宣品_DM / 合約）
 * 已有的子資料夾不會重複建立
 */
function buildAllHospitalSubfolders() {
  var axisFolder = _getFolderByPath("3. 院所分類軸");
  if (!axisFolder) { Browser.msgBox("找不到「3. 院所分類軸」資料夾"); return; }

  var subNames = ["合約","同意書","報告範本","報價單","進院資料","文宣品_DM"];
  var hospitals = axisFolder.getFolders();
  var built = 0, skipped = 0;

  while (hospitals.hasNext()) {
    var hosp = hospitals.next();
    for (var i = 0; i < subNames.length; i++) {
      var existing = hosp.getFoldersByName(subNames[i]);
      if (!existing.hasNext()) {
        hosp.createFolder(subNames[i]);
        built++;
      } else {
        skipped++;
      }
    }
  }

  Browser.msgBox(
    "院所子資料夾建立完成！\n" +
    "✅ 新建：" + built + " 個\n" +
    "⏭️ 已存在跳過：" + skipped + " 個"
  );
}

/**
 * buildStandardHospitalShortcuts()
 * 為單一院所建立標準捷徑（指向 1. 文件範本 或 0. 母檔管理區 的公版文件）
 *
 * 使用方式：
 *   修改下方 TARGET_HOSPITAL 為要處理的院所資料夾名稱，再執行此函式
 *
 * 建立捷徑的文件：
 *   同意書   → 1. 文件範本/1.2 同意書/Word版本/ 和 PDF版本/ 的所有檔案
 *   報價單   → 1. 文件範本/1.3 報價單/公版報價單_20250811.xlsx
 *   進院資料 → 1. 文件範本/1.5 進院與招標/ 的主要文件
 *   文宣品_DM → 2. 行銷文宣/2.1 產品文宣/00_通用文宣/ 的所有檔案
 */
var TARGET_HOSPITAL = "3.1 範例醫院A"; // ← 改成要處理的院所名稱

function buildStandardHospitalShortcuts() {
  var axisFolder = _getFolderByPath("3. 院所分類軸");
  if (!axisFolder) { Browser.msgBox("找不到「3. 院所分類軸」"); return; }

  var hospFolders = axisFolder.getFoldersByName(TARGET_HOSPITAL);
  if (!hospFolders.hasNext()) {
    Browser.msgBox("找不到院所資料夾：" + TARGET_HOSPITAL); return;
  }
  var hosp = hospFolders.next();

  var jobs = [
    // [院所子資料夾名稱, 來源路徑, 是否掃描整個資料夾]
    { sub:"同意書",   srcPath:"1. 文件範本/1.2 同意書/Word版本", scanAll:true },
    { sub:"同意書",   srcPath:"1. 文件範本/1.2 同意書/PDF版本",  scanAll:true },
    { sub:"報價單",   srcPath:"1. 文件範本/1.3 報價單",           scanAll:false,
      files:["公版報價單_20250811.xlsx"] },
    { sub:"進院資料", srcPath:"1. 文件範本/1.5 進院與招標",     scanAll:false,
      files:["進院流程.pdf","1.實驗室認證證書及資料.pdf"] },
    { sub:"進院資料", srcPath:"1. 文件範本/1.7 採檢相關",         scanAll:true },
    { sub:"文宣品_DM",srcPath:"2. 行銷文宣/2.1 產品文宣/00_通用文宣", scanAll:true },
  ];

  var ok = 0, fail = 0;
  for (var i = 0; i < jobs.length; i++) {
    var job   = jobs[i];
    var subFs = hosp.getFoldersByName(job.sub);
    var subF  = subFs.hasNext() ? subFs.next() : hosp.createFolder(job.sub);
    var srcF  = _getFolderByPath(job.srcPath);
    if (!srcF) { Logger.log("找不到來源：" + job.srcPath); fail++; continue; }

    if (job.scanAll) {
      var iter = srcF.getFiles();
      while (iter.hasNext()) {
        var f = iter.next();
        _makeShortcut(f.getId(), f.getName(), subF.getId());
        ok++;
      }
    } else {
      for (var j = 0; j < job.files.length; j++) {
        var found = srcF.getFilesByName(job.files[j]);
        if (found.hasNext()) {
          var ff = found.next();
          _makeShortcut(ff.getId(), ff.getName(), subF.getId());
          ok++;
        } else {
          Logger.log("找不到檔案：" + job.files[j]);
          fail++;
        }
      }
    }
  }

  Browser.msgBox(
    "院所捷徑建立完成！" + TARGET_HOSPITAL + "\n" +
    "✅ 成功：" + ok + " 個  ❌ 失敗：" + fail + " 個"
  );
}

/**
 * buildAllHospitalsShortcuts()
 * 為所有 122 個院所批次建立標準捷徑
 * 注意：執行時間較長（約 10~20 分鐘），建議分批執行
 */
function buildAllHospitalsShortcuts() {
  var axisFolder = _getFolderByPath("3. 院所分類軸");
  if (!axisFolder) { Browser.msgBox("找不到「3. 院所分類軸」資料夾"); return; }

  var srcConf = [
    { sub:"同意書",   paths:["1. 文件範本/1.2 同意書/Word版本",
                              "1. 文件範本/1.2 同意書/PDF版本"], scanAll:true },
    { sub:"報價單",   paths:["1. 文件範本/1.3 報價單"], scanAll:false,
      files:["公版報價單_20250811.xlsx"] },
    { sub:"進院資料", paths:["1. 文件範本/1.7 採檢相關"], scanAll:true },
    { sub:"文宣品_DM",paths:["2. 行銷文宣/2.1 產品文宣/00_通用文宣"], scanAll:true },
  ];

  // 預先取得來源資料夾物件
  var srcFolders = [];
  for (var s = 0; s < srcConf.length; s++) {
    var conf = srcConf[s];
    var folders = [];
    for (var p = 0; p < conf.paths.length; p++) {
      var f = _getFolderByPath(conf.paths[p]);
      if (f) folders.push(f);
    }
    srcFolders.push({ sub:conf.sub, folders:folders,
                      scanAll:conf.scanAll, files:conf.files || [] });
  }

  var hospitals = axisFolder.getFolders();
  var hospCount = 0, shortcutCount = 0;

  while (hospitals.hasNext()) {
    var hosp = hospitals.next();
    hospCount++;

    for (var i = 0; i < srcFolders.length; i++) {
      var job  = srcFolders[i];
      var subF;
      var existing = hosp.getFoldersByName(job.sub);
      subF = existing.hasNext() ? existing.next() : hosp.createFolder(job.sub);

      for (var fi = 0; fi < job.folders.length; fi++) {
        var srcF = job.folders[fi];
        if (job.scanAll) {
          var iter = srcF.getFiles();
          while (iter.hasNext()) {
            var f = iter.next();
            _makeShortcut(f.getId(), f.getName(), subF.getId());
            shortcutCount++;
          }
        } else {
          for (var ji = 0; ji < job.files.length; ji++) {
            var found = srcF.getFilesByName(job.files[ji]);
            if (found.hasNext()) {
              var ff = found.next();
              _makeShortcut(ff.getId(), ff.getName(), subF.getId());
              shortcutCount++;
            }
          }
        }
      }
    }

    if (hospCount % 10 === 0) {
      Logger.log("進度：" + hospCount + " 家院所完成");
      SpreadsheetApp.flush && SpreadsheetApp.flush();
    }
  }

  Browser.msgBox(
    "✅ 全部院所捷徑建立完成！\n" +
    "院所數：" + hospCount + "\n" +
    "捷徑數：" + shortcutCount
  );
}

// ─── 母檔管理區整合 ────────────────────────────────────────────

/**
 * checkMotherFileStatus()
 * 檢查 0. 母檔管理區 各子資料夾的檔案數量
 * 並與 1. 文件範本 比對，報告哪些檔案還沒移過去
 */
function checkMotherFileStatus() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var wsName = "📋 母檔狀態";
  var ws = ss.getSheetByName(wsName) || ss.insertSheet(wsName);
  ws.clear();

  var headers = ["母檔管理區子資料夾","檔案數","狀態說明"];
  ws.getRange(1,1,1,3).setValues([headers]);
  ws.getRange(1,1,1,3).setBackground("#7030A0").setFontColor("white").setFontWeight("bold");

  var motherFolder = _getFolderByPath("0. 母檔管理區");
  if (!motherFolder) { Browser.msgBox("找不到「0. 母檔管理區」"); return; }

  var rows = [];
  var subFolders = motherFolder.getFolders();
  while (subFolders.hasNext()) {
    var sf   = subFolders.next();
    var name = sf.getName();
    var count = 0;
    var files = sf.getFiles();
    while (files.hasNext()) { files.next(); count++; }
    var status = count === 0 ? "📭 空的，需上傳母檔" : "✅ 有 " + count + " 個檔案";
    rows.push([name, count, status]);
  }

  if (rows.length > 0) {
    ws.getRange(2, 1, rows.length, 3).setValues(rows);
    for (var r = 0; r < rows.length; r++) {
      var bg = rows[r][1] === 0 ? "#FFE0B2" : "#E8F5E9";
      ws.getRange(r + 2, 3).setBackground(bg);
    }
  }

  ws.setColumnWidth(1, 200);
  ws.setColumnWidth(3, 250);
  SpreadsheetApp.flush();
  Browser.msgBox("母檔狀態檢查完成！請看「📋 母檔狀態」分頁");
}

/**
 * moveFilesToMotherArea()
 * 把 1. 文件範本 的檔案移到 0. 母檔管理區 對應子資料夾
 * 依下方對應表執行，移動後 1. 文件範本 的原位置只會剩空資料夾
 *
 * 注意：移動後所有從 1. 文件範本 建立的捷徑仍然有效（GDrive 以 ID 追蹤）
 */
var MOTHER_MOVE_MAP = [
  { from:"1. 文件範本/1.2 同意書/Word版本",  to:"0. 母檔管理區/同意書_Word版"       },
  { from:"1. 文件範本/1.2 同意書/PDF版本",   to:"0. 母檔管理區/同意書_PDF版"        },
  { from:"1. 文件範本/1.3 報價單",           to:"0. 母檔管理區/報價單_公版"         },
  { from:"1. 文件範本/1.4 檢測報告",         to:"0. 母檔管理區/報告範本_公版"       },
  { from:"1. 文件範本/1.7 採檢相關",         to:"0. 母檔管理區/採檢相關"            },
];

function moveFilesToMotherArea() {
  var moved = 0, fail = 0;
  for (var i = 0; i < MOTHER_MOVE_MAP.length; i++) {
    var m       = MOTHER_MOVE_MAP[i];
    var srcF    = _getFolderByPath(m.from);
    var destF   = _getFolderByPath(m.to);
    if (!srcF || !destF) {
      Logger.log("❌ 找不到路徑：" + m.from + " 或 " + m.to);
      fail++; continue;
    }
    var files = srcF.getFiles();
    while (files.hasNext()) {
      var f = files.next();
      try { f.moveTo(destF); moved++; Logger.log("✅ 移動：" + f.getName()); }
      catch (e) { Logger.log("❌ " + f.getName() + "：" + e); fail++; }
    }
  }
  Browser.msgBox(
    "母檔移動完成！\n✅ 成功：" + moved + "\n❌ 失敗：" + fail +
    "\n\n⚠️ 原有捷徑仍自動有效（GDrive 以檔案 ID 追蹤）"
  );
}


// ══════════════════════════════════════════════════════════════
// ⑩ 院所客製文宣 → 8.品項分類軸/文宣品_DM 捷徑
// ══════════════════════════════════════════════════════════════

/**
 * 設定表：院所資料夾 → 對應的品項資料夾清單
 *
 * 說明：
 *   每筆設定 = 某家院所的客製文宣，要讓哪些品項的 8.品項分類軸 看得到
 *   一家院所可對應多個品項（陣列）
 *   若院所 文宣品_DM 資料夾是空的，會自動跳過
 *
 * 新增院所：照格式在陣列內加一行即可
 */
var HOSPITAL_PRODUCT_DM_MAP = [
  // 格式：{ hospital:"院所資料夾名稱", products:["品項資料夾名稱", ...] }
  // 以下為示範，請換成你自己的院所與品項
  { hospital:"3.1 範例醫院A",
    products:["05~07_產品05 1.0~3.0"] },

  { hospital:"3.2 範例診所B",
    products:["01_產品01",
              "09_產品09（樣本A）"] },
];

/**
 * buildHospitalDMtoProductAxis()
 *
 * 依 HOSPITAL_PRODUCT_DM_MAP 設定，把每家院所「3.院所分類軸/[院所]/文宣品_DM/」
 * 裡的每個檔案，在「8.品項分類軸/[品項]/文宣品_DM/」建立捷徑
 *
 * 特性：
 *   - 捷徑檔名會加上「[院所名] 」前綴，方便辨識來源
 *   - 已存在的捷徑不會重複建立
 *   - 院所 文宣品_DM 資料夾為空時自動跳過
 */
function buildHospitalDMtoProductAxis() {
  var axis3 = "3. 院所分類軸";
  var axis8 = "8. 品項分類軸";
  var ok = 0, skip = 0, fail = 0;

  Logger.log("═══ 院所客製文宣 → 8.品項分類軸 捷徑建立 ═══");

  for (var i = 0; i < HOSPITAL_PRODUCT_DM_MAP.length; i++) {
    var entry      = HOSPITAL_PRODUCT_DM_MAP[i];
    var hospName   = entry.hospital;
    var products   = entry.products;

    // 取得院所的 文宣品_DM 資料夾
    var hospFolder = _getFolderByPath(axis3 + "/" + hospName);
    if (!hospFolder) {
      Logger.log("⚠️ 找不到院所：" + hospName);
      fail++; continue;
    }
    var dmFolders = hospFolder.getFoldersByName("文宣品_DM");
    if (!dmFolders.hasNext()) {
      Logger.log("⚠️ " + hospName + " 沒有文宣品_DM 資料夾");
      skip++; continue;
    }
    var dmFolder = dmFolders.next();

    // 列出院所 DM 資料夾內的所有檔案
    var files = dmFolder.getFiles();
    var fileList = [];
    while (files.hasNext()) { fileList.push(files.next()); }
    if (fileList.length === 0) {
      Logger.log("⏭️ " + hospName + " 文宣品_DM 是空的，跳過");
      skip++; continue;
    }

    // 對每個目標品項建立捷徑
    for (var p = 0; p < products.length; p++) {
      var productName  = products[p];
      var destPath     = axis8 + "/" + productName + "/文宣品_DM";
      var destFolder   = _getFolderByPath(destPath);
      if (!destFolder) {
        Logger.log("❌ 找不到品項資料夾：" + destPath);
        fail++; continue;
      }

      for (var f = 0; f < fileList.length; f++) {
        var file         = fileList[f];
        // 捷徑名稱加院所前綴，例如「[院所A] 院所A小單張0527.pdf」
        var shortcutName = "[" + hospName.replace(/^[\d.]+\s*/, "") + "] " + file.getName();
        _makeShortcut(file.getId(), shortcutName, destFolder.getId());
        ok++;
        Logger.log("✅ " + shortcutName + " → " + productName + "/文宣品_DM");
      }
    }
  }

  Browser.msgBox(
    "院所客製文宣捷徑建立完成！\n" +
    "✅ 建立：" + ok + " 個\n" +
    "⏭️ 跳過：" + skip + " 個（空資料夾）\n" +
    "❌ 失敗：" + fail + " 個\n\n" +
    "8.品項分類軸/[品項]/文宣品_DM/ 已可看到院所客製版（帶 [院所名] 前綴）"
  );
}

/**
 * addSingleHospitalDMtoProduct()
 *
 * 快速新增單一院所的客製文宣捷徑，不需要修改 HOSPITAL_PRODUCT_DM_MAP
 *
 * 使用方式：修改下方兩個變數後執行
 */
var SINGLE_HOSPITAL  = "3.1 範例醫院A";   // ← 改成院所資料夾名稱
var SINGLE_PRODUCTS  = [                       // ← 改成對應品項資料夾名稱
  "16_產品16"
];

function addSingleHospitalDMtoProduct() {
  HOSPITAL_PRODUCT_DM_MAP = [{ hospital: SINGLE_HOSPITAL, products: SINGLE_PRODUCTS }];
  buildHospitalDMtoProductAxis();
}


// ══════════════════════════════════════════════════════════════
// ⑪ 自動掃描院所客製文宣 → 判斷品項 → 建捷徑
// ══════════════════════════════════════════════════════════════

/**
 * 關鍵字 → 品項資料夾 對應表
 * 檔名中只要包含任一關鍵字，就會在對應品項的 8.品項分類軸/文宣品_DM 建捷徑
 * 可自行新增關鍵字或品項
 */
var KEYWORD_PRODUCT_MAP = [
  // ⚠️ 把這裡換成你自己的產品與關鍵字（以下皆為佔位示範）
  { keywords: ["產品05", "產品05關鍵字"],
    products: ["05~07_產品05 1.0~3.0"] },

  { keywords: ["產品01", "產品01關鍵字"],
    products: ["01_產品01"] },

  { keywords: ["產品02", "產品02關鍵字"],
    products: ["02_產品02 方案A（第一階段）",
               "03_產品02 方案B（第一階段）",
               "04_產品02 方案C（第二階段）"] },

  { keywords: ["產品09", "產品09關鍵字"],
    products: ["09_產品09（樣本A）",
               "10_產品09（樣本B）"] },

  { keywords: ["產品11", "產品11關鍵字"],
    products: ["11_產品11（樣本A）",
               "12_產品11（樣本B）"] },

  { keywords: ["產品14", "產品14關鍵字"],
    products: ["14_產品14"] },

  { keywords: ["產品16", "產品16關鍵字"],
    products: ["16_產品16"] },

  { keywords: ["產品17", "產品17關鍵字"],
    products: ["17_產品17"] },

  { keywords: ["產品18", "產品18關鍵字"],
    products: ["18_產品18"] },

  { keywords: ["產品19", "產品19關鍵字"],
    products: ["19_產品19"] },

  { keywords: ["產品20", "產品20關鍵字"],
    products: ["20_產品20 方案A",
               "21_產品20 方案B"] },

  { keywords: ["產品08", "產品08關鍵字"],
    products: ["08_產品08"] },

  { keywords: ["產品36", "產品36關鍵字"],
    products: ["36_產品36 A",
               "37_產品36 B",
               "38_產品36 C"] },

  { keywords: ["產品23", "產品23關鍵字"],
    products: ["23_產品23"] },

  { keywords: ["產品24", "產品24關鍵字"],
    products: ["24_產品24"] },
];

/**
 * 根據檔名判斷對應的品項資料夾（可能有多個）
 * @param {string} fileName
 * @returns {string[]} 品項資料夾名稱陣列（空陣列 = 無法判斷）
 */
function _detectProductsFromName(fileName) {
  var name    = fileName.toUpperCase();
  var matched = {};   // 用物件去重
  for (var i = 0; i < KEYWORD_PRODUCT_MAP.length; i++) {
    var entry = KEYWORD_PRODUCT_MAP[i];
    for (var k = 0; k < entry.keywords.length; k++) {
      if (name.indexOf(entry.keywords[k].toUpperCase()) !== -1) {
        for (var p = 0; p < entry.products.length; p++) {
          matched[entry.products[p]] = true;
        }
        break;
      }
    }
  }
  return Object.keys(matched);
}

/**
 * autoScanAndLinkHospitalDM()
 *
 * 全自動：掃描所有院所的文宣品_DM 資料夾
 *   → 分析每個檔案名稱 → 判斷對應品項
 *   → 在 8.品項分類軸/[品項]/文宣品_DM/ 建立捷徑（帶院所名前綴）
 *   → 結果寫入試算表「🔗 自動掃描結果」分頁
 *
 * 無法判斷品項的檔案會標記「⚠️ 無法辨識」，可人工補充關鍵字後重跑
 */
function autoScanAndLinkHospitalDM() {
  var axis3 = "3. 院所分類軸";
  var axis8 = "8. 品項分類軸";
  var ss    = SpreadsheetApp.getActiveSpreadsheet();

  // 建立/清空結果分頁
  var wsName = "🔗 自動掃描結果";
  var ws = ss.getSheetByName(wsName);
  if (ws) ws.clear();
  else    ws = ss.insertSheet(wsName);

  var headers = ["#","院所","檔案名稱","識別到的品項","捷徑建立位置","狀態"];
  ws.getRange(1, 1, 1, headers.length).setValues([headers]);
  ws.getRange(1, 1, 1, headers.length)
    .setBackground("#375623").setFontColor("white").setFontWeight("bold");
  ws.setFrozenRows(1);

  var axisFolder = _getFolderByPath(axis3);
  if (!axisFolder) { Browser.msgBox("找不到「3. 院所分類軸」"); return; }

  var rows      = [];
  var rowNum    = 0;
  var ok = 0, unknown = 0, skipped = 0;
  var hospitals = axisFolder.getFolders();

  while (hospitals.hasNext()) {
    var hosp     = hospitals.next();
    var hospName = hosp.getName();

    // 找院所的 文宣品_DM 子資料夾
    var dmFolders = hosp.getFoldersByName("文宣品_DM");
    if (!dmFolders.hasNext()) { skipped++; continue; }
    var dmFolder = dmFolders.next();

    var files = dmFolder.getFiles();
    if (!files.hasNext()) { skipped++; continue; }

    while (files.hasNext()) {
      var file     = files.next();
      var fileName = file.getName();
      rowNum++;

      // 自動判斷品項
      var detectedProducts = _detectProductsFromName(fileName);

      if (detectedProducts.length === 0) {
        // 無法辨識 → 記錄到試算表，不建捷徑
        unknown++;
        rows.push([rowNum, hospName, fileName, "（無法辨識）",
          "─", "⚠️ 無法辨識，請補充關鍵字"]);
        continue;
      }

      // 建立捷徑
      var shortcutName = "[" + hospName.replace(/^\d+\.\d*\s*/, "") + "] " + fileName;
      var destList     = [];

      for (var p = 0; p < detectedProducts.length; p++) {
        var destPath   = axis8 + "/" + detectedProducts[p] + "/文宣品_DM";
        var destFolder = _getFolderByPath(destPath);
        if (destFolder) {
          _makeShortcut(file.getId(), shortcutName, destFolder.getId());
          destList.push(detectedProducts[p]);
          ok++;
        }
      }

      rows.push([rowNum, hospName, fileName,
        detectedProducts.join("\n"),
        destList.map(function(d) { return "8.品項/" + d + "/文宣品_DM"; }).join("\n"),
        destList.length > 0 ? "✅ 已建捷徑" : "❌ 目標資料夾不存在"]);
    }
  }

  // 寫入試算表
  if (rows.length > 0) {
    ws.getRange(2, 1, rows.length, headers.length).setValues(rows);
    // 上色
    for (var r = 0; r < rows.length; r++) {
      var status = rows[r][5];
      var bg = status.indexOf("✅") !== -1 ? "#E8F5E9" :
               status.indexOf("⚠️") !== -1 ? "#FFF9C4" : "#FFEBEE";
      ws.getRange(r + 2, 6).setBackground(bg);
    }
    ws.setRowHeights(2, rows.length, 30);
  }

  // 調整欄寬
  ws.setColumnWidth(2, 160);
  ws.setColumnWidth(3, 260);
  ws.setColumnWidth(4, 220);
  ws.setColumnWidth(5, 280);
  ws.setColumnWidth(6, 200);
  ws.setColumnWidth(1, 40);
  SpreadsheetApp.flush();

  Browser.msgBox(
    "自動掃描完成！\n\n" +
    "✅ 已建捷徑：" + ok + " 個\n" +
    "⚠️ 無法辨識：" + unknown + " 個\n" +
    "⏭️ 跳過（空資料夾）：" + skipped + " 個\n\n" +
    "詳見試算表「🔗 自動掃描結果」分頁\n" +
    "無法辨識的檔案請在 KEYWORD_PRODUCT_MAP 新增關鍵字後重跑"
  );
}

/**
 * addKeyword()
 * 快速新增關鍵字對應（在控制台輸入後執行）
 * 例：ADD_KEYWORD = "產品23別名"; ADD_PRODUCT = "23_產品23"
 */
var ADD_KEYWORD = "在此填關鍵字";   // ← 填入新關鍵字
var ADD_PRODUCT = "在此填品項資料夾名稱";  // ← 填入對應品項

function addKeyword() {
  // 找現有的相同品項，合併關鍵字
  for (var i = 0; i < KEYWORD_PRODUCT_MAP.length; i++) {
    if (KEYWORD_PRODUCT_MAP[i].products.indexOf(ADD_PRODUCT) !== -1) {
      KEYWORD_PRODUCT_MAP[i].keywords.push(ADD_KEYWORD);
      Browser.msgBox("✅ 已將「" + ADD_KEYWORD + "」加入品項「" + ADD_PRODUCT + "」的關鍵字清單\n重跑 autoScanAndLinkHospitalDM() 即可");
      return;
    }
  }
  // 新品項
  KEYWORD_PRODUCT_MAP.push({ keywords:[ADD_KEYWORD], products:[ADD_PRODUCT] });
  Browser.msgBox("✅ 已新增對應：「" + ADD_KEYWORD + "」→「" + ADD_PRODUCT + "」\n重跑 autoScanAndLinkHospitalDM() 即可");
}


// ══════════════════════════════════════════════════════════════
// ⑫ 2.2 客製化文宣：掃描 → 重命名 → 建捷徑到 8.品項分類軸
// 【2026-12-06 停用】2.2 已併入 3. 院所分類軸並封存，以下兩個函式只顯示說明
var CO_22_ARCHIVED_MSG = "「2.2 客製化文宣」已於 2026-12-06 併入「3. 院所分類軸」並封存。\n\n" +
  "院所客製 DM 請放在：3. 院所分類軸/[院所]/文宣品_DM\n" +
  "要建捷徑到 7. 品項分類軸，請改執行 autoScanAndLinkHospitalDM()";

// ══════════════════════════════════════════════════════════════

/**
 * autoProcess22CustomDM()
 *
 * 全自動處理 2. 行銷文宣/2.2 客製化文宣/ 下所有院所的客製文宣：
 *   ① 掃描每個院所子資料夾的所有檔案
 *   ② 依關鍵字判斷對應品項
 *   ③ 重新命名：「[院所名]_[品項縮寫]_[原始描述].[副檔名]」
 *      （無法判斷品項時：「[院所名]_[原始檔名]」）
 *   ④ 在 8.品項分類軸/[品項]/文宣品_DM/ 建立捷徑
 *   ⑤ 結果寫入試算表「📂 客製文宣處理結果」分頁
 *
 * 特性：
 *   - 已是正確命名格式（含院所名前綴）的檔案不會重複改名
 *   - 已存在的捷徑不會重複建立
 *   - 無法辨識品項的檔案仍會重命名（加院所前綴）但不建捷徑，標 ⚠️ 供人工確認
 */
function autoProcess22CustomDM() {
  Browser.msgBox(CO_22_ARCHIVED_MSG); return;   // 2026-12-06 停用，避免誤改 3. 院所分類軸 的檔名
  var base22 = "2. 行銷文宣/2.2 客製化文宣";
  var base8  = "8. 品項分類軸";
  var ss     = SpreadsheetApp.getActiveSpreadsheet();

  // 建立/清空結果分頁
  var wsName = "📂 客製文宣處理結果";
  var ws = ss.getSheetByName(wsName);
  if (ws) ws.clear();
  else    ws = ss.insertSheet(wsName);

  var headers = ["#","院所","原始檔名","新檔名","識別品項","捷徑位置","狀態"];
  ws.getRange(1, 1, 1, headers.length).setValues([headers]);
  ws.getRange(1, 1, 1, headers.length)
    .setBackground("#833C00").setFontColor("white").setFontWeight("bold");
  ws.setFrozenRows(1);

  // 品項縮寫對應表（用於產生新檔名）
  var PRODUCT_ABBR = {
    "01_產品01":              "產品01",
    "02_產品02 方案A（第一階段）":             "產品02",
    "03_產品02 方案B（第一階段）":                "產品02",
    "04_產品02 方案C（第二階段）":          "產品02",
    "05~07_產品05 1.0~3.0":           "產品05",
    "08_產品08":                       "產品08",
    "09_產品09（樣本A）":              "產品09",
    "10_產品09（樣本B）":              "產品09",
    "11_產品11（樣本A）":                 "產品11",
    "12_產品11（樣本B）":                 "產品11",
    "13_優惠套組_產品09+產品11 雙檢測（樣本A）":           "產品09+產品11",
    "14_產品14":                         "產品14",
    "15_優惠套組_產品09+產品11+產品14 三檢測（樣本A）":        "產品09+產品11+產品14",
    "16_產品16":                       "產品16",
    "17_產品17":                  "產品17",
    "18_產品18":                    "產品18",
    "19_產品19":               "產品19",
    "20_產品20 方案A":      "產品20",
    "21_產品20 方案B":      "產品20",
    "22_產品20+產品01":                              "產品20+產品01",
    "36_產品36 A":                                   "產品36",
    "37_產品36 B":                                   "產品36",
    "38_產品36 C":                                   "產品36",
    "23_產品23":                   "產品23",
    "24_產品24":                           "產品24",
  };

  var base22Folder = _getFolderByPath(base22);
  if (!base22Folder) { Browser.msgBox("找不到「2.2 客製化文宣」資料夾"); return; }

  var rows   = [];
  var rowNum = 0, ok = 0, renamed = 0, unknown = 0;
  var hospIter = base22Folder.getFolders();

  while (hospIter.hasNext()) {
    var hospFolder = hospIter.next();
    var hospName   = hospFolder.getName();   // e.g. "範例診所J"
    var fileIter   = hospFolder.getFiles();

    while (fileIter.hasNext()) {
      var file      = fileIter.next();
      var origName  = file.getName();
      rowNum++;

      // ① 判斷品項
      var detectedProducts = _detectProductsFromName(origName);
      // 也用院所名稱輔助判斷（院所名可能含品項關鍵字）
      if (detectedProducts.length === 0) {
        detectedProducts = _detectProductsFromName(hospName + " " + origName);
      }

      // ② 產生新檔名
      var ext      = origName.lastIndexOf(".") !== -1
                     ? origName.substring(origName.lastIndexOf("."))
                     : "";
      var baseName = origName.lastIndexOf(".") !== -1
                     ? origName.substring(0, origName.lastIndexOf("."))
                     : origName;

      var newName;
      var alreadyNamed = (origName.indexOf(hospName) === 0);   // 已有院所名前綴

      if (alreadyNamed) {
        newName = origName;   // 不重複改名
      } else if (detectedProducts.length > 0) {
        // 有品項：[院所名]_[品項縮寫]_[原始描述].[ext]
        var abbr = PRODUCT_ABBR[detectedProducts[0]] || detectedProducts[0].split("_")[0];
        newName  = hospName + "_" + abbr + "_" + baseName + ext;
      } else {
        // 無品項：[院所名]_[原始檔名]
        newName = hospName + "_" + origName;
      }

      // ③ 執行重命名（名稱有變才改）
      var didRename = false;
      if (newName !== origName) {
        try {
          file.setName(newName);
          didRename = true;
          renamed++;
          Logger.log("✏️ 重命名：" + origName + " → " + newName);
        } catch (ex) {
          Logger.log("❌ 重命名失敗：" + origName + "\n  " + ex);
          newName = origName;   // 保留原名繼續後續步驟
        }
      }

      // ④ 建立捷徑到 8.品項分類軸
      var destList = [];
      if (detectedProducts.length > 0) {
        for (var p = 0; p < detectedProducts.length; p++) {
          var destPath   = base8 + "/" + detectedProducts[p] + "/文宣品_DM";
          var destFolder = _getFolderByPath(destPath);
          if (destFolder) {
            _makeShortcut(file.getId(), newName, destFolder.getId());
            destList.push(detectedProducts[p].split("_")[0]); // 只顯示代號
            ok++;
          }
        }
      } else {
        unknown++;
      }

      // ⑤ 記錄到試算表
      var status  = detectedProducts.length > 0
                    ? (didRename ? "✅ 重命名＋建捷徑" : "✅ 已命名＋建捷徑")
                    : (didRename ? "⚠️ 已重命名，品項待確認" : "⚠️ 無法辨識品項");
      rows.push([
        rowNum,
        hospName,
        origName,
        newName,
        detectedProducts.length > 0 ? detectedProducts.join(", ") : "（無法辨識）",
        destList.length > 0 ? "8.品項/" + destList.join(" / ") + "/文宣品_DM" : "─",
        status
      ]);
    }
  }

  // 寫入試算表
  if (rows.length > 0) {
    ws.getRange(2, 1, rows.length, headers.length).setValues(rows);
    for (var r = 0; r < rows.length; r++) {
      var st  = rows[r][6];
      var bg  = st.indexOf("✅") !== -1 ? "#E8F5E9" :
                st.indexOf("⚠️") !== -1 ? "#FFF9C4" : "#FFEBEE";
      ws.getRange(r + 2, 7).setBackground(bg);
      ws.setRowHeight(r + 2, 28);
    }
  }

  // 欄寬
  [40, 120, 220, 220, 200, 260, 160].forEach(function(w, i) {
    ws.setColumnWidth(i + 1, w);
  });
  SpreadsheetApp.flush();

  Browser.msgBox(
    "2.2 客製化文宣處理完成！\n\n" +
    "✅ 建立捷徑：" + ok + " 個\n" +
    "✏️ 重新命名：" + renamed + " 個\n" +
    "⚠️ 無法辨識品項：" + unknown + " 個\n\n" +
    "詳見試算表「📂 客製文宣處理結果」分頁\n" +
    "⚠️ 無法辨識的檔案：在「🔗 自動掃描結果」或執行 addKeyword() 補充關鍵字"
  );
}

/**
 * preview22CustomDM()
 * 僅掃描列出 2.2 客製化文宣的所有檔案和判斷結果，不實際改名或建捷徑
 * 用於確認命名方案是否正確
 */
function preview22CustomDM() {
  Browser.msgBox(CO_22_ARCHIVED_MSG); return;   // 2026-12-06 停用
  var base22   = "2. 行銷文宣/2.2 客製化文宣";
  var folder22 = _getFolderByPath(base22);
  if (!folder22) { Browser.msgBox("找不到「2.2 客製化文宣」"); return; }

  Logger.log("═══ 預覽：2.2 客製化文宣 ═══\n");
  var hospIter = folder22.getFolders();

  while (hospIter.hasNext()) {
    var hospFolder = hospIter.next();
    var hospName   = hospFolder.getName();
    var fileIter   = hospFolder.getFiles();
    Logger.log("【" + hospName + "】");

    while (fileIter.hasNext()) {
      var file     = fileIter.next();
      var origName = file.getName();
      var detected = _detectProductsFromName(origName);
      if (detected.length === 0) {
        detected = _detectProductsFromName(hospName + " " + origName);
      }

      var ext      = origName.lastIndexOf(".") !== -1
                     ? origName.substring(origName.lastIndexOf(".")) : "";
      var baseName = origName.substring(0, origName.length - ext.length);

      var newName  = origName.indexOf(hospName) === 0 ? origName :
                     detected.length > 0
                     ? hospName + "_[品項縮寫]_" + baseName + ext
                     : hospName + "_" + origName;

      Logger.log("  原始：" + origName);
      Logger.log("  新名：" + newName);
      Logger.log("  品項：" + (detected.length > 0 ? detected.join(" / ") : "⚠️ 無法辨識"));
      Logger.log("");
    }
  }

  Browser.msgBox(
    "預覽完成！\n請到「Apps Script → 執行紀錄」查看每個檔案的命名方案\n" +
    "確認無誤後執行 autoProcess22CustomDM() 正式處理"
  );
}

// ══════════════════════════════════════════════════════════════
// ⑬ 診斷工具：確認所有關鍵路徑是否可找到
// ══════════════════════════════════════════════════════════════

/**
 * runDiagnostics()
 * 測試所有關鍵資料夾路徑，找不到的標 ❌
 * 結果同時寫入試算表「🔧 系統診斷」分頁 AND 彈出摘要視窗
 * 建議：任何函式出問題前，先跑這個確認路徑
 */
function runDiagnostics() {
  var paths = [
    "0. 母檔管理區",
    "1. 文件範本",
    "1. 文件範本/1.2 同意書",
    "1. 文件範本/1.2 同意書/Word版本",
    "1. 文件範本/1.2 同意書/PDF版本",
    "1. 文件範本/1.3 報價單",
    "1. 文件範本/1.4 檢測報告",
    "1. 文件範本/1.4 檢測報告/特管版本",
    "1. 文件範本/1.5 進院與招標",
    "1. 文件範本/1.7 採檢相關",
    "2. 行銷文宣",
    "2. 行銷文宣/2.1 產品文宣",
    "2. 行銷文宣/2.1 產品文宣/00_通用文宣",
    "2. 行銷文宣/2.1 產品文宣/01_產品01",
    "2. 行銷文宣/2.1 產品文宣/05~07_產品05 1.0~3.0",
    "2. 行銷文宣/_封存",                // 2.2 客製化文宣 2026-12-06 封存於此
    "7. 品項分類軸/00_產品簡報_母檔",   // 原「2.4 產品簡報」重編後已搬到此
    "3. 院所分類軸",
    "3. 院所分類軸/3.001_範例醫院A/文宣品_DM",   // 院所客製 DM 現在放這種位置
    "7. 品項分類軸",
    "7. 品項分類軸/00_通用文宣/文宣品_DM",
    "7. 品項分類軸/01_產品01",
    "7. 品項分類軸/01_產品01/文宣品_DM",
    "7. 品項分類軸/03_產品05 1.0~3.0",
    "7. 品項分類軸/10_產品16",
  ];

  var ss     = SpreadsheetApp.getActiveSpreadsheet();
  var wsName = "🔧 系統診斷";
  var ws     = ss.getSheetByName(wsName);
  if (ws) ws.clear();
  else    ws = ss.insertSheet(wsName, 0);  // 插到第一個位置

  var headers = ["路徑","狀態","說明"];
  ws.getRange(1, 1, 1, 3).setValues([headers]);
  ws.getRange(1, 1, 1, 3)
    .setBackground("#1F3864").setFontColor("white").setFontWeight("bold");

  ws.getRange("A1:A1").setValue(
    "診斷時間：" + new Date().toLocaleString("zh-TW") +
    "  ｜  ROOT_FOLDER_ID：" + ROOT_FOLDER_ID
  );

  var rows    = [];
  var okCount = 0, failCount = 0;

  for (var i = 0; i < paths.length; i++) {
    var path   = paths[i];
    var folder = _getFolderByPath(path);
    var status, note, bg;

    if (folder) {
      // 計算資料夾內的檔案數
      var fileCount   = 0;
      var fileIter    = folder.getFiles();
      while (fileIter.hasNext()) { fileIter.next(); fileCount++; }
      var folderCount = 0;
      var subIter     = folder.getFolders();
      while (subIter.hasNext()) { subIter.next(); folderCount++; }

      status = "✅ 找到";
      note   = "子資料夾：" + folderCount + "  ｜  檔案：" + fileCount;
      bg     = "#E8F5E9";
      okCount++;
    } else {
      status = "❌ 找不到";
      note   = "路徑不存在，請確認資料夾名稱或 ROOT_FOLDER_ID";
      bg     = "#FFEBEE";
      failCount++;
    }

    rows.push([path, status, note]);
    ws.getRange(i + 2, 2).setBackground(bg);
  }

  ws.getRange(2, 1, rows.length, 3).setValues(rows);
  ws.setColumnWidth(1, 380);
  ws.setColumnWidth(2, 100);
  ws.setColumnWidth(3, 300);
  ws.setFrozenRows(1);
  SpreadsheetApp.flush();

  var summary =
    "診斷完成！\n\n" +
    "✅ 可找到：" + okCount + " 個\n" +
    "❌ 找不到：" + failCount + " 個\n\n";

  if (failCount > 0) {
    summary +=
      "常見原因：\n" +
      "1. ROOT_FOLDER_ID 填錯（請再確認）\n" +
      "2. 資料夾名稱有空格/全形字元差異\n" +
      "3. 8.品項分類軸 還有括號（需執行 fixFolderName8()）\n\n" +
      "請到「🔧 系統診斷」分頁查看哪些路徑找不到";
  } else {
    summary += "所有路徑均正常！可安心執行各項函式";
  }

  Browser.msgBox(summary);
}

// ══════════════════════════════════════════════════════════════
// ⑭ 儀表板更新：說明頁 + 進度總覽 同步更新
// ══════════════════════════════════════════════════════════════

/**
 * refreshDashboard()
 * 一鍵更新試算表所有動態內容：
 *   • 說明（第一頁）→ 顯示最後更新時間、各功能執行狀態
 *   • 📊 進度總覽   → 重算品項捷徑、文宣捷徑、掃描狀態
 * 建議：每次執行完 runAll() / runDM() / 掃描函式後，都跑一次
 */
function refreshDashboard() {
  var ss  = SpreadsheetApp.getActiveSpreadsheet();
  var now = new Date().toLocaleString("zh-TW");

  // ── 1. 更新「說明」分頁 ───────────────────────────────────────
  // 定義在外層，讓說明頁和進度總覽都能使用
  var sheetStats = [
    { label:"品項捷徑（180）", name: SHEET_180,
      colStatus: C180.status, start: DATA_START },
    { label:"文宣捷徑（58）",  name: SHEET_58,
      colStatus: C58.status,  start: DATA_START },
  ];

  var wsDesc = ss.getSheetByName("說明");
  if (wsDesc) {
    // 清空舊的狀態區（第 20 行以後）
    var lastRow = wsDesc.getLastRow();
    if (lastRow >= 20) wsDesc.getRange(20, 1, lastRow - 19, 6).clearContent();

    var statusRows = [
      ["📅 最後更新時間", now, "", "", "", ""],
      ["", "", "", "", "", ""],
      ["功能", "分頁名稱", "狀態", "完成數", "失敗數", "備註"],
    ];

    for (var i = 0; i < sheetStats.length; i++) {
      var s  = sheetStats[i];
      var ws = ss.getSheetByName(s.name);
      if (!ws) {
        statusRows.push([s.label, s.name, "分頁不存在", "-", "-", ""]);
        continue;
      }
      var last = ws.getLastRow();
      var ok = 0, fail = 0, pending = 0;
      for (var r = s.start; r <= last; r++) {
        var v = ws.getRange(r, s.colStatus).getValue();
        if (v === "✅") ok++;
        else if (v === "❌") fail++;
        else if (ws.getRange(r, s.colStatus - 3).getValue()) pending++;
      }
      var total  = ok + fail + pending;
      var pct    = total > 0 ? Math.round(ok / total * 100) + "%" : "0%";
      statusRows.push([s.label, s.name,
        ok === total ? "✅ 全部完成" : (fail > 0 ? "❌ 有失敗" : "🔄 進行中"),
        ok + " / " + total + " (" + pct + ")", fail,
        pending > 0 ? pending + " 筆待處理" : ""]);
    }

    // 掃描結果分頁狀態
    var scanSheets = ["🔍 掃描結果","🔗 自動掃描結果","📂 客製文宣處理結果"];
    for (var j = 0; j < scanSheets.length; j++) {
      var ws2  = ss.getSheetByName(scanSheets[j]);
      var rows = ws2 ? Math.max(0, ws2.getLastRow() - 1) : 0;
      statusRows.push([scanSheets[j], scanSheets[j],
        ws2 ? (rows > 0 ? "📋 有 " + rows + " 筆記錄" : "空白（尚未掃描）")
            : "尚未建立",
        rows, "-", ws2 ? "" : "執行對應掃描函式後自動建立"]);
    }

    wsDesc.getRange(20, 1, statusRows.length, 6).setValues(statusRows);

    // 格式化標題列
    wsDesc.getRange(22, 1, 1, 6)
      .setBackground("#2C3E50").setFontColor("white").setFontWeight("bold");
    for (var k = 23; k < 20 + statusRows.length; k++) {
      var bg = wsDesc.getRange(k, 3).getValue().indexOf("✅") !== -1 ? "#E8F5E9" :
               wsDesc.getRange(k, 3).getValue().indexOf("❌") !== -1 ? "#FFEBEE" :
               wsDesc.getRange(k, 3).getValue().indexOf("📋") !== -1 ? "#E3F2FD" :
               "#FFFFFF";
      wsDesc.getRange(k, 1, 1, 6).setBackground(bg);
    }
    wsDesc.setColumnWidth(1, 220);
    wsDesc.setColumnWidth(2, 220);
    wsDesc.setColumnWidth(3, 140);
    wsDesc.setColumnWidth(4, 120);
    wsDesc.setColumnWidth(5, 80);
    wsDesc.setColumnWidth(6, 200);
  }

  // ── 2. 更新「📊 進度總覽」分頁 ──────────────────────────────
  var wsProg = ss.getSheetByName("📊 進度總覽");
  if (!wsProg) wsProg = ss.insertSheet("📊 進度總覽");
  else         wsProg.clear();

  wsProg.setColumnWidth(1, 30);
  wsProg.setColumnWidth(2, 200);
  [80,80,80,80,120].forEach(function(w,i){ wsProg.setColumnWidth(i+3,w); });

  // 標題
  wsProg.getRange("B1:G1").merge();
  var titleCell = wsProg.getRange("B1");
  titleCell.setValue("📊 捷徑建立進度總覽  ｜  最後更新：" + now);
  titleCell.setFontSize(13).setFontWeight("bold")
    .setBackground("#1F3864").setFontColor("white");
  wsProg.setRowHeight(1, 36);

  // 欄標題
  var hRow = ["項目","總數","✅ 完成","❌ 失敗","⏭️ 待處理","完成率"];
  wsProg.getRange(2, 2, 1, 6).setValues([hRow]);
  wsProg.getRange(2, 2, 1, 6)
    .setBackground("#2C3E50").setFontColor("white").setFontWeight("bold");
  wsProg.setRowHeight(2, 22);

  // 逐分頁統計
  var summaryData = [];
  for (var si = 0; si < sheetStats.length; si++) {
    var s  = sheetStats[si];
    var ws = ss.getSheetByName(s.name);
    if (!ws) { summaryData.push([s.label, "─","─","─","─","─"]); continue; }
    var last = ws.getLastRow();
    var ok2=0, fail2=0, todo2=0;
    for (var r2 = s.start; r2 <= last; r2++) {
      var v2 = ws.getRange(r2, s.colStatus).getValue();
      if      (v2 === "✅") ok2++;
      else if (v2 === "❌") fail2++;
      else if (ws.getRange(r2, s.colStatus - 3).getValue()) todo2++;
    }
    var total2 = ok2 + fail2 + todo2;
    summaryData.push([
      s.label, total2, ok2, fail2, todo2,
      total2 > 0 ? (ok2 / total2 * 100).toFixed(1) + "%" : "0%"
    ]);
  }
  // 合計列
  var grandOk   = summaryData.reduce(function(a,r){ return a + (r[2]||0); }, 0);
  var grandFail = summaryData.reduce(function(a,r){ return a + (r[3]||0); }, 0);
  var grandTodo = summaryData.reduce(function(a,r){ return a + (r[4]||0); }, 0);
  var grandTot  = grandOk + grandFail + grandTodo;
  summaryData.push(["合計", grandTot, grandOk, grandFail, grandTodo,
    grandTot > 0 ? (grandOk/grandTot*100).toFixed(1)+"%" : "0%"]);

  wsProg.getRange(3, 2, summaryData.length, 6).setValues(summaryData);

  // 上色
  for (var ri = 0; ri < summaryData.length; ri++) {
    var isTotal = ri === summaryData.length - 1;
    var rowBg   = isTotal ? "#D4EDDA" : (ri % 2 === 0 ? "#F8F9FA" : "#FFFFFF");
    wsProg.getRange(ri + 3, 2, 1, 6).setBackground(rowBg);
    var pctStr = String(summaryData[ri][5]);
    var pctNum = parseFloat(pctStr);
    var pctBg  = pctNum >= 100 ? "#27AE60" :
                 pctNum >= 50  ? "#2ECC71" :
                 pctNum > 0    ? "#F39C12" : "#E74C3C";
    wsProg.getRange(ri + 3, 7)
      .setBackground(pctBg).setFontColor("white").setFontWeight("bold");
    wsProg.setRowHeight(ri + 3, 24);
    if (isTotal) {
      wsProg.getRange(ri+3,2,1,7).setFontWeight("bold").setFontSize(11);
    }
  }

  wsProg.setFrozenRows(2);
  SpreadsheetApp.flush();

  Browser.msgBox(
    "儀表板更新完成！\n\n" +
    "✅ 品項捷徑完成：" + grandOk + " / " + grandTot + "\n" +
    "📊 詳見「📊 進度總覽」分頁\n" +
    "📋 說明頁已更新系統狀態（第 20 行以下）"
  );
}


// ══════════════════════════════════════════════════════════════
// ⑮ 母檔同意書 → 同步捷徑到 1.2同意書/Word版本 + 8.品項分類軸
// ══════════════════════════════════════════════════════════════
//
// 【使用情境】
//   當你在 0. 母檔管理區/同意書_Word版 更新（替換同名檔案、新增、刪除）
//   同意書母檔後,執行此函式會:
//
//   ① 清空 1. 文件範本/1.2 同意書/Word版本 的所有內容
//      → 依母檔重新建立「指向 0. 母檔管理區」的捷徑
//
//   ② 清除 8. 品項分類軸/[品項]/同意書 下所有 Word 類型的舊捷徑
//      → 依關鍵字判斷後,重新為每個母檔建立對應品項的捷徑
//
//   ※ 只清 Word 類型(.doc/.docx)捷徑,PDF 捷徑不受影響
//
// 【執行順序】
//   0. 確認母檔已上傳到 0. 母檔管理區/同意書_Word版
//   1. previewSyncConsentFormWord()   → 預覽:看每個母檔會建到哪些品項
//   2. syncConsentFormMaster()        → 正式執行同步
//   3. refreshDashboard()             → 更新儀表板(可選)
//
// 【處理 PDF 版本】
//   把 SYNC_CONSENT_TARGET 改成 "PDF" 後執行 syncConsentFormMaster()
//   (母檔需放在 0. 母檔管理區/同意書_PDF版)
// ══════════════════════════════════════════════════════════════

/**
 * 目標類型:"Word" 或 "PDF"
 *   "Word" → 處理 0. 母檔管理區/同意書_Word版,清 .doc/.docx 類型捷徑
 *   "PDF"  → 處理 0. 母檔管理區/同意書_PDF版,清 .pdf 類型捷徑
 */
var SYNC_CONSENT_TARGET = "Word";

/**
 * 同意書 → 品項 關鍵字對應表
 *   檔名含任一關鍵字 → 在對應品項的 8.品項分類軸/[品項]/同意書 建捷徑
 *   一個檔案可命中多個品項(聯名同意書)
 *   未命中任何關鍵字 → 依 CONSENT_UNKNOWN_AS_GENERIC 決定如何處理
 *
 * 可自行在此新增/修改對應規則
 */
var CONSENT_KEYWORD_MAP = [
  // ⚠️ 把這裡換成你自己的產品與關鍵字（以下皆為佔位示範）
  // ※ 產品47 不放關鍵字：47/49/50 名稱彼此重疊 → 留給編號前綴備援匹配處理
  { keywords: ["產品05", "產品05關鍵字"],
    products: ["05~07_產品05 1.0~3.0"] },

  { keywords: ["產品01", "產品01關鍵字"],
    products: ["01_產品01",
               "22_產品20+產品01"] },

  { keywords: ["產品02", "產品02關鍵字"],
    products: ["02_產品02 方案A（第一階段）",
               "03_產品02 方案B（第一階段）",
               "04_產品02 方案C（第二階段）"] },

  { keywords: ["產品09", "產品09關鍵字"],
    products: ["09_產品09（樣本A）",
               "10_產品09（樣本B）",
               "13_優惠套組_產品09+產品11 雙檢測（樣本A）",
               "15_優惠套組_產品09+產品11+產品14 三檢測（樣本A）"] },

  { keywords: ["產品11", "產品11關鍵字"],
    products: ["11_產品11（樣本A）",
               "12_產品11（樣本B）",
               "13_優惠套組_產品09+產品11 雙檢測（樣本A）",
               "15_優惠套組_產品09+產品11+產品14 三檢測（樣本A）"] },

  { keywords: ["產品14", "產品14關鍵字"],
    products: ["14_產品14",
               "15_優惠套組_產品09+產品11+產品14 三檢測（樣本A）"] },

  { keywords: ["產品16", "產品16關鍵字"],
    products: ["16_產品16"] },

  { keywords: ["產品17", "產品17關鍵字"],
    products: ["17_產品17"] },

  { keywords: ["產品18", "產品18關鍵字"],
    products: ["18_產品18"] },

  { keywords: ["產品19", "產品19關鍵字"],
    products: ["19_產品19"] },

  { keywords: ["產品20", "產品20關鍵字"],
    products: ["20_產品20 方案A",
               "21_產品20 方案B",
               "22_產品20+產品01"] },

  { keywords: ["產品08", "產品08關鍵字"],
    products: ["08_產品08"] },

  { keywords: ["產品36", "產品36關鍵字"],
    products: ["36_產品36 A",
               "37_產品36 B",
               "38_產品36 C"] },

  { keywords: ["產品23", "產品23關鍵字"],
    products: ["23_產品23"] },

  { keywords: ["產品24", "產品24關鍵字"],
    products: ["24_產品24"] },

  // ─── 產品25~29 ───
  { keywords: ["產品25", "產品25關鍵字"],
    products: ["25_產品25"] },

  { keywords: ["產品26", "產品26關鍵字"],
    products: ["26_產品26"] },

  { keywords: ["產品29", "產品29關鍵字"],
    products: ["29_產品29"] },

  { keywords: ["產品28", "產品28關鍵字"],
    products: ["28_產品28"] },

  // ─── 產品30~46 ───
  { keywords: ["產品30", "產品30關鍵字"],
    products: ["30_產品30 A",
               "31_產品30 B"] },

  { keywords: ["產品32", "產品32關鍵字"],
    products: ["32_產品32 A",
               "33_產品32 B"] },

  { keywords: ["產品34", "產品34關鍵字"],
    products: ["34_產品34 A",
               "35_產品34 B"] },

  { keywords: ["產品39", "產品39關鍵字"],
    products: ["39_產品39 A",
               "40_產品39 B"] },

  { keywords: ["產品41", "產品41關鍵字"],
    products: ["41_產品41"] },

  { keywords: ["產品42", "產品42關鍵字"],
    products: ["42_產品42"] },

  { keywords: ["產品43", "產品43關鍵字"],
    products: ["43_產品43"] },

  { keywords: ["產品44", "產品44關鍵字"],
    products: ["44_產品44"] },

  { keywords: ["產品45", "產品45關鍵字"],
    products: ["45_產品45"] },

  { keywords: ["產品46", "產品46關鍵字"],
    products: ["46_產品46"] },

  // ─── 產品47~51 ───
  // ※ 47/49/50 名稱彼此重疊,交給前綴匹配處理
  { keywords: ["產品48", "產品48關鍵字"],
    products: ["48_產品48"] },

  { keywords: ["產品51", "產品51關鍵字"],
    products: ["51_產品51"] },
];

/**
 * 未命中關鍵字時的處理方式
 *   true  → 視為通用同意書,在「所有品項」都建捷徑
 *   false → 僅記錄到試算表、不建 8. 捷徑,供人工檢視後補充關鍵字
 */
var CONSENT_UNKNOWN_AS_GENERIC = false;

// ──────────────────────────────────────────────────────────────
// 對外主函式
// ──────────────────────────────────────────────────────────────

/** 預覽 Word 同意書:列出母檔、識別品項、預計建立的捷徑位置,不實際改動 */
function previewSyncConsentFormWord() {
  SYNC_CONSENT_TARGET = "Word";
  _syncConsentForm(true);
}

/** 預覽 PDF 同意書:同上,不實際改動 */
function previewSyncConsentFormPDF() {
  SYNC_CONSENT_TARGET = "PDF";
  _syncConsentForm(true);
}

/** 正式執行 Word 同意書同步 */
function syncConsentFormWord() {
  SYNC_CONSENT_TARGET = "Word";
  _syncConsentForm(false);
}

/** 正式執行 PDF 同意書同步 */
function syncConsentFormPDF() {
  SYNC_CONSENT_TARGET = "PDF";
  _syncConsentForm(false);
}

/**
 * 保留給進階使用者:依目前 SYNC_CONSENT_TARGET 全域變數執行
 * ※ 一般情況請改用 syncConsentFormWord() 或 syncConsentFormPDF()
 *   這兩個會明確設定 target,避免 Apps Script 重載腳本時全域重置造成誤判
 */
function syncConsentFormMaster() {
  _syncConsentForm(false);
}

// ──────────────────────────────────────────────────────────────
// 核心執行邏輯
// ──────────────────────────────────────────────────────────────

function _syncConsentForm(previewOnly) {
  var target     = SYNC_CONSENT_TARGET;  // "Word" or "PDF"
  var motherPath = "0. 母檔管理區/同意書_" + target + "版";
  var tmplPath   = "1. 文件範本/1.2 同意書/" + target + "版本";
  var base8      = "8. 品項分類軸";
  var ss         = SpreadsheetApp.getActiveSpreadsheet();

  // 重置品項快取(編號前綴匹配用)
  _CONSENT_PRODUCTS_CACHE = null;

  // 建立/清空結果分頁
  var wsName = "📝 同意書同步結果";
  var ws = ss.getSheetByName(wsName);
  if (ws) ws.clear();
  else    ws = ss.insertSheet(wsName);

  ws.getRange("A1").setValue(
    "同步時間:" + new Date().toLocaleString("zh-TW") +
    "  ｜  目標類型:" + target +
    "  ｜  模式:" + (previewOnly ? "預覽" : "正式執行")
  );
  ws.getRange("A1").setFontWeight("bold").setFontSize(11);

  var headers = ["#", "母檔檔名", "識別品項", "1.2/" + target + "版本 捷徑",
                 "8.品項分類軸 捷徑", "狀態"];
  ws.getRange(2, 1, 1, headers.length).setValues([headers]);
  ws.getRange(2, 1, 1, headers.length)
    .setBackground("#7030A0").setFontColor("white").setFontWeight("bold");
  ws.setFrozenRows(2);

  // 取得母檔與目標資料夾
  var motherFolder = _getFolderByPath(motherPath);
  if (!motherFolder) {
    var _msgMother = "找不到母檔資料夾: " + motherPath +
      " (請先確認資料夾已建立,或執行 runDiagnostics() 檢查)";
    if (_isInteractiveContext()) {
      Browser.msgBox(_msgMother);
      return;
    }
    throw new Error(_msgMother);
  }
  var tmplFolder = _getFolderByPath(tmplPath);
  if (!tmplFolder) {
    var _msgTmpl = "找不到範本資料夾: " + tmplPath;
    if (_isInteractiveContext()) {
      Browser.msgBox(_msgTmpl);
      return;
    }
    throw new Error(_msgTmpl);
  }

  // ① 清空 1.2/[Word/PDF]版本(只保留指向母檔的捷徑)
  var clearedTmpl = 0;
  if (!previewOnly) {
    var items = tmplFolder.getFiles();
    while (items.hasNext()) {
      try { items.next().setTrashed(true); clearedTmpl++; }
      catch (e) { Logger.log("清除失敗:" + e); }
    }
    Logger.log("① 已清空 " + tmplPath + " 共 " + clearedTmpl + " 項");
  }

  // ② 清除 8. 品項分類軸 下所有品項/同意書 的同類型舊捷徑
  var clearedAxis8 = 0;
  if (!previewOnly) {
    var axis8Folder = _getFolderByPath(base8);
    if (axis8Folder) {
      var prods = axis8Folder.getFolders();
      while (prods.hasNext()) {
        var prod        = prods.next();
        var consentSubs = prod.getFoldersByName("同意書");
        if (!consentSubs.hasNext()) continue;
        clearedAxis8 += _clearConsentShortcuts(consentSubs.next(), target);
      }
    }
    Logger.log("② 已清除 8. 品項分類軸/*/同意書 " + target + " 類型捷徑共 "
               + clearedAxis8 + " 個");
  }

  // ③ 掃描母檔、建立新捷徑
  var rows = [];
  var rowNum = 0, okTmpl = 0, okAxis = 0, unknown = 0;
  var motherFiles = motherFolder.getFiles();

  while (motherFiles.hasNext()) {
    var file     = motherFiles.next();
    var fileName = file.getName();

    // 過濾:只處理目標類型(Word → .doc/.docx,PDF → .pdf)
    if (!_isTargetType(fileName, target)) continue;
    rowNum++;

    // 依檔名辨識品項
    var detectedProducts = _detectProductsForConsent(fileName);

    // ─ 1.2/[Word/PDF]版本 建捷徑(必建) ─
    var tmplShortcutInfo;
    if (previewOnly) {
      tmplShortcutInfo = "(預覽) " + tmplPath;
    } else {
      _makeShortcut(file.getId(), fileName, tmplFolder.getId());
      okTmpl++;
      tmplShortcutInfo = "✅ " + tmplPath;
    }

    // ─ 8. 品項分類軸/[品項]/同意書 建捷徑 ─
    var realTargets = detectedProducts;
    if (realTargets.length === 0 && CONSENT_UNKNOWN_AS_GENERIC) {
      realTargets = _listAllProducts();
    }

    var built = [];
    for (var t = 0; t < realTargets.length; t++) {
      var destPath   = base8 + "/" + realTargets[t] + "/同意書";
      var destFolder = _getFolderByPath(destPath);
      if (!destFolder) {
        Logger.log("⚠️ 找不到目標:" + destPath);
        continue;
      }
      if (!previewOnly) {
        _makeShortcut(file.getId(), fileName, destFolder.getId());
        okAxis++;
      }
      built.push(realTargets[t]);
    }

    if (detectedProducts.length === 0) unknown++;

    // ─ 記錄 ─
    var status;
    if (detectedProducts.length === 0) {
      status = CONSENT_UNKNOWN_AS_GENERIC
               ? (previewOnly ? "📋 預覽(視為通用)" : "✅ 已建(視為通用)")
               : "⚠️ 無法辨識,未建 8. 捷徑";
    } else {
      status = previewOnly ? "📋 預覽" : "✅ 已建捷徑";
    }

    rows.push([
      rowNum, fileName,
      detectedProducts.length > 0 ? detectedProducts.join("\n") : "(無法辨識)",
      tmplShortcutInfo,
      built.length > 0
        ? built.map(function(x){ return "8.品項/" + x + "/同意書"; }).join("\n")
        : "─",
      status
    ]);
  }

  // ④ 寫入試算表
  if (rows.length > 0) {
    ws.getRange(3, 1, rows.length, headers.length).setValues(rows);
    for (var r = 0; r < rows.length; r++) {
      var st = rows[r][5];
      var bg = st.indexOf("✅") !== -1 ? "#E8F5E9" :
               st.indexOf("⚠️") !== -1 ? "#FFF9C4" :
               st.indexOf("📋") !== -1 ? "#E3F2FD" : "#FFFFFF";
      ws.getRange(r + 3, 6).setBackground(bg);
      ws.setRowHeight(r + 3, 42);
    }
  }
  [40, 280, 240, 260, 340, 200].forEach(function(w, i){
    ws.setColumnWidth(i + 1, w);
  });
  SpreadsheetApp.flush();

  // ⑤ 顯示結果
  var title = previewOnly ? "📋 同意書同步預覽" : "✅ 同意書同步完成";
  var msg = title + "(" + target + "版)\n\n" +
    "📁 母檔數:" + rowNum + "\n";
  if (!previewOnly) {
    msg += "🗑️ 清空 1.2/" + target + "版本 舊內容:" + clearedTmpl + " 個\n" +
           "🗑️ 清除 8. 失效/同類型捷徑:" + clearedAxis8 + " 個\n" +
           "✅ 1.2 範本捷徑:" + okTmpl + " 個\n" +
           "✅ 8. 品項捷徑:" + okAxis + " 個\n";
  }
  msg += "⚠️ 無法辨識品項:" + unknown + " 個\n\n" +
         "詳見「📝 同意書同步結果」分頁";
  if (previewOnly) msg += "\n\n確認無誤 → 執行 syncConsentFormMaster()";
  if (unknown > 0) {
    msg += "\n\n⚠️ 提醒:無法辨識的檔案請檢查檔名" +
           ",或在 CONSENT_KEYWORD_MAP 補充關鍵字";
  }
  Browser.msgBox(msg);
}

// ──────────────────────────────────────────────────────────────
// 輔助函式
// ──────────────────────────────────────────────────────────────

/** 檔名是否屬於目標類型 */
function _isTargetType(fileName, targetType) {
  var low = (fileName || "").toLowerCase();
  if (targetType === "Word") {
    return low.indexOf(".doc") !== -1 || low.indexOf(".docx") !== -1;
  }
  if (targetType === "PDF") {
    return low.indexOf(".pdf") !== -1;
  }
  return false;
}

/**
 * 依檔名判斷同意書對應的品項(多品項去重)
 *   策略 1:關鍵字匹配(單字邊界,避免 "ABC" 誤中 "XABCD")
 *   策略 2:若策略 1 找不到,改用編號前綴匹配
 *          例如 "26_xxx..." → 26 → 26_產品26
 *          "30_31_xxx..." → 30,31 → 30_... + 31_...
 */
function _detectProductsForConsent(fileName) {
  var name    = (fileName || "").toUpperCase();
  var matched = {};

  // ─── 策略 1:關鍵字匹配(加上單字邊界) ───
  for (var i = 0; i < CONSENT_KEYWORD_MAP.length; i++) {
    var entry = CONSENT_KEYWORD_MAP[i];
    for (var k = 0; k < entry.keywords.length; k++) {
      if (_matchKeyword(name, entry.keywords[k].toUpperCase())) {
        for (var p = 0; p < entry.products.length; p++) {
          matched[entry.products[p]] = true;
        }
        break;
      }
    }
  }

  // ─── 策略 2:找不到關鍵字 → 用編號前綴 ───
  if (Object.keys(matched).length === 0) {
    var prefixHits = _matchByNumberPrefix(fileName);
    for (var j = 0; j < prefixHits.length; j++) {
      matched[prefixHits[j]] = true;
    }
  }

  return Object.keys(matched);
}

/**
 * 關鍵字匹配(考慮單字邊界)
 *   - 純 ASCII 關鍵字(英文縮寫):用單字邊界,避免誤擊中
 *       "ABC" 不會誤中 "XABCD"
 *       "AB"  不會誤中 "ABX"
 *   - 含中文或混合的關鍵字:仍用子字串匹配
 *
 * 注意:參數 text 和 keyword 都應已是 uppercase
 */
function _matchKeyword(text, keyword) {
  // 判斷是否為純 ASCII 字母/數字/連字號關鍵字
  if (/^[A-Z0-9\-+]+$/.test(keyword)) {
    var escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      // V8 runtime 支援 lookbehind,搜尋前後都不是字母/數字
      var re = new RegExp('(?<![A-Z0-9])' + escaped + '(?![A-Z0-9])');
      return re.test(text);
    } catch (e) {
      // 不支援 lookbehind 時的備援:手動檢查邊界
      var idx = 0;
      while ((idx = text.indexOf(keyword, idx)) !== -1) {
        var before = idx > 0 ? text.charAt(idx - 1) : '';
        var after  = idx + keyword.length < text.length
                   ? text.charAt(idx + keyword.length) : '';
        if (!/[A-Z0-9]/.test(before) && !/[A-Z0-9]/.test(after)) return true;
        idx += keyword.length;
      }
      return false;
    }
  }
  // 含中文字:直接子字串
  return text.indexOf(keyword) !== -1;
}

/**
 * 編號前綴備援匹配
 *   解析檔名開頭的數字前綴(支援多重數字 + 範圍):
 *     "26_..."        → [26]
 *     "30_31_..."     → [30, 31]
 *     "36_38_..."     → [36, 38]  (注意:37 不會自動納入)
 *     "05~07_..."     → [5, 6, 7] (範圍展開)
 *   然後對應到 8.品項分類軸 下開頭符合的資料夾
 */
function _matchByNumberPrefix(fileName) {
  var m = fileName.match(/^(\d+(?:[_~]\d+)*)_/);
  if (!m) return [];

  var prefix  = m[1];
  var numbers = [];

  if (prefix.indexOf('~') !== -1) {
    // 範圍:05~07 → 5,6,7
    var rm = prefix.match(/^(\d+)~(\d+)$/);
    if (rm) {
      var s = parseInt(rm[1], 10), e = parseInt(rm[2], 10);
      for (var n = s; n <= e; n++) numbers.push(n);
    }
  } else {
    // 列表:30_31 → 30,31
    var parts = prefix.split('_');
    for (var i = 0; i < parts.length; i++) {
      if (/^\d+$/.test(parts[i])) numbers.push(parseInt(parts[i], 10));
    }
  }
  if (numbers.length === 0) return [];

  // 掃 8.品項分類軸 下的所有品項,比對編號
  var allProducts = _getCachedProducts();
  var result = [];
  for (var p = 0; p < allProducts.length; p++) {
    var prod = allProducts[p];
    var prodMatch = prod.match(/^(\d+)(?:~(\d+))?_/);
    if (!prodMatch) continue;

    var prodStart = parseInt(prodMatch[1], 10);
    var prodEnd   = prodMatch[2] ? parseInt(prodMatch[2], 10) : prodStart;

    for (var j = 0; j < numbers.length; j++) {
      if (numbers[j] >= prodStart && numbers[j] <= prodEnd) {
        if (result.indexOf(prod) === -1) result.push(prod);
        break;
      }
    }
  }
  return result;
}

/**
 * 快取 8.品項分類軸 的品項清單(每次 _syncConsentForm 開頭會重置)
 *   避免每檔都重新列 Drive,50 個檔可省 50 次 API call
 */
var _CONSENT_PRODUCTS_CACHE = null;
function _getCachedProducts() {
  if (_CONSENT_PRODUCTS_CACHE === null) {
    _CONSENT_PRODUCTS_CACHE = _listAllProducts();
  }
  return _CONSENT_PRODUCTS_CACHE;
}

/** 列出 8. 品項分類軸 下所有品項資料夾名稱 */
function _listAllProducts() {
  var axisFolder = _getFolderByPath("8. 品項分類軸");
  if (!axisFolder) return [];
  var result = [];
  var it = axisFolder.getFolders();
  while (it.hasNext()) result.push(it.next().getName());
  return result;
}

/**
 * 清除指定資料夾內符合目標類型(Word/PDF)的捷徑
 *   - 只清「捷徑」(mimeType shortcut),不動實體檔案
 *   - 依檔名副檔名判斷類型,避免誤刪其他類型捷徑
 *   - 同時清理指向垃圾桶/已刪除檔案的失效捷徑(不論類型)
 * 回傳:清除數量
 */
function _clearConsentShortcuts(folder, targetType) {
  var n = 0;
  var res = Drive.Files.list({
    q: "mimeType='application/vnd.google-apps.shortcut'" +
       " and trashed=false" +
       " and " + _qId(folder.getId()) + " in parents",
    includeItemsFromAllDrives: true,
    supportsAllDrives: true,
    corpora: "allDrives",
    fields: "files(id,name,shortcutDetails)"
  });
  if (!res.files) return 0;

  for (var i = 0; i < res.files.length; i++) {
    var sc           = res.files[i];
    var shouldRemove = false;

    // 檢查 1:檔名是否為目標類型
    if (_isTargetType(sc.name, targetType)) {
      shouldRemove = true;
    } else {
      // 檢查 2:指向的目標是否已失效
      try {
        var targetId = sc.shortcutDetails && sc.shortcutDetails.targetId;
        if (targetId) {
          var t = Drive.Files.get(targetId,
                   { supportsAllDrives: true, fields: "trashed,id" });
          if (t.trashed) shouldRemove = true;
        } else {
          shouldRemove = true;  // 沒有 targetId 也視為失效
        }
      } catch (e) {
        shouldRemove = true;    // 讀不到 = 原檔已不存在
      }
    }

    if (shouldRemove) {
      try {
        DriveApp.getFileById(sc.id).setTrashed(true);
        n++;
      } catch (e) {
        Logger.log("清除捷徑失敗:" + sc.name + " → " + e);
      }
    }
  }
  return n;
}
// ══════════════════════════════════════════════════════════════
// ⑯ UI：上方選單 + 控制台分頁（可點選按鈕）
// ══════════════════════════════════════════════════════════════
//
// 【安裝步驟】
//   1. 把此區塊貼到 Apps Script 最後面，儲存
//   2. 回到試算表 → F5 重新整理
//   3. 上方會出現「🎛️ 工具選單」選單 → 已可使用
//   4. 想要按鈕式分頁？點「🎛️ 工具選單」→「🛠️ 初始化控制台」
//      (會自動建立分頁並安裝觸發器，需授權一次)
//
// 【兩種使用方式】
//   A. 上方選單：點「🎛️ 工具選單 → [分類] → [功能]」
//   B. 控制台分頁：到「🎛️ 控制台」分頁 → 勾選 A 欄方框 → 自動執行
// ══════════════════════════════════════════════════════════════

/**
 * 所有功能的顯示設定
 * 加新功能? 在下方陣列加一行即可(上方選單和控制台分頁會自動更新)
 */
var CONTROL_PANEL_ITEMS = [
  // ─── 🔧 診斷 / 初始化 ───────────────────────────────────────
  { icon:'🔧', cat:'診斷 / 初始化', name:'系統診斷',           fn:'runDiagnostics',
    desc:'測試所有關鍵路徑是否可找到' },
  { icon:'🔧', cat:'診斷 / 初始化', name:'修正 8.品項分類軸 名稱', fn:'fixFolderName8',
    desc:'去除資料夾名稱的括號備註' },

  // ─── 🔗 試算表捷徑建立 ──────────────────────────────────────
  { icon:'🔗', cat:'試算表捷徑', name:'建立 180 個品項捷徑', fn:'runAll',
    desc:'從 🔗 品項捷徑(180)分頁批次建立' },
  { icon:'📢', cat:'試算表捷徑', name:'建立 58 個文宣捷徑',  fn:'runDM',
    desc:'從 📢 文宣捷徑(58)分頁批次建立' },
  { icon:'🔄', cat:'試算表捷徑', name:'重跑失敗的列',        fn:'retryFailed',
    desc:'只重跑標 ❌ 的列' },
  { icon:'🗑️', cat:'試算表捷徑', name:'清除所有失敗標記',    fn:'clearFailed',
    desc:'清掉 ❌ 標記,準備重跑' },

  // ─── 📢 2.1 產品文宣整理 ────────────────────────────────────
  { icon:'🔍', cat:'2.1 產品文宣整理', name:'預覽 DM 整理計畫', fn:'previewDMReorg',
    desc:'不動任何檔案,只列出計畫' },
  { icon:'✅', cat:'2.1 產品文宣整理', name:'執行 DM 整理',     fn:'runDMReorg',
    desc:'重命名 + 移動 + 建捷徑' },

  // ─── 📂 2.2 客製化文宣 ──────────────────────────────────────
  { icon:'ℹ️', cat:'2.2 客製化文宣', name:'2.2 已封存（說明）', fn:'preview22CustomDM',
    desc:'2026-12-06 已併入 3. 院所分類軸，點此看說明' },
  { icon:'✅', cat:'2.2 客製化文宣', name:'院所客製 DM → 7. 品項軸', fn:'autoScanAndLinkHospitalDM',
    desc:'掃 3. 院所分類軸/各院所/文宣品_DM，建捷徑到 7. 品項分類軸' },

  // ─── 🏥 院所管理 ────────────────────────────────────────────
  { icon:'➕', cat:'院所管理', name:'新增院所',                 fn:'addNewHospital',
    desc:'需先修改 NEW_HOSPITAL_NUMBER/NAME 變數' },
  { icon:'📁', cat:'院所管理', name:'建立所有院所子資料夾',     fn:'buildAllHospitalSubfolders',
    desc:'為每家院所建立 6 個標準子資料夾' },
  { icon:'🎯', cat:'院所管理', name:'建立單一院所標準捷徑',     fn:'buildStandardHospitalShortcuts',
    desc:'需先修改 TARGET_HOSPITAL 變數' },
  { icon:'🏥', cat:'院所管理', name:'批次建立全部院所捷徑',     fn:'buildAllHospitalsShortcuts',
    desc:'為 122 家院所批次建捷徑(10~20 分鐘)' },
  { icon:'🏷️', cat:'院所管理', name:'T3: 改名院所分類軸',      fn:'runT3_renameHospitalAxis',
    desc:'把舊資料夾名改為「3. 院所分類軸」' },
  { icon:'🗑️', cat:'院所管理', name:'T1/T2: 刪除殘留院所',     fn:'runT1T2_deleteResiduals',
    desc:'刪除 3.901 / 3.902 殘留資料夾' },

  // ─── 📦 品項管理 ────────────────────────────────────────────
  { icon:'➕', cat:'品項管理', name:'新增品項', fn:'addNewProduct',
    desc:'需先修改 NEW_PRODUCT_CODE/NAME 變數' },

  // ─── 📋 母檔管理 ────────────────────────────────────────────
  { icon:'📋', cat:'母檔管理', name:'檢查母檔狀態',       fn:'checkMotherFileStatus',
    desc:'看各子資料夾有幾個檔案' },
  { icon:'📦', cat:'母檔管理', name:'移動檔案到母檔管理區', fn:'moveFilesToMotherArea',
    desc:'把 1.文件範本的檔案移到 0.母檔管理區' },

  // ─── 📝 同意書同步(母檔 → 捷徑) ─────────────────────────────
  { icon:'🔍', cat:'同意書同步', name:'預覽 Word 同意書同步', fn:'previewSyncConsentFormWord',
    desc:'只預覽,不實際建捷徑' },
  { icon:'🔍', cat:'同意書同步', name:'預覽 PDF 同意書同步',  fn:'previewSyncConsentFormPDF',
    desc:'只預覽,不實際建捷徑' },
  { icon:'✅', cat:'同意書同步', name:'正式執行 Word 同意書同步', fn:'syncConsentFormWord',
    desc:'同步 0.母檔管理區/同意書_Word版 → 所有捷徑' },
  { icon:'✅', cat:'同意書同步', name:'正式執行 PDF 同意書同步',  fn:'syncConsentFormPDF',
    desc:'同步 0.母檔管理區/同意書_PDF版 → 所有捷徑' },

  // ─── 🔍 掃描工具 ────────────────────────────────────────────
  { icon:'🔍', cat:'掃描工具', name:'掃描未整理檔案',     fn:'scanForNewFiles',
    desc:'找出散落在 2.1 產品文宣 根目錄的檔案' },
  { icon:'🔗', cat:'掃描工具', name:'自動掃描院所 DM',    fn:'autoScanAndLinkHospitalDM',
    desc:'依檔名自動判斷品項並建捷徑' },

  // ─── 🎯 院所客製 DM ─────────────────────────────────────────
  { icon:'📢', cat:'院所客製 DM', name:'批次建立院所 DM 捷徑', fn:'buildHospitalDMtoProductAxis',
    desc:'依 HOSPITAL_PRODUCT_DM_MAP 設定執行' },
  { icon:'🎯', cat:'院所客製 DM', name:'單一院所 DM 捷徑',    fn:'addSingleHospitalDMtoProduct',
    desc:'需先修改 SINGLE_HOSPITAL/PRODUCTS 變數' },

  // ─── 📊 儀表板 ──────────────────────────────────────────────
  { icon:'📊', cat:'儀表板', name:'更新儀表板', fn:'refreshDashboard',
    desc:'更新說明頁 + 📊 進度總覽' },
];

// ──────────────────────────────────────────────────────────────
// 上方選單(開啟試算表時自動建立)
// ──────────────────────────────────────────────────────────────

/**
 * onOpen() - 簡單觸發器
 * 試算表每次開啟時自動執行,建立上方「🎛️ 工具選單」選單
 * ※ 不需要手動執行
 */
function onOpen() {
  var ui   = SpreadsheetApp.getUi();
  var menu = ui.createMenu('🎯 工具');

  // ⭐ 最上層 — 日常 6 顆
  menu.addItem('📥 處理新檔 + 全部同步', 'quickRunAll');
  menu.addItem('📋 看日誌(昨夜結果)',    'quickCheckLogs');
  menu.addItem('🩺 30 秒快速診斷',         'quickDiagnose');
  menu.addSeparator();
  menu.addItem('⏰ 安裝每日自動觸發',      'quickInstallTrigger');
  menu.addItem('👀 收件匣 Preview',        'previewInboxFolder');
  menu.addSeparator();

  // 全部功能(按分類收到子選單)
  var advanced = ui.createMenu('⚙️ 全部功能(進階)');
  var catOrder = [];
  var byCat    = {};
  for (var i = 0; i < CONTROL_PANEL_ITEMS.length; i++) {
    var it = CONTROL_PANEL_ITEMS[i];
    if (!byCat[it.cat]) { byCat[it.cat] = []; catOrder.push(it.cat); }
    byCat[it.cat].push(it);
  }
  for (var c = 0; c < catOrder.length; c++) {
    var cat  = catOrder[c];
    var sub  = ui.createMenu(_catIcon(cat) + ' ' + cat);
    var list = byCat[cat];
    for (var j = 0; j < list.length; j++) {
      sub.addItem(list[j].icon + ' ' + list[j].name, list[j].fn);
    }
    advanced.addSubMenu(sub);
  }
  menu.addSubMenu(advanced);

  menu.addSeparator();
  menu.addItem('🎛️ 重建快速面板',                      'buildQuickPanel');
  menu.addItem('🎛️ 重建詳細控制台',                    'buildControlPanel');
  menu.addItem('🛠️ 初始化控制台(建立分頁+安裝觸發器)', 'setupControlPanel');
  menu.addToUi();
}

function _catIcon(cat) {
  var map = {
    '診斷 / 初始化':'🔧', '試算表捷徑':'🔗',
    '2.1 產品文宣整理':'📢', '2.2 客製化文宣':'📂',
    '院所管理':'🏥', '品項管理':'📦', '母檔管理':'📋',
    '同意書同步':'📝', '掃描工具':'🔍',
    '院所客製 DM':'🎯', '儀表板':'📊'
  };
  return map[cat] || '▶';
}

// ──────────────────────────────────────────────────────────────
// 控制台分頁(可點選 Checkbox 當按鈕)
// ──────────────────────────────────────────────────────────────

/**
 * setupControlPanel()
 * 一鍵初始化:建立控制台分頁 + 安裝觸發器
 * 首次使用請先執行這個(會跳出授權視窗,按同意即可)
 */
function setupControlPanel() {
  buildControlPanel(true);         // 建分頁
  installControlPanelTrigger();    // 裝觸發器
  SpreadsheetApp.getActiveSpreadsheet().setActiveSheet(
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName('🎛️ 控制台')
  );
  Browser.msgBox(
    '✅ 控制台初始化完成!\n\n' +
    '現在到「🎛️ 控制台」分頁\n' +
    '勾選 A 欄任何方框即可執行對應功能\n\n' +
    '(執行後方框會自動取消勾選)'
  );
}

/**
 * buildControlPanel()
 * 建立/重建「🎛️ 控制台」分頁
 * @param {boolean} silent  true 時不彈提示視窗(被 setupControlPanel 呼叫時用)
 */
function buildControlPanel(silent) {
  var ss     = SpreadsheetApp.getActiveSpreadsheet();
  var wsName = '🎛️ 控制台';
  var ws     = ss.getSheetByName(wsName);
  if (ws) ws.clear();
  else    ws = ss.insertSheet(wsName, 0);  // 插到第一個位置

  // ── 主標題 ──
  ws.getRange('A1:E1').merge();
  ws.getRange('A1').setValue('🎛️ 捷徑管理 控制台')
    .setFontSize(18).setFontWeight('bold')
    .setBackground('#1F3864').setFontColor('white')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  ws.setRowHeight(1, 52);

  // ── 說明列 ──
  ws.getRange('A2:E2').merge();
  ws.getRange('A2').setValue(
    '💡 使用方式:勾選 ☐ 方框即執行對應功能(執行完會自動取消勾選)    '
    + '｜ 若勾了沒反應,請先執行「🎛️ 工具選單 → 初始化控制台」')
    .setFontSize(10).setFontStyle('italic').setFontColor('#555555')
    .setBackground('#F4F6F8').setHorizontalAlignment('center');
  ws.setRowHeight(2, 30);

  // ── 欄標題 ──
  var headers = ['執行', '類別', '圖示', '功能名稱', '說明'];
  ws.getRange(3, 1, 1, headers.length).setValues([headers]);
  ws.getRange(3, 1, 1, headers.length)
    .setBackground('#2C3E50').setFontColor('white')
    .setFontWeight('bold').setHorizontalAlignment('center');
  ws.setRowHeight(3, 30);

  // ── 資料列 ──
  var row     = 4;
  var prevCat = '';

  for (var i = 0; i < CONTROL_PANEL_ITEMS.length; i++) {
    var it = CONTROL_PANEL_ITEMS[i];

    // 類別變更 → 插入分類標題列
    if (it.cat !== prevCat) {
      ws.getRange(row, 1, 1, 5).merge()
        .setValue('  ' + _catIcon(it.cat) + '  ' + it.cat)
        .setBackground('#D6EAF8').setFontWeight('bold').setFontSize(12)
        .setFontColor('#1F3864');
      ws.setRowHeight(row, 30);
      row++;
      prevCat = it.cat;
    }

    // 功能列
    ws.getRange(row, 1).insertCheckboxes();
    ws.getRange(row, 2).setValue(it.cat).setFontColor('#888888').setFontSize(9);
    ws.getRange(row, 3).setValue(it.icon).setFontSize(16)
      .setHorizontalAlignment('center');
    ws.getRange(row, 4).setValue(it.name).setFontWeight('bold').setFontSize(11);
    ws.getRange(row, 5).setValue(it.desc).setFontColor('#555555').setFontSize(10)
      .setWrap(true);

    // 隱藏欄:函式名(給 onEdit 使用)
    ws.getRange(row, 6).setValue(it.fn);

    ws.setRowHeight(row, 32);

    // 斑馬紋
    if (i % 2 === 0) {
      ws.getRange(row, 1, 1, 5).setBackground('#FBFCFD');
    }

    // 邊框
    ws.getRange(row, 1, 1, 5)
      .setBorder(null, null, true, null, null, null,
                 '#E5E7EB', SpreadsheetApp.BorderStyle.SOLID);

    row++;
  }

  // ── 欄寬 & 凍結 ──
  ws.setColumnWidth(1, 70);
  ws.setColumnWidth(2, 130);
  ws.setColumnWidth(3, 55);
  ws.setColumnWidth(4, 280);
  ws.setColumnWidth(5, 380);
  ws.hideColumns(6);
  ws.setFrozenRows(3);

  // 底部提示
  ws.getRange(row + 1, 1, 1, 5).merge()
    .setValue('📌 此分頁可隨時透過「🎛️ 工具選單 → 🎛️ 重建控制台分頁」重建')
    .setFontStyle('italic').setFontColor('#999999').setFontSize(9)
    .setHorizontalAlignment('center');

  SpreadsheetApp.flush();

  if (!silent) {
    var triggers   = ScriptApp.getProjectTriggers();
    var hasTrigger = triggers.some(function(t){
      return t.getHandlerFunction() === 'onEditDispatch';
    });
    var msg = '✅ 控制台分頁已建立!\n\n' +
      (hasTrigger
        ? '觸發器已安裝,勾選方框即可執行'
        : '⚠️ 尚未安裝觸發器\n'
        + '請點「🎛️ 工具選單 → 🛠️ 初始化控制台」完成安裝');
    Browser.msgBox(msg);
  }
}

/**
 * installControlPanelTrigger()
 * 安裝 onEditDispatch 為試算表的 onEdit 觸發器
 *   - 必要步驟!不裝觸發器,勾方框不會有反應
 *   - 只需執行一次(會要求授權)
 *   - 已安裝則會先清除舊的再裝新的
 */
function installControlPanelTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'onEditDispatch') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('onEditDispatch')
    .forSpreadsheet(SpreadsheetApp.getActive())
    .onEdit()
    .create();
}

/**
 * onEditDispatch(e)
 * 控制台 Checkbox 分派器(installable onEdit trigger)
 *   勾選 A 欄 → 讀 F 欄的函式名 → 執行對應函式 → 取消勾選
 */
function onEditDispatch(e) {
  try {
    if (!e || !e.range) return;
    var range = e.range;
    var sheet = range.getSheet();
    if (sheet.getName() !== '🎛️ 控制台') return;
    if (range.getColumn() !== 1)           return;   // 只看 A 欄
    if (range.getNumRows() !== 1)          return;
    if (range.getNumColumns() !== 1)       return;
    if (range.getValue() !== true)         return;   // 只在勾選時觸發

    var row    = range.getRow();
    var fnName = String(sheet.getRange(row, 6).getValue() || '').trim();

    // 先取消勾選(即使後面失敗,至少方框恢復未勾)
    range.setValue(false);
    SpreadsheetApp.flush();

    if (!fnName) return;

    // 執行對應函式(用 eval,Apps Script 支援且可動態呼叫)
    try {
      eval(fnName + '()');
    } catch (ex) {
      SpreadsheetApp.getUi().alert(
        '❌ 執行失敗\n\n' +
        '函式:' + fnName + '\n' +
        '錯誤:' + ex.toString()
      );
    }
  } catch (err) {
    Logger.log('onEditDispatch error: ' + err);
  }
}

// ══════════════════════════════════════════════════════════════
// ⑫ 【v5.1 新增】資料夾結構偵測 + 視覺勾選介面
// ══════════════════════════════════════════════════════════════
// 【目的】
//   1. 手動調整 Drive 資料夾結構(改名/移動)後,不必再手動改腳本路徑
//   2. 用「別名」(如 3.1、05~07)穩定追蹤資料夾,ID 不變就認得出
//   3. 提供「📁 資料夾選取」視覺分頁,勾選 checkbox 就能批次建捷徑
//
// 【不影響既有腳本】
//   - 完全新增函式,未修改 _getFolderByPath、_makeShortcut 等既有工具
//   - 既有 runAll / runDM / buildAllHospitalsShortcuts 照舊運作
//   - 選單會自動多出「資料夾結構偵測」分類
//
// 【執行順序建議】
//   1. scanFolderStructure()     → 首次掃描,建立索引分頁
//   2. buildFolderSelectorUI()   → 建立勾選分頁(讀上一步的索引)
//   3. 在「📁 資料夾選取」分頁勾選目標/來源資料夾
//   4. buildShortcutsFromSelection() 或 scanSourceFromSelection()
//   5. 之後只要資料夾有改動 → 重跑 scanFolderStructure() 即可
// ══════════════════════════════════════════════════════════════

// ─── 設定 ──────────────────────────────────────────────────────
var FS_STRUCTURE_SHEET = "📁 資料夾結構";
var FS_SELECTOR_SHEET  = "📁 資料夾選取";
var FS_MAX_DEPTH       = 6;          // 最大掃描深度(防無窮)
var FS_CACHE_KEY_PFX   = "APP_FS_"; // CacheService 鍵前綴
var FS_CACHE_TTL       = 3600;        // 快取 1 小時

// 類別判斷規則:路徑前綴 → 類別顯示名稱
var FS_CATEGORY_MAP = [
  { prefix: "0. 母檔管理區",             cat: "📦 母檔管理區"    },
  { prefix: "1. 文件範本",               cat: "📄 文件範本"      },
  { prefix: "2. 行銷文宣/2.1 產品文宣",  cat: "📢 2.1 產品文宣"  },
  { prefix: "2. 行銷文宣/2.2",           cat: "📢 2.2 客製化文宣"},
  { prefix: "2. 行銷文宣",               cat: "📢 行銷文宣"      },
  { prefix: "3. 院所分類軸",             cat: "🏥 院所分類軸"    },
  { prefix: "8. 品項分類軸",             cat: "📦 品項分類軸"    },
  { prefix: "",                          cat: "📁 其他"          }
];

// ─── 別名自動偵測 ───────────────────────────────────────────────

/**
 * _fsDetectAlias(folderName)
 * 從資料夾名稱擷取穩定代號。範例:
 *   "3.1 範例醫院A"           → "3.1"
 *   "3.127 新院所"               → "3.127"
 *   "05~07_產品05 1.0~3.0" → "05~07"
 *   "01_產品01"     → "01"
 *   "8. 品項分類軸"              → "8"
 *   "0. 母檔管理區"              → "0"
 *   無數字前綴                    → 回傳資料夾名本身
 */
function _fsDetectAlias(folderName) {
  if (!folderName) return "";
  var s = String(folderName).trim();
  // 規則 1:前綴為「數字(~數字)?(.數字)*」後接 空白/_/./-
  var m = s.match(/^(\d+(?:~\d+)?(?:\.\d+)*)(?=[\s\._\-])/);
  if (m) return m[1];
  // 規則 2:整個就是數字
  m = s.match(/^(\d+(?:~\d+)?(?:\.\d+)*)$/);
  if (m) return m[1];
  // 都不符合 → 用資料夾名本身作別名
  return s;
}

/**
 * _fsCategoryOf(path)
 * 依完整路徑前綴判斷類別
 */
function _fsCategoryOf(path) {
  var p = String(path || "");
  for (var i = 0; i < FS_CATEGORY_MAP.length; i++) {
    var rule = FS_CATEGORY_MAP[i];
    if (rule.prefix === "" || p.indexOf(rule.prefix) === 0) return rule.cat;
  }
  return "📁 其他";
}

// ─── 遞迴掃描 ──────────────────────────────────────────────────

/**
 * scanFolderStructure()
 * 從 ROOT_FOLDER_ID 遞迴掃描所有子資料夾
 * 寫入「📁 資料夾結構」分頁:
 *   # 類別 別名 名稱 完整路徑 ID 父資料夾ID 深度 檔案數 子資料夾數 最後更新
 * 並把「別名 → ID」對應寫入 CacheService/ScriptProperties,
 * 供 _fsGetFolderByAlias 快速查找
 */
function scanFolderStructure() {
  var root;
  try {
    root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  } catch (e) {
    Browser.msgBox("❌ ROOT_FOLDER_ID 錯誤,無法掃描:" + e);
    return;
  }

  var rows  = [];
  var cache = CacheService.getScriptCache();
  var cacheMap = {};   // alias → { id, depth, path }
  var t0 = Date.now();

  // BFS 用 queue,避免遞迴爆 stack
  var queue = [{ folder: root, path: root.getName(), parentId: "", depth: 0 }];
  var idx = 0;

  while (queue.length > 0) {
    var node = queue.shift();
    var f    = node.folder;
    var fid  = f.getId();
    var name = f.getName();

    // 計算檔案數 & 子資料夾數
    var fileCount = 0, subCount = 0;
    try {
      var it = f.getFiles();
      while (it.hasNext()) { it.next(); fileCount++; }
      var sub = f.getFolders();
      var subFolders = [];
      while (sub.hasNext()) { subFolders.push(sub.next()); subCount++; }

      // 入隊(若未超深度)
      if (node.depth < FS_MAX_DEPTH) {
        for (var i = 0; i < subFolders.length; i++) {
          queue.push({
            folder:   subFolders[i],
            path:     node.path + "/" + subFolders[i].getName(),
            parentId: fid,
            depth:    node.depth + 1
          });
        }
      }
    } catch (e) {
      Logger.log("掃描 " + node.path + " 失敗:" + e);
    }

    idx++;
    var alias = _fsDetectAlias(name);
    var cat   = _fsCategoryOf(node.path);
    var modAt = "";
    try { modAt = Utilities.formatDate(f.getLastUpdated(), "Asia/Taipei", "yyyy-MM-dd HH:mm"); }
    catch (e) {}

    rows.push([idx, cat, alias, name, node.path, fid,
               node.parentId, node.depth, fileCount, subCount, modAt]);

    // 同別名若重複:路徑短者優先(頂層分類軸/院所軸)
    if (alias) {
      if (!cacheMap[alias] || node.depth < cacheMap[alias].depth) {
        cacheMap[alias] = { id: fid, depth: node.depth, path: node.path };
      }
    }

    if (idx % 50 === 0) SpreadsheetApp.flush();
  }

  // ─── 寫入分頁 ──
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(FS_STRUCTURE_SHEET);
  if (ws) ws.clear(); else ws = ss.insertSheet(FS_STRUCTURE_SHEET);

  ws.getRange("A1:K1").merge();
  ws.getRange("A1").setValue("📁 資料夾結構快照  ─  " +
    Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd HH:mm:ss") +
    "  |  共 " + rows.length + " 個資料夾  |  耗時 " +
    ((Date.now() - t0) / 1000).toFixed(1) + "s")
    .setFontWeight("bold").setFontSize(12)
    .setBackground("#1F3864").setFontColor("white");
  ws.setRowHeight(1, 32);

  var headers = ["#","類別","別名","資料夾名稱","完整路徑","ID",
                 "父資料夾ID","深度","檔案數","子資料夾數","最後更新"];
  ws.getRange(2, 1, 1, headers.length).setValues([headers]);
  ws.getRange(2, 1, 1, headers.length)
    .setBackground("#2C3E50").setFontColor("white").setFontWeight("bold");
  ws.setFrozenRows(2);

  if (rows.length > 0) {
    ws.getRange(3, 1, rows.length, headers.length).setValues(rows);
  }

  ws.setColumnWidth(1,  45);
  ws.setColumnWidth(2, 150);
  ws.setColumnWidth(3,  80);
  ws.setColumnWidth(4, 260);
  ws.setColumnWidth(5, 360);
  ws.setColumnWidth(6, 240);
  ws.setColumnWidth(7, 240);
  ws.setColumnWidth(8,  55);
  ws.setColumnWidth(9,  70);
  ws.setColumnWidth(10, 85);
  ws.setColumnWidth(11,140);
  ws.hideColumns(7); // 隱藏父ID欄(內部用)

  // ─── 寫入快取(別名 → ID) ──
  try {
    var toCache = {};
    for (var k in cacheMap) {
      toCache[FS_CACHE_KEY_PFX + k] = cacheMap[k].id;
    }
    cache.putAll(toCache, FS_CACHE_TTL);
  } catch (e) { Logger.log("寫入快取失敗:" + e); }

  // ─── 同步到 PropertiesService(長期備份) ──
  try {
    PropertiesService.getScriptProperties().setProperty(
      "APP_FS_ALIAS_MAP",
      JSON.stringify(cacheMap)
    );
  } catch (e) {}

  SpreadsheetApp.flush();
  Browser.msgBox(
    "✅ 資料夾結構掃描完成!\n\n" +
    "• 掃描資料夾:" + rows.length + " 個\n" +
    "• 建立別名索引:" + Object.keys(cacheMap).length + " 個\n" +
    "• 耗時:" + ((Date.now() - t0) / 1000).toFixed(1) + " 秒\n\n" +
    "已寫入「" + FS_STRUCTURE_SHEET + "」分頁\n" +
    "建議接著執行「建立資料夾選取介面」"
  );
}

/**
 * scanFolderStructureLite()
 * 輕量版 — 只掃資料夾樹,不列舉每個資料夾內的檔案(速度快 5~20 倍)
 * 寫入同一張「📁 資料夾結構」分頁,「檔案數」欄位固定為「-」
 * 適用:重編前想快速備份結構 / 只關心資料夾層級 / 檔案很多跑太慢時
 */
function scanFolderStructureLite() {
  var root;
  try {
    root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  } catch (e) {
    Browser.msgBox("❌ ROOT_FOLDER_ID 錯誤,無法掃描:" + e);
    return;
  }

  var rows  = [];
  var cache = CacheService.getScriptCache();
  var cacheMap = {};
  var t0 = Date.now();

  var queue = [{ folder: root, path: root.getName(), parentId: "", depth: 0 }];
  var idx = 0;

  while (queue.length > 0) {
    var node = queue.shift();
    var f    = node.folder;
    var fid  = f.getId();
    var name = f.getName();

    // Lite:不數檔案,只列舉子資料夾
    var subCount = 0;
    try {
      var sub = f.getFolders();
      var subFolders = [];
      while (sub.hasNext()) { subFolders.push(sub.next()); subCount++; }

      if (node.depth < FS_MAX_DEPTH) {
        for (var i = 0; i < subFolders.length; i++) {
          queue.push({
            folder:   subFolders[i],
            path:     node.path + "/" + subFolders[i].getName(),
            parentId: fid,
            depth:    node.depth + 1
          });
        }
      }
    } catch (e) {
      Logger.log("掃描 " + node.path + " 失敗:" + e);
    }

    idx++;
    var alias = _fsDetectAlias(name);
    var cat   = _fsCategoryOf(node.path);
    var modAt = "";
    try { modAt = Utilities.formatDate(f.getLastUpdated(), "Asia/Taipei", "yyyy-MM-dd HH:mm"); }
    catch (e) {}

    // 檔案數欄位填 "-" 表示未計算
    rows.push([idx, cat, alias, name, node.path, fid,
               node.parentId, node.depth, "-", subCount, modAt]);

    if (alias) {
      if (!cacheMap[alias] || node.depth < cacheMap[alias].depth) {
        cacheMap[alias] = { id: fid, depth: node.depth, path: node.path };
      }
    }

    if (idx % 100 === 0) SpreadsheetApp.flush();
  }

  // 寫入分頁(與 scanFolderStructure 共用 FS_STRUCTURE_SHEET)
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(FS_STRUCTURE_SHEET);
  if (ws) ws.clear(); else ws = ss.insertSheet(FS_STRUCTURE_SHEET);

  ws.getRange("A1:K1").merge();
  ws.getRange("A1").setValue("📁 資料夾結構快照 [Lite 模式・未計算檔案數]  ─  " +
    Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd HH:mm:ss") +
    "  |  共 " + rows.length + " 個資料夾  |  耗時 " +
    ((Date.now() - t0) / 1000).toFixed(1) + "s")
    .setFontWeight("bold").setFontSize(12)
    .setBackground("#1F3864").setFontColor("white");
  ws.setRowHeight(1, 32);

  var headers = ["#","類別","別名","資料夾名稱","完整路徑","ID",
                 "父資料夾ID","深度","檔案數","子資料夾數","最後更新"];
  ws.getRange(2, 1, 1, headers.length).setValues([headers]);
  ws.getRange(2, 1, 1, headers.length)
    .setBackground("#2C3E50").setFontColor("white").setFontWeight("bold");
  ws.setFrozenRows(2);

  if (rows.length > 0) {
    ws.getRange(3, 1, rows.length, headers.length).setValues(rows);
  }

  ws.setColumnWidth(1,  45);
  ws.setColumnWidth(2, 150);
  ws.setColumnWidth(3,  80);
  ws.setColumnWidth(4, 260);
  ws.setColumnWidth(5, 360);
  ws.setColumnWidth(6, 240);
  ws.setColumnWidth(7, 240);
  ws.setColumnWidth(8,  55);
  ws.setColumnWidth(9,  70);
  ws.setColumnWidth(10, 85);
  ws.setColumnWidth(11,140);
  ws.hideColumns(7);

  // 寫入快取(別名 → ID)
  try {
    var toCache = {};
    for (var k in cacheMap) {
      toCache[FS_CACHE_KEY_PFX + k] = cacheMap[k].id;
    }
    cache.putAll(toCache, FS_CACHE_TTL);
  } catch (e) { Logger.log("寫入快取失敗:" + e); }

  try {
    PropertiesService.getScriptProperties().setProperty(
      "APP_FS_ALIAS_MAP",
      JSON.stringify(cacheMap)
    );
  } catch (e) {}

  SpreadsheetApp.flush();
  Browser.msgBox(
    "✅ 資料夾結構掃描完成!(Lite 模式)\n\n" +
    "• 掃描資料夾:" + rows.length + " 個\n" +
    "• 建立別名索引:" + Object.keys(cacheMap).length + " 個\n" +
    "• 耗時:" + ((Date.now() - t0) / 1000).toFixed(1) + " 秒\n\n" +
    "注意:「檔案數」欄位為「-」(未計算,以節省時間)\n" +
    "若需檔案數,請改執行「重掃資料夾結構(完整)」"
  );
}

// ─── 依別名/ID 取得資料夾(新腳本用) ────────────────────────────

/**
 * _fsGetFolderByAlias(alias)
 * 依別名(如 "3.1")取得當前 Drive 上的資料夾物件
 * 查找順序:CacheService → ScriptProperties → 重掃索引分頁
 * 回傳 Folder 物件;找不到 → null
 *
 * 提供給「新寫的」腳本使用(既有腳本不動)
 */
function _fsGetFolderByAlias(alias) {
  if (!alias) return null;
  var key   = FS_CACHE_KEY_PFX + alias;
  var cache = CacheService.getScriptCache();

  // 1. CacheService
  var id = cache.get(key);

  // 2. ScriptProperties
  if (!id) {
    try {
      var raw = PropertiesService.getScriptProperties().getProperty("APP_FS_ALIAS_MAP");
      if (raw) {
        var map = JSON.parse(raw);
        if (map[alias]) {
          id = map[alias].id;
          cache.put(key, id, FS_CACHE_TTL);
        }
      }
    } catch (e) {}
  }

  // 3. 直接查「📁 資料夾結構」分頁
  if (!id) {
    var ws = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FS_STRUCTURE_SHEET);
    if (ws) {
      var last = ws.getLastRow();
      if (last > 2) {
        // C=別名(欄3), F=ID(欄6):一次抓 C~F 4 欄
        var data = ws.getRange(3, 3, last - 2, 4).getValues();
        for (var i = 0; i < data.length; i++) {
          if (String(data[i][0]).trim() === String(alias).trim()) {
            id = data[i][3];  // C→idx0, D→1, E→2, F→3(即 ID)
            if (id) cache.put(key, id, FS_CACHE_TTL);
            break;
          }
        }
      }
    }
  }

  if (!id) return null;
  try {
    return DriveApp.getFolderById(id);
  } catch (e) {
    Logger.log("_fsGetFolderByAlias:ID 已失效 " + id + " (alias=" + alias + ")");
    return null;
  }
}

/**
 * _fsGetFolderByIdSafe(id)
 * 用 ID 取資料夾,失效時不丟例外
 */
function _fsGetFolderByIdSafe(id) {
  if (!id) return null;
  try { return DriveApp.getFolderById(id); }
  catch (e) { return null; }
}

// ─── 視覺勾選介面 ──────────────────────────────────────────────

/**
 * buildFolderSelectorUI()
 * 讀「📁 資料夾結構」→ 建立「📁 資料夾選取」分頁
 *   A:☐ 目標    B:☐ 來源    C:類別    D:別名
 *   E:資料夾名稱    F:完整路徑    G:ID(隱藏)
 * 依類別分群,便於找院所/品項資料夾
 */
function buildFolderSelectorUI() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var src = ss.getSheetByName(FS_STRUCTURE_SHEET);
  if (!src || src.getLastRow() < 3) {
    Browser.msgBox("請先執行「重掃資料夾結構」產生索引分頁");
    return;
  }

  var data = src.getRange(3, 1, src.getLastRow() - 2, 11).getValues();

  // 依類別分組,類別內按路徑排序
  var groups = {};
  var catOrder = [];
  for (var i = 0; i < data.length; i++) {
    var r = data[i];
    if (!r[5]) continue;           // 略過無 ID
    var cat = r[1];
    if (!groups[cat]) { groups[cat] = []; catOrder.push(cat); }
    groups[cat].push({
      cat:   r[1], alias: r[2], name: r[3],
      path:  r[4], id:    r[5], depth: r[7]
    });
  }
  catOrder.forEach(function(c) {
    groups[c].sort(function(a, b) { return a.path < b.path ? -1 : 1; });
  });

  var ws = ss.getSheetByName(FS_SELECTOR_SHEET);
  if (ws) ws.clear(); else ws = ss.insertSheet(FS_SELECTOR_SHEET);

  // ── 標題 ──
  ws.getRange("A1:G1").merge();
  ws.getRange("A1").setValue("📁 資料夾選取  ─  勾選「目標」批次建捷徑,勾選「來源」掃描裡面檔案")
    .setFontSize(14).setFontWeight("bold")
    .setBackground("#1F3864").setFontColor("white")
    .setHorizontalAlignment("center");
  ws.setRowHeight(1, 38);

  ws.getRange("A2:G2").merge();
  ws.getRange("A2").setValue(
    "💡 用法:勾完 → 執行「依勾選建立捷徑」或「掃描勾選資料夾檔案」  "
    + "｜ 資料夾有變動時,請先跑「重掃資料夾結構」再重建本分頁"
  ).setFontSize(10).setFontStyle("italic").setFontColor("#555555")
    .setBackground("#F4F6F8").setHorizontalAlignment("center");
  ws.setRowHeight(2, 28);

  // ── 欄標題 ──
  var headers = ["🎯 目標","📥 來源","類別","別名","資料夾名稱","完整路徑","ID"];
  ws.getRange(3, 1, 1, headers.length).setValues([headers]);
  ws.getRange(3, 1, 1, headers.length)
    .setBackground("#2C3E50").setFontColor("white").setFontWeight("bold")
    .setHorizontalAlignment("center");
  ws.setRowHeight(3, 30);

  var row = 4;
  for (var c = 0; c < catOrder.length; c++) {
    var cat = catOrder[c];
    // 類別分隔列
    ws.getRange(row, 1, 1, 7).merge()
      .setValue("  " + cat + "  (" + groups[cat].length + " 個)")
      .setBackground("#D6EAF8").setFontWeight("bold").setFontSize(11)
      .setFontColor("#1F3864");
    ws.setRowHeight(row, 28);
    row++;

    var list = groups[cat];
    for (var j = 0; j < list.length; j++) {
      var it = list[j];
      ws.getRange(row, 1).insertCheckboxes();
      ws.getRange(row, 2).insertCheckboxes();
      ws.getRange(row, 3).setValue(it.cat).setFontColor("#888").setFontSize(9);
      ws.getRange(row, 4).setValue(it.alias).setFontWeight("bold").setFontSize(10);
      // 以縮排表示深度
      var indent = "";
      for (var d = 0; d < it.depth; d++) indent += "   ";
      ws.getRange(row, 5).setValue(indent + it.name).setFontSize(10);
      ws.getRange(row, 6).setValue(it.path).setFontColor("#666666").setFontSize(9);
      ws.getRange(row, 7).setValue(it.id);
      if (j % 2 === 0) ws.getRange(row, 1, 1, 7).setBackground("#FBFCFD");
      ws.setRowHeight(row, 26);
      row++;
    }
  }

  ws.setColumnWidth(1, 70);
  ws.setColumnWidth(2, 70);
  ws.setColumnWidth(3, 160);
  ws.setColumnWidth(4, 85);
  ws.setColumnWidth(5, 320);
  ws.setColumnWidth(6, 420);
  ws.setColumnWidth(7, 240);
  ws.hideColumns(7);
  ws.setFrozenRows(3);

  SpreadsheetApp.flush();
  Browser.msgBox(
    "✅ 已建立「" + FS_SELECTOR_SHEET + "」分頁\n\n" +
    "請到該分頁勾選後,回控制台執行「依勾選建立捷徑」或「掃描勾選資料夾檔案」"
  );
}

// ─── 勾選後:批次建捷徑 ────────────────────────────────────────

/**
 * buildShortcutsFromSelection()
 * 讀「📁 資料夾選取」勾選的目標 + 來源
 *   • 把每個「來源」資料夾裡的所有檔案,以捷徑形式放進每個「目標」資料夾
 *   • 使用 ID 取資料夾(故不受路徑改動影響)
 *   • 重複的捷徑會自動跳過
 */
function buildShortcutsFromSelection() {
  var ws = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FS_SELECTOR_SHEET);
  if (!ws || ws.getLastRow() < 4) {
    Browser.msgBox("請先執行「建立資料夾選取介面」");
    return;
  }

  var data = ws.getRange(4, 1, ws.getLastRow() - 3, 7).getValues();
  var targets = [], sources = [];
  for (var i = 0; i < data.length; i++) {
    var r = data[i];
    if (!r[6]) continue;  // 無 ID(分類標題列)
    if (r[0] === true) targets.push({ id: r[6], name: r[4], path: r[5] });
    if (r[1] === true) sources.push({ id: r[6], name: r[4], path: r[5] });
  }

  if (targets.length === 0 || sources.length === 0) {
    Browser.msgBox(
      "請先勾選:\n" +
      "• A 欄「🎯 目標」:至少 1 個(要放捷徑的資料夾)\n" +
      "• B 欄「📥 來源」:至少 1 個(要建成捷徑的檔案所在資料夾)\n\n" +
      "目前 目標=" + targets.length + " 個, 來源=" + sources.length + " 個"
    );
    return;
  }

  var ui = SpreadsheetApp.getUi();
  var resp = ui.alert(
    "即將批次建立捷徑",
    "來源資料夾 " + sources.length + " 個 × 目標資料夾 " + targets.length + " 個\n" +
    "(每個來源內的所有檔案 → 複製成捷徑 → 放進每個目標)\n\n" +
    "• 已存在的捷徑會自動跳過\n" +
    "• 原始檔案不會被移動/修改\n\n" +
    "確定執行?",
    ui.ButtonSet.OK_CANCEL
  );
  if (resp !== ui.Button.OK) return;

  var t0 = Date.now();
  var totalShort = 0, totalSkip = 0, totalErr = 0;
  var logRows = [];

  for (var s = 0; s < sources.length; s++) {
    var srcF = _fsGetFolderByIdSafe(sources[s].id);
    if (!srcF) {
      logRows.push([sources[s].path, "(來源 ID 失效)", "", "❌ 找不到來源"]);
      totalErr++;
      continue;
    }
    var files = srcF.getFiles();
    var filesList = [];
    while (files.hasNext()) filesList.push(files.next());

    for (var t = 0; t < targets.length; t++) {
      var dstF = _fsGetFolderByIdSafe(targets[t].id);
      if (!dstF) {
        logRows.push([sources[s].path, "→", targets[t].path, "❌ 目標 ID 失效"]);
        totalErr++;
        continue;
      }
      for (var k = 0; k < filesList.length; k++) {
        var f = filesList[k];
        try {
          // 檢查是否已存在同名捷徑
          var existing = dstF.getFilesByName(f.getName());
          var alreadyHas = false;
          while (existing.hasNext()) {
            var e = existing.next();
            if (e.getMimeType() === "application/vnd.google-apps.shortcut") {
              alreadyHas = true; break;
            }
          }
          if (alreadyHas) { totalSkip++; continue; }

          _makeShortcut(f.getId(), f.getName(), dstF.getId());
          totalShort++;
        } catch (ex) {
          logRows.push([sources[s].path, f.getName(), targets[t].path,
                        "❌ " + ex.toString()]);
          totalErr++;
        }
      }
      logRows.push([sources[s].path, "(" + filesList.length + "個檔案)",
                    targets[t].path, "✅ 完成"]);
    }
  }

  _fsWriteRunLog("🔗 建捷徑紀錄", ["來源","檔案","目標","狀態"], logRows);

  // 執行後自動取消勾選(避免誤重跑)
  _fsClearSelectorCheckboxes(ws);

  Browser.msgBox(
    "✅ 批次建立捷徑完成!\n\n" +
    "• 新建捷徑:" + totalShort + " 個\n" +
    "• 已存在跳過:" + totalSkip + " 個\n" +
    "• 錯誤:" + totalErr + " 個\n" +
    "• 耗時:" + ((Date.now() - t0) / 1000).toFixed(1) + " 秒\n\n" +
    "詳細紀錄寫入「🔗 建捷徑紀錄」分頁"
  );
}

// ─── 勾選後:只掃描不建捷徑 ────────────────────────────────────

/**
 * scanSourceFromSelection()
 * 讀「📁 資料夾選取」中勾選的「📥 來源」資料夾
 * 列出裡面所有檔案(名稱/類型/大小/更新日)
 * 不建捷徑,只給使用者預覽決定要不要建
 */
function scanSourceFromSelection() {
  var ws = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FS_SELECTOR_SHEET);
  if (!ws || ws.getLastRow() < 4) {
    Browser.msgBox("請先執行「建立資料夾選取介面」");
    return;
  }

  var data = ws.getRange(4, 1, ws.getLastRow() - 3, 7).getValues();
  var sources = [];
  for (var i = 0; i < data.length; i++) {
    if (data[i][1] === true && data[i][6]) {
      sources.push({ id: data[i][6], name: data[i][4], path: data[i][5] });
    }
  }
  if (sources.length === 0) {
    Browser.msgBox("請在 B 欄「📥 來源」勾選至少 1 個資料夾");
    return;
  }

  var rows = [];
  for (var s = 0; s < sources.length; s++) {
    var f = _fsGetFolderByIdSafe(sources[s].id);
    if (!f) {
      rows.push([sources[s].path, "(資料夾失效)", "", "", ""]);
      continue;
    }
    var it = f.getFiles();
    var cnt = 0;
    while (it.hasNext()) {
      var file = it.next();
      cnt++;
      rows.push([
        sources[s].path,
        file.getName(),
        file.getMimeType().replace("application/vnd.google-apps.", ""),
        (file.getSize() / 1024).toFixed(1) + " KB",
        Utilities.formatDate(file.getLastUpdated(), "Asia/Taipei", "yyyy-MM-dd")
      ]);
    }
    if (cnt === 0) {
      rows.push([sources[s].path, "(空資料夾)", "", "", ""]);
    }
  }

  _fsWriteRunLog("🔍 來源掃描結果",
    ["來源資料夾","檔案名稱","類型","大小","最後更新"], rows);

  Browser.msgBox(
    "✅ 掃描完成!\n\n" +
    "來源資料夾:" + sources.length + " 個\n" +
    "總檔案數:" + rows.length + " 筆\n\n" +
    "結果寫入「🔍 來源掃描結果」分頁"
  );
}

// ─── 內部工具 ──────────────────────────────────────────────────

function _fsWriteRunLog(sheetName, headers, rows) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(sheetName);
  if (ws) ws.clear(); else ws = ss.insertSheet(sheetName);

  ws.getRange(1, 1).setValue("執行時間:" +
    Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd HH:mm:ss"))
    .setFontWeight("bold");
  ws.getRange(2, 1, 1, headers.length).setValues([headers]);
  ws.getRange(2, 1, 1, headers.length)
    .setBackground("#2C3E50").setFontColor("white").setFontWeight("bold");
  if (rows.length > 0) {
    ws.getRange(3, 1, rows.length, headers.length).setValues(rows);
  }
  for (var c = 1; c <= headers.length; c++) ws.autoResizeColumn(c);
  ws.setFrozenRows(2);
}

function _fsClearSelectorCheckboxes(ws) {
  try {
    var last = ws.getLastRow();
    if (last < 4) return;
    var rng = ws.getRange(4, 1, last - 3, 2);
    var vals = rng.getValues();
    for (var i = 0; i < vals.length; i++) {
      if (vals[i][0] === true) vals[i][0] = false;
      if (vals[i][1] === true) vals[i][1] = false;
    }
    rng.setValues(vals);
  } catch (e) { Logger.log("清除勾選失敗:" + e); }
}

// ─── 把新功能註冊到既有控制台 ────────────────────────────────
// 不需要改 CONTROL_PANEL_ITEMS 原始宣告,直接 push 補上即可
// onOpen() 每次開啟試算表時讀 CONTROL_PANEL_ITEMS,故新項目會自動出現

CONTROL_PANEL_ITEMS.push(
  { icon:'📁', cat:'資料夾結構偵測', name:'重掃資料夾結構(完整)', fn:'scanFolderStructure',
    desc:'遞迴掃描 Drive 並計算每夾檔案數(慢);寫入「📁 資料夾結構」+ 更新別名索引' },
  { icon:'⚡', cat:'資料夾結構偵測', name:'重掃資料夾結構(Lite)', fn:'scanFolderStructureLite',
    desc:'只掃資料夾樹,不算檔案數(快 5~20 倍);適合重編前快速備份' },
  { icon:'☑️', cat:'資料夾結構偵測', name:'建立資料夾選取介面', fn:'buildFolderSelectorUI',
    desc:'依最新結構建立「📁 資料夾選取」勾選分頁' },
  { icon:'🔗', cat:'資料夾結構偵測', name:'依勾選建立捷徑',     fn:'buildShortcutsFromSelection',
    desc:'讀選取分頁:來源檔案 → 目標資料夾,批次建捷徑' },
  { icon:'🔍', cat:'資料夾結構偵測', name:'掃描勾選資料夾檔案', fn:'scanSourceFromSelection',
    desc:'只掃描勾選的來源資料夾內檔案,不動任何東西' }
);

// 讓既有 _catIcon 也認得新類別(wrap 原函式)
(function _fsPatchCatIcon() {
  var _origCatIcon = _catIcon;
  _catIcon = function(cat) {
    if (cat === '資料夾結構偵測') return '📁';
    return _origCatIcon(cat);
  };
})();


// ═══════════════════════════════════════════════════════════════════
// 模組 ⑬：全站資料夾重編（v5.2）
// 依據：資料夾命名規則.md
// 設計：
//   - REORG_PLAN 純資料，描述所有 rename/move/create 動作
//   - preview 會先寫入「__預覽_重編操作__」分頁，不動 Drive
//   - 分 4 個 step 執行，每一 step 可獨立 run
//   - 每次執行前自動備份到「📸 Snapshot_YYYYMMDD_HHMM」
//   - 所有動作都寫入「🗂️ 重編日誌」供 undo
// ═══════════════════════════════════════════════════════════════════

var REORG_PREVIEW_SHEET   = '__預覽_重編操作__';
var REORG_LOG_SHEET       = '🗂️ 重編日誌';
var REORG_SNAPSHOT_PREFIX = '📸 Snapshot_';
var REORG_THROTTLE_MS     = 200;   // 防 API 額度過載
var REORG_MAX_PER_RUN     = 150;   // 單次最多改幾個(保險)

// ─── 13.1 計畫資料（所有重編規則都集中在這裡） ──────────────────
//
// 每筆結構：
//   { action: 'RENAME'|'MOVE'|'CREATE'|'MERGE'|'DELETE',
//     kind:   'folder',
//     step:   1|2|3|4,
//     oldPath:'8.品項分類軸/02~04 產品02',
//     oldAlias:'8.2~4'              (可選,用 alias 優先)
//     newName:'02_產品02',
//     newParentAlias:'7',           (MOVE 才需要)
//     note: '合併 02~04 三項',
//   }
//
function _reorgPlan() {
  var P = [];

  // ─── Step 1: 建 00_產品簡報_母檔 + 搬 2.4 產品簡報 ────────────
  P.push({ action:'CREATE', step:1, kind:'folder',
    path:'8. 品項分類軸/00_產品簡報_母檔',
    note:'母檔根(暫放 8,Step2 會跟著頂層 8→7 改父夾)' });
  P.push({ action:'CREATE', step:1, kind:'folder',
    path:'8. 品項分類軸/00_產品簡報_母檔/共用' });
  P.push({ action:'CREATE', step:1, kind:'folder',
    path:'8. 品項分類軸/00_產品簡報_母檔/活動' });

  P.push({ action:'MOVE', step:1, kind:'folder',
    oldPath:'8. 品項分類軸/2.4 產品簡報/產品20',
    newParentPath:'8. 品項分類軸/00_產品簡報_母檔/共用',
    newName:'產品20',
    note:'注意資料夾原拼字' });
  P.push({ action:'MOVE', step:1, kind:'folder',
    oldPath:'8. 品項分類軸/2.4 產品簡報/全品項',
    newParentPath:'8. 品項分類軸/00_產品簡報_母檔/共用',
    newName:'全品項總覽' });
  P.push({ action:'MOVE', step:1, kind:'folder',
    oldPath:'8. 品項分類軸/2.4 產品簡報/產品16',
    newParentPath:'8. 品項分類軸/16_產品16',
    newName:'簡報',
    note:'搬到主產品底下當簡報子夾' });
  P.push({ action:'MOVE', step:1, kind:'folder',
    oldPath:'8. 品項分類軸/2.4 產品簡報/演討會演講',
    newParentPath:'8. 品項分類軸/00_產品簡報_母檔/活動',
    newName:'演討會' });
  P.push({ action:'MOVE', step:1, kind:'folder',
    oldPath:'8. 品項分類軸/2.4 產品簡報/院所宣講資料',
    newParentPath:'8. 品項分類軸/00_產品簡報_母檔/活動',
    newName:'院所宣講' });
  P.push({ action:'DELETE', step:1, kind:'folder',
    oldPath:'8. 品項分類軸/2.4 產品簡報',
    note:'必須已清空才會刪' });

  // 自營品項內新增 簡報 子夾(用「新」序號的未來路徑,在 step2 之後才存在)
  // 這裡用 Step 2 一起處理,因為要在 rename 後才建 簡報 子夾

  // ─── Step 2: 自營 01~22 → 01~15 + 委外 23~51 → 16~44 + 頂層 8→7 ───
  // 自營(RENAME + MERGE)
  var prodRename = [
    // [oldFolderName, newFolderName, action, note]
    ['01_產品01', '01_產品01', 'RENAME', ''],
    ['02~04 產品02',       '02_產品02',              'RENAME', '去波浪號'],
    ['05~07_產品05 1.0~3.0', '03_產品05 1.0~3.0', 'RENAME', ''],
    ['08_產品08',       '04_產品08',            'RENAME', ''],
    ['09~10 產品09', '05_產品09', 'RENAME', ''],
    ['11~12 產品11',    '06_產品11',   'RENAME', ''],
    ['13_優惠套組_產品09+產品11 雙檢測(樣本A)', '07_套組_產品09+產品11',               'RENAME', '去「優惠」'],
    ['14_產品14',          '08_產品14',              'RENAME', ''],
    ['15_優惠套組_產品09+產品11+產品14 三檢測(樣本A)', '09_套組_產品09+產品11+產品14',        'RENAME', ''],
    ['16_產品16',        '10_產品16',            'RENAME', ''],
    ['17_產品17',     '11_產品17',               'RENAME', ''],
    ['18_產品18',     '12_產品18',        'RENAME', ''],
    ['19_產品19',  '13_產品19',           'RENAME', ''],
    ['20~21 產品20', '14_產品20', 'RENAME', ''],
    ['22_產品20+產品01',               '15_產品20+產品01',                    'RENAME', '']
  ];
  prodRename.forEach(function(row){
    P.push({
      action:'RENAME', step:2, kind:'folder',
      oldPath:'8. 品項分類軸/'+row[0],
      oldNamePattern:row[0],          // 模糊匹配名稱(容錯全形/半形)
      newName:row[1],
      note:row[3]
    });
  });

  // 自營產品都加上「簡報」子夾(依「新」名稱)
  for (var pn = 1; pn <= 15; pn++) {
    var newFolder = prodRename[pn-1][1];
    P.push({
      action:'CREATE', step:2, kind:'folder',
      path:'8. 品項分類軸/' + newFolder + '/簡報',
      note:'自營'+String(pn).padStart(2,'0')+'的簡報夾',
      depends:'prev-rename'
    });
  }

  // 委外 23~51 → 16~44(父夾是 委外檢測)
  var outsourceMap = [
    [23,'產品23'],[24,'產品24'],[25,'產品25'],[26,'產品26'],
    [27,'產品27'],[28,'產品28'],[29,'產品29'],[30,'產品30 A'],
    [31,'產品30 B'],[32,'產品32 A'],[33,'產品32 B'],[34,'產品34 A'],
    [35,'產品34 B'],[36,'產品36 A'],[37,'產品36 B'],[38,'產品36 C'],
    [39,'產品39 A'],[40,'產品39 B'],[41,'產品41'],[42,'產品42'],
    [43,'產品43'],[44,'產品44'],[45,'產品45'],[46,'產品46'],
    [47,'產品47'],[48,'產品48'],[49,'產品47+產品48'],[50,'產品50'],
    [51,'產品51']
  ];
  outsourceMap.forEach(function(row, idx){
    var oldNum = row[0];
    var newNum = 15 + idx + 1;   // 23→16, 24→17...51→44
    var pad = function(n){ return n<10?'0'+n:''+n; };
    P.push({
      action:'RENAME', step:2, kind:'folder',
      oldPath:'8. 品項分類軸/委外檢測/'+pad(oldNum)+'_'+row[1],
      oldNamePattern: pad(oldNum)+'_'+row[1],
      newName: pad(newNum)+'_'+row[1],
      note:''
    });
  });

  // 頂層 8 → 7(保留空格)
  P.push({
    action:'RENAME', step:2, kind:'folder',
    oldPath:'8. 品項分類軸',
    oldNamePattern:'8. 品項分類軸',
    newName:'7. 品項分類軸',
    note:'頂層補連續編號 8→7',
    priority:'last-of-step'
  });

  // ─── Step 2b: 2.1 產品文宣 底下的 產品09/產品11 分(樣本A/樣本B)資料夾合併 ───
  // 這些資料夾名稱會被 DM_FILE_MAP 引用,但最終版本要改成併合名稱
  // 我們改名成新編號(不合併,保留樣本A/樣本B分別),符合 v2 命名規則 NN_<品項>
  var dmRename = [
    ['01_產品01',                       '01_產品01'],
    ['02_產品02',                       '02_產品02'],
    ['03_產品03',                      '03_產品03'],
    ['04_產品04',                     '04_產品04'],
    ['05_產品05 1.0',                    '05_產品05 1.0'],
    ['06_產品05 2.0',                    '06_產品05 2.0'],
    ['07_產品05 3.0',                    '07_產品05 3.0'],
    ['08_產品08',                          '08_產品08'],
    ['09_產品09(樣本A)',                   '09_產品09(樣本A)'],
    ['10_產品09(樣本B)',                   '10_產品09(樣本B)'],
    ['11_產品11(樣本A)',                   '11_產品11(樣本A)'],
    ['12_產品11(樣本B)',                   '12_產品11(樣本B)'],
    ['13_優惠套組_產品09+產品11(樣本A)',      '13_套組_產品09+產品11(樣本A)'],
    ['14_產品14',                          '14_產品14'],
    ['15_優惠套組_產品09+產品11+產品14(樣本A)',   '15_套組_產品09+產品11+產品14(樣本A)'],
    ['16_產品16',                          '16_產品16'],
    ['17_產品17',                         '17_產品17'],
    ['18_產品18',                         '18_產品18'],
    ['19_產品19',                        '19_產品19'],
    ['20_產品20',                      '20_產品20'],
    ['21_產品20+產品01',                '21_產品20+產品01']
  ];
  dmRename.forEach(function(row){
    if (row[0] !== row[1]) {
      P.push({
        action:'RENAME', step:2, kind:'folder',
        oldPath:'2. 行銷文宣/2.1 產品文宣/'+row[0],
        oldNamePattern:row[0],
        newName:row[1],
        note:'2.1 產品文宣去「優惠」字樣'
      });
    }
  });

  // ─── Step 3: 研究資料 / 行銷文宣 / 1.5 進院資料 ───────────────
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'6. 研究資料/5.2 法規文件',
    oldNamePattern:'5.2 法規文件',
    newName:'6.1_法規文件' });
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'6. 研究資料/5.3 研究報告',
    oldNamePattern:'5.3 研究報告',
    newName:'6.2_研究報告' });
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'6. 研究資料/6. 文獻自動分析進件區',
    oldNamePattern:'6. 文獻自動分析進件區',
    newName:'6.3_文獻自動分析進件區' });
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'6. 研究資料/7.  AI_已處理文獻',
    oldNamePattern:'7.  AI_已處理文獻',
    newName:'6.4_AI已處理文獻' });

  // 行銷文宣 2.5/2.6 → 2.4/2.5
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'2. 行銷文宣/2.5 媒體',
    oldNamePattern:'2.5 媒體',
    newName:'2.4 媒體' });
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'2. 行銷文宣/2.6 客戶回饋調查表',
    oldNamePattern:'2.6 客戶回饋調查表',
    newName:'2.5 客戶回饋調查表' });

  // 1.5 進院與招標 內部
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'1. 文件範本/1.5 進院與招標/6.demo report',
    oldNamePattern:'6.demo report',
    newName:'1.5.1_demo_report' });
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'1. 文件範本/1.5 進院與招標/7.合作計畫範例',
    oldNamePattern:'7.合作計畫範例',
    newName:'1.5.2_合作計畫範例' });
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'1. 文件範本/1.5 進院與招標/8. 產品證明文件',
    oldNamePattern:'8. 產品證明文件',
    newName:'1.5.3_產品證明文件' });

  // 5.1 市場信息 底下 其他 → 5.1.1_其他
  P.push({ action:'RENAME', step:3, kind:'folder',
    oldPath:'5. 市場資料/5.1 市場信息/其他',
    oldNamePattern:'其他',
    newName:'5.1.1_其他' });

  // ─── Step 4: 院所 3.x → 3.001~3.xxx（量大，分批） ──────────────
  // 這步驟在 runtime 動態產生,根據實際掃到的 3.x 資料夾排序
  P.push({
    action:'HOSPITAL_BATCH', step:4, kind:'folder',
    note:'在執行時動態產生,按當前名稱 Numeric 排序,依序編 3.001~3.xxx'
  });

  return P;
}

// ─── 13.2 Preview（Dry-run） ────────────────────────────────────

function previewFolderReorg() {
  // v5.2.1 修正:不再對每筆打 Drive API,改為純列出計畫(避免 Drive 服務錯誤)
  // 若要驗證實體存在,請用 verifyFolderReorg()(另一個輕量檢查函式)
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(REORG_PREVIEW_SHEET) || ss.insertSheet(REORG_PREVIEW_SHEET);
  sh.clear();

  sh.getRange(1,1,1,7).setValues([['步驟','動作','目前狀態','舊路徑/名稱','→','新名稱','備註']])
    .setFontWeight('bold').setBackground('#4472C4').setFontColor('#ffffff');
  sh.setFrozenRows(1);

  var plan = _reorgPlan();
  var rows = [];
  var createCnt=0, delCnt=0, moveCnt=0, renameCnt=0, batchCnt=0;

  plan.forEach(function(p){
    var status = '待執行';
    var oldLabel = p.oldPath || p.path || '';
    var newLabel = p.newName || '(同)';

    if (p.action === 'CREATE') { status = '將建立';       createCnt++; }
    else if (p.action === 'DELETE')  { status = '將刪除(若空)';   delCnt++; }
    else if (p.action === 'MOVE')    { status = '將搬移+改名';    moveCnt++;
                                        newLabel = (p.newParentPath||'') + '/' + (p.newName||''); }
    else if (p.action === 'RENAME')  { status = '將改名';         renameCnt++; }
    else if (p.action === 'HOSPITAL_BATCH') { status = '執行時展開'; batchCnt++;
                                                newLabel = '(3.001 ~ 3.xxx)'; }

    rows.push([p.step, p.action, status, oldLabel, '→', newLabel, p.note || '']);
  });

  if (rows.length) sh.getRange(2,1,rows.length,7).setValues(rows);
  sh.autoResizeColumns(1, 7);
  sh.setColumnWidth(4, 360);
  sh.setColumnWidth(6, 360);

  // Summary(不打 Drive API,立即回)
  var total = plan.length;
  ss.toast('計 '+total+' 筆｜建 '+createCnt+'｜改名 '+renameCnt+'｜搬 '+moveCnt+'｜刪 '+delCnt+'｜動態 '+batchCnt,
           'Preview 完成(純列表)', 10);

  // Snapshot 在 _runReorgStep 才打,preview 不建(避免額外 API 呼叫)
  return { total:total, create:createCnt, rename:renameCnt, move:moveCnt, del:delCnt, batch:batchCnt };
}

// 實體驗證(輕量版)—只取樣 Step1~3 的幾個關鍵路徑,不一筆一筆打
function verifyFolderReorg() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('🗂️ 實體驗證') || ss.insertSheet('🗂️ 實體驗證');
  sh.clear();
  sh.getRange(1,1,1,3).setValues([['檢查路徑','狀態','備註']])
    .setFontWeight('bold').setBackground('#4472C4').setFontColor('#ffffff');

  var probes = [
    '8. 品項分類軸',
    '8. 品項分類軸/2.4 產品簡報',
    '8. 品項分類軸/委外檢測',
    '6. 研究資料',
    '2. 行銷文宣/2.1 產品文宣',
    '1. 文件範本/1.5 進院與招標',
    '3. 院所分類軸',
    '5. 市場資料/5.1 市場信息'
  ];
  var rows = [];
  probes.forEach(function(path){
    try {
      var f = _reorgResolvePath(path);
      rows.push([path, f ? '✅ 找到' : '❌ 找不到', f ? f.getId() : '']);
    } catch(e) {
      rows.push([path, '⚠️ 例外', String(e)]);
    }
    Utilities.sleep(REORG_THROTTLE_MS);
  });
  sh.getRange(2,1,rows.length,3).setValues(rows);
  sh.autoResizeColumns(1,3);
  sh.setColumnWidth(1, 360);
  ss.toast('實體驗證完成,共 '+rows.length+' 條','驗證', 6);
}

// ─── 13.3 Step 執行器 ──────────────────────────────────────────

function runFolderReorgStep1_Presentation() { return _runReorgStep(1); }
function runFolderReorgStep2_ProductRename() { return _runReorgStep(2); }
function runFolderReorgStep3_OtherBranches() { return _runReorgStep(3); }
function runFolderReorgStep4_Hospitals() { return _runReorgStep(4); }

function runFolderReorgAll() {
  _runReorgStep(1);
  _runReorgStep(2);
  _runReorgStep(3);
  _runReorgStep(4);
  // 最後重掃
  if (typeof scanFolderStructure === 'function') scanFolderStructure();
  SpreadsheetApp.getActiveSpreadsheet().toast('全部 Step 完成','🚀',10);
}

function _runReorgStep(stepNum) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  _reorgSnapshot('step'+stepNum);
  var plan = _reorgPlan().filter(function(p){ return p.step === stepNum; });
  if (!plan.length) { ss.toast('Step '+stepNum+' 無動作','',5); return; }

  var log = [];
  var ok=0, skip=0, fail=0;

  // 特殊:Step 4 院所批次
  if (stepNum === 4) {
    return _runReorgStep4_Hospitals_(log);
  }

  // 處理 Step 2 時,自營品項要先全部 rename 完,再建「簡報」子夾
  var renames = plan.filter(function(p){ return p.action !== 'CREATE' || !p.depends; });
  var creates = plan.filter(function(p){ return p.action === 'CREATE' && p.depends === 'prev-rename'; });

  renames.concat(creates).forEach(function(p){
    try {
      var result = _reorgApplyOne(p);
      log.push([new Date(), stepNum, p.action, p.oldPath||p.path||'', p.newName||'', result.status, result.id||'', result.msg||'']);
      if (result.status === 'OK') ok++;
      else if (result.status === 'SKIP') skip++;
      else fail++;
    } catch(e) {
      log.push([new Date(), stepNum, p.action, p.oldPath||p.path||'', p.newName||'', 'ERR', '', String(e)]);
      fail++;
    }
    Utilities.sleep(REORG_THROTTLE_MS);
  });

  _reorgWriteLog(log);
  ss.toast('Step '+stepNum+': 成功 '+ok+' / 跳過 '+skip+' / 失敗 '+fail, '完成', 8);
  return {ok:ok, skip:skip, fail:fail};
}

function _runReorgStep4_Hospitals_(log) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var hospAxis = _reorgResolvePath('3. 院所分類軸');
  if (!hospAxis) {
    ss.toast('❌ 找不到 3.院所分類軸','',5);
    return;
  }
  // 列出所有院所子夾,依 3.x 號碼排序
  var list = [];
  var it = hospAxis.getFolders();
  while (it.hasNext()) {
    var f = it.next();
    var nm = f.getName();
    var m = nm.match(/^3\.(\d+)\s+(.+)$/);
    if (m) list.push({ num:parseInt(m[1],10), name:m[2], folder:f, oldName:nm });
  }
  list.sort(function(a,b){ return a.num - b.num; });

  var ok=0, fail=0;
  list.forEach(function(item, idx){
    var newName = '3.' + String(idx+1).padStart(3,'0') + '_' + item.name;
    if (newName === item.oldName) {
      log.push([new Date(), 4, 'RENAME', item.oldName, newName, 'SKIP', item.folder.getId(), '已同名']);
      return;
    }
    try {
      item.folder.setName(newName);
      log.push([new Date(), 4, 'RENAME', item.oldName, newName, 'OK', item.folder.getId(), '']);
      ok++;
    } catch(e) {
      log.push([new Date(), 4, 'RENAME', item.oldName, newName, 'ERR', item.folder.getId(), String(e)]);
      fail++;
    }
    Utilities.sleep(REORG_THROTTLE_MS);
  });

  _reorgWriteLog(log);
  ss.toast('院所重編: '+ok+' 改 / '+fail+' 失敗','Step 4',8);
  return {ok:ok, fail:fail};
}

// ─── 13.4 單一動作套用 ────────────────────────────────────────

function _reorgApplyOne(p) {
  if (p.action === 'CREATE') {
    var created = _reorgEnsurePath(p.path);
    return { status: created.wasCreated ? 'OK' : 'SKIP', id: created.id, msg: created.wasCreated?'建立':'已存在' };
  }

  if (p.action === 'DELETE') {
    var fd = _reorgResolvePath(p.oldPath);
    if (!fd) return { status:'SKIP', msg:'找不到' };
    // 只刪空的
    var hasSub = fd.getFolders().hasNext() || fd.getFiles().hasNext();
    if (hasSub) return { status:'SKIP', msg:'非空,不刪' };
    fd.setTrashed(true);
    return { status:'OK', id:fd.getId(), msg:'放入垃圾桶' };
  }

  if (p.action === 'RENAME') {
    var folder = _reorgResolvePath(p.oldPath);
    if (!folder) return { status:'SKIP', msg:'找不到' };
    if (folder.getName() === p.newName) return { status:'SKIP', id:folder.getId(), msg:'已同名' };
    folder.setName(p.newName);
    return { status:'OK', id:folder.getId(), msg:'改名成功' };
  }

  if (p.action === 'MOVE') {
    var src = _reorgResolvePath(p.oldPath);
    if (!src) return { status:'SKIP', msg:'來源找不到' };
    var dstParent = _reorgEnsurePath(p.newParentPath);
    var dstParentFolder = DriveApp.getFolderById(dstParent.id);

    // Drive v3: move by adding new parent, removing old
    var parents = src.getParents();
    var oldParent = parents.hasNext() ? parents.next() : null;
    dstParentFolder.addFolder(src);
    if (oldParent && oldParent.getId() !== dstParentFolder.getId()) {
      oldParent.removeFolder(src);
    }
    if (p.newName && src.getName() !== p.newName) {
      src.setName(p.newName);
    }
    return { status:'OK', id:src.getId(), msg:'已搬移' };
  }

  return { status:'SKIP', msg:'未知 action' };
}

// ─── 13.5 路徑解析 & 建立 ────────────────────────────────────

function _reorgResolvePath(path) {
  if (!path) return null;
  // 優先用模組⑫ 的 alias 查(包 try/catch 避免 Drive 例外中斷)
  try {
    var alias = (typeof _fsPathToAlias === 'function') ? _fsPathToAlias(path) : null;
    if (alias && typeof _fsGetFolderByAlias === 'function') {
      var f = _fsGetFolderByAlias(alias);
      if (f) return f;
    }
  } catch(eAlias) {
    // alias 反查失敗不影響後續 fallback
  }
  // fallback:逐段 getByName(也包 try/catch)
  try {
    var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    var parts = path.split('/').filter(Boolean);
    var cur = root;
    for (var i=0; i<parts.length; i++) {
      var found = null;
      var it = cur.getFoldersByName(parts[i]);
      if (it.hasNext()) { found = it.next(); }
      else {
        // 容錯:忽略半形/全形空白差異,再掃一次
        var it2 = cur.getFolders();
        while (it2.hasNext()) {
          var ff = it2.next();
          if (_reorgNameMatch(ff.getName(), parts[i])) { found = ff; break; }
        }
      }
      if (!found) return null;
      cur = found;
    }
    return cur;
  } catch(e) {
    return null;
  }
}

function _reorgNameMatch(a, b) {
  // 忽略空白差異 + 全形括號/半形括號差異 + 全形分點 . vs. 點.
  var norm = function(s){
    return String(s||'')
      .replace(/\s+/g,'')
      .replace(/（/g,'(').replace(/）/g,')')
      .replace(/．/g,'.')
      .toLowerCase();
  };
  return norm(a) === norm(b);
}

function _reorgEnsurePath(path) {
  var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var parts = path.split('/').filter(Boolean);
  var cur = root;
  var created = false;
  for (var i=0; i<parts.length; i++) {
    var it = cur.getFoldersByName(parts[i]);
    if (it.hasNext()) { cur = it.next(); continue; }
    var newF = cur.createFolder(parts[i]);
    cur = newF;
    created = true;
  }
  return { id:cur.getId(), folder:cur, wasCreated:created };
}

// 若模組⑫ 有別名反查,提供一個 path→alias 的假函式讓這裡可用
function _fsPathToAlias(path) {
  if (!path) return null;
  // 逐段抓前綴號碼,組 alias
  var parts = path.split('/').filter(Boolean);
  var aliases = parts.map(function(seg){
    var m = seg.match(/^(\d+(?:~\d+)?(?:\.\d+)*)(?=[\s\._\-])/);
    return m ? m[1] : null;
  });
  if (aliases.every(function(a){ return a !== null; })) {
    return aliases.join('.');
  }
  // 只取第一層的 alias(最末段通常有別名)
  for (var i=aliases.length-1; i>=0; i--) {
    if (aliases[i]) return aliases[i];
  }
  return null;
}

// ─── 13.6 Snapshot & Log ─────────────────────────────────────

function _reorgSnapshot(tag) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var fs = ss.getSheetByName(FS_STRUCTURE_SHEET);
  if (!fs) return;
  var ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmm');
  var name = REORG_SNAPSHOT_PREFIX + ts + '_' + tag;
  // 避免重複
  if (ss.getSheetByName(name)) return;
  var copy = fs.copyTo(ss);
  copy.setName(name);
}

function _reorgWriteLog(rows) {
  if (!rows || !rows.length) return;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(REORG_LOG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(REORG_LOG_SHEET);
    sh.getRange(1,1,1,8).setValues([['時間','Step','Action','舊路徑/名稱','新名稱','狀態','Folder ID','訊息']])
      .setFontWeight('bold').setBackground('#4472C4').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  var lastRow = sh.getLastRow();
  sh.getRange(lastRow+1, 1, rows.length, 8).setValues(rows);
}

// ─── 13.7 Undo（還原最近一次） ────────────────────────────────

function undoLastReorg() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(REORG_LOG_SHEET);
  if (!sh) { ss.toast('無日誌可還原','',5); return; }

  var data = sh.getDataRange().getValues();
  if (data.length < 2) { ss.toast('日誌為空','',5); return; }

  // 找最後一次 step 的所有 log 項(以時間戳為準,找最近一次的群組)
  var lastTime = data[data.length-1][0];
  var lastDay = new Date(lastTime).toDateString();
  var targetRows = [];
  for (var i=data.length-1; i>=1; i--) {
    var rowTime = new Date(data[i][0]).toDateString();
    if (rowTime !== lastDay) break;
    if (data[i][5] !== 'OK') continue;
    targetRows.push(data[i]);
  }

  var ok=0, fail=0;
  targetRows.reverse().forEach(function(row){
    var act = row[2], oldName = row[3], newName = row[4], id = row[6];
    try {
      if (act === 'RENAME' && id) {
        var f = DriveApp.getFolderById(id);
        // 從舊 path 拿最後一段當 oldName
        var pureOldName = String(oldName).split('/').pop();
        f.setName(pureOldName);
        ok++;
      } else if (act === 'CREATE' && id) {
        DriveApp.getFolderById(id).setTrashed(true);
        ok++;
      } else if (act === 'DELETE' && id) {
        DriveApp.getFolderById(id).setTrashed(false);  // 從垃圾桶還原
        ok++;
      } else if (act === 'MOVE') {
        // 還原 move 比較複雜,這裡暫不自動還原,請手動用 Drive UI 還原
        fail++;
      }
    } catch(e) { fail++; }
    Utilities.sleep(REORG_THROTTLE_MS);
  });

  ss.toast('還原: '+ok+' 成功 / '+fail+' 失敗(MOVE 需手動)','↩️',10);
}

// ─── 13.8 註冊到控制面板 ────────────────────────────────────

CONTROL_PANEL_ITEMS.push(
  { icon:'🔍', cat:'全站重編', name:'Dry-run 預覽',            fn:'previewFolderReorg',
    desc:'純列出所有重編計畫(不打 Drive API,秒出)' },
  { icon:'🧪', cat:'全站重編', name:'實體路徑驗證(輕量)',      fn:'verifyFolderReorg',
    desc:'取樣檢查 8 個關鍵路徑是否真的存在(只打 8 次 API)' },
  { icon:'📦', cat:'全站重編', name:'Step1 產品簡報搬移',      fn:'runFolderReorgStep1_Presentation',
    desc:'建 00_產品簡報_母檔,搬 2.4 產品簡報 5 個子夾' },
  { icon:'🏷️', cat:'全站重編', name:'Step2 品項軸重編 + 簡報夾', fn:'runFolderReorgStep2_ProductRename',
    desc:'自營 01~22→01~15,委外 23~51→16~44,頂層 8→7,自營加 簡報 子夾' },
  { icon:'🌿', cat:'全站重編', name:'Step3 其他分支重編',      fn:'runFolderReorgStep3_OtherBranches',
    desc:'研究資料/行銷文宣/1.5 進院資料 內部編號' },
  { icon:'🏥', cat:'全站重編', name:'Step4 院所 3 位數化',      fn:'runFolderReorgStep4_Hospitals',
    desc:'3.x → 3.001~3.xxx(大量,分批)' },
  { icon:'🚀', cat:'全站重編', name:'一鍵 Step1~4',             fn:'runFolderReorgAll',
    desc:'依序執行全部重編 + 重掃結構' },
  { icon:'↩️', cat:'全站重編', name:'還原上一次',               fn:'undoLastReorg',
    desc:'讀日誌,還原最近一次操作(MOVE 需手動)' }
);

(function _reorgPatchCatIcon() {
  if (typeof _catIcon !== 'function') return;
  var _prevCatIcon = _catIcon;
  _catIcon = function(cat) {
    if (cat === '全站重編') return '🗂️';
    return _prevCatIcon(cat);
  };
})();

// ═══════════════════════ 模組 ⑬ 結束 ═══════════════════════════════

// ═══════════════════════════════════════════════════════════════
// ⑭ 重編後兼容層 + 一鍵全自動
// ───────────────────────────────────────────────────────────────
// 目的:重編完成後,不需要手改 DM_FILE_MAP / HOSPITAL_PRODUCT_DM_MAP 等,
//       舊業務腳本繼續能用。核心做法是攔截 _getFolderByPath,
//       路徑字串經過「舊→新」自動翻譯才送去查 Drive。
// ═══════════════════════════════════════════════════════════════

// ─── 14.1 舊→新 對照表 ───────────────────────────────────────

/** 頂層(重編後才用到):8. 品項分類軸 → 7. 品項分類軸 */
var CO_TOP_AXIS_MAP = {
  '8. 品項分類軸': '7. 品項分類軸',
  '8.品項分類軸':  '7. 品項分類軸'
};

/** 自營品項 舊→新 編號對照(節點名稱層級) */
var CO_PRODUCT_NAME_MAP = {
  // 舊自營名稱 → 新自營名稱
  '02~04 產品02':                   '02_產品02',
  '05~07_產品05 1.0~3.0':         '03_產品05 1.0~3.0',
  '08_產品08':                    '04_產品08',
  '09~10 產品09':    '05_產品09',
  '11~12 產品11':       '06_產品11',
  '13_優惠套組_產品09+產品11 雙檢測(樣本A)':          '07_套組_產品09+產品11',
  '14_產品14':                      '08_產品14',
  '15_優惠套組_產品09+產品11+產品14 三檢測(樣本A)':       '09_套組_產品09+產品11+產品14',
  '16_產品16':                    '10_產品16',
  '17_產品17':                 '11_產品17',
  '18_產品18':                 '12_產品18',
  '19_產品19':              '13_產品19',
  '20~21 產品20':         '14_產品20',
  '22_產品20+產品01':                           '15_產品20+產品01'
};

/** 委外品項 舊 23~51 → 新 16~44 */
var CO_OUTSOURCE_NUM_SHIFT = 23 - 16;  // 舊號 - 7 = 新號 ; 新號 = 舊號 - 7

/** 2.1 產品文宣 優惠套組 去「優惠」 */
var CO_DM_NAME_MAP = {
  '13_優惠套組_產品09+產品11(樣本A)':    '13_套組_產品09+產品11(樣本A)',
  '15_優惠套組_產品09+產品11+產品14(樣本A)': '15_套組_產品09+產品11+產品14(樣本A)'
};

/** 研究資料/行銷文宣/1.5 子夾對照 */
var CO_SUBFOLDER_MAP = {
  '5.2 法規文件':             '6.1_法規文件',
  '5.3 研究報告':             '6.2_研究報告',
  '6. 文獻自動分析進件區':    '6.3_文獻自動分析進件區',
  '7.  AI_已處理文獻':        '6.4_AI已處理文獻',
  '2.5 媒體':                 '2.4 媒體',
  '2.6 客戶回饋調查表':       '2.5 客戶回饋調查表',
  '6.demo report':            '1.5.1_demo_report',
  '7.合作計畫範例':           '1.5.2_合作計畫範例',
  '8. 產品證明文件':         '1.5.3_產品證明文件',
  '其他':                     '5.1.1_其他'
};

// ─── 14.2 路徑片段翻譯 ─────────────────────────────────────

/**
 * _coTranslatePathSegment(seg)
 * 給一段路徑字串(如 "16_產品16" 或 "8. 品項分類軸"),
 * 若符合任一翻譯表的「舊→新」,回傳新字串;否則原字串返回。
 */
function _coTranslatePathSegment(seg) {
  if (!seg) return seg;
  if (CO_TOP_AXIS_MAP[seg])       return CO_TOP_AXIS_MAP[seg];
  if (CO_PRODUCT_NAME_MAP[seg])   return CO_PRODUCT_NAME_MAP[seg];
  if (CO_DM_NAME_MAP[seg])        return CO_DM_NAME_MAP[seg];
  if (CO_SUBFOLDER_MAP[seg])      return CO_SUBFOLDER_MAP[seg];

  // 委外 23~51 → 16~44
  var m = seg.match(/^(\d{2})_(.*)$/);
  if (m) {
    var n = parseInt(m[1], 10);
    if (n >= 23 && n <= 51) {
      var newN = n - CO_OUTSOURCE_NUM_SHIFT;
      return (newN < 10 ? '0' : '') + newN + '_' + m[2];
    }
  }

  // 院所 3.x → 3.XXX(3 位數)
  var h = seg.match(/^3\.(\d+)(.*)$/);
  if (h) {
    var n2 = parseInt(h[1], 10);
    // 若原本是 3.1 或 3.12 等,補零變 3.001 / 3.012
    // 重編後實際名稱是 "3.001_範例醫院A" 格式
    if (h[1].length < 3) {
      var padded = '3.' + String(n2).padStart(3,'0');
      // 轉換尾端 " 範例醫院A" 的前導空格為底線(配合重編後格式)
      var rest = h[2].replace(/^\s+/, '_');
      return padded + rest;
    }
  }

  return seg;
}

/**
 * _coTranslatePath(path)
 * 整條路徑逐段翻譯。例:
 *   "8. 品項分類軸/16_產品16/同意書"
 *   → "7. 品項分類軸/10_產品16/同意書"
 */
function _coTranslatePath(path) {
  if (!path) return path;
  var parts = String(path).split('/');
  return parts.map(_coTranslatePathSegment).join('/');
}

// ─── 14.3 Wrap _getFolderByPath ───────────────────────────

/**
 * 攔截 _getFolderByPath,先試「原路徑」,找不到再試「翻譯後路徑」。
 * 這樣:
 *   • 重編前:舊路徑直接命中,不走翻譯分支
 *   • 重編後:舊路徑找不到,自動 fallback 到新路徑
 */
(function _coWrapGetFolderByPath() {
  if (typeof _getFolderByPath !== 'function') return;
  var _orig = _getFolderByPath;
  _getFolderByPath = function(path) {
    var r = null;
    try { r = _orig(path); } catch(e) { r = null; }
    if (r) return r;
    // Fallback:翻譯後重試
    var translated = _coTranslatePath(path);
    if (translated !== path) {
      try { return _orig(translated); } catch(e) { return null; }
    }
    return null;
  };
})();

// ─── 14.4 一鍵全自動執行器 ────────────────────────────────

/**
 * runReorgFullAuto()
 * 一鍵跑完:
 *   0. Lite 掃描 + 備份 snapshot 分頁
 *   1. Dry-run 預覽
 *   2. 實體路徑驗證
 *   3. Step1 產品簡報搬移
 *   4. Step2 品項軸重編
 *   5. Step3 其他分支重編
 *   6. Step4 院所 3 位數化
 *   7. 重掃完整結構(含檔案數)
 *
 * 每一步失敗會 throw 中止,前面的 snapshot/log 都保留。
 */
function runReorgFullAuto() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = SpreadsheetApp.getUi();
  var t0 = Date.now();

  var resp = ui.alert(
    '🚀 一鍵全自動重編',
    '將依序執行:\n' +
    '  0. Lite 掃描 + 快照備份\n' +
    '  1. Dry-run 預覽\n' +
    '  2. 實體路徑驗證\n' +
    '  3. Step1 產品簡報搬移\n' +
    '  4. Step2 品項軸重編(8→7)\n' +
    '  5. Step3 其他分支重編\n' +
    '  6. Step4 院所 3 位數化\n' +
    '  7. 完整重掃(重建 alias 索引)\n\n' +
    '⚠️ 此操作會改動 Drive 資料夾!可用「↩️ 還原上一次」回退單一操作。\n' +
    '繼續執行?',
    ui.ButtonSet.YES_NO
  );
  if (resp !== ui.Button.YES) {
    ss.toast('已取消', '🚀', 3);
    return;
  }

  function log(msg) {
    Logger.log('[FullAuto] ' + msg);
    ss.toast(msg, '🚀 全自動重編進行中', 6);
  }

  try {
    // 0. 備份
    log('[0/7] Lite 掃描結構…');
    if (typeof scanFolderStructureLite === 'function') {
      scanFolderStructureLite();
    } else if (typeof scanFolderStructure === 'function') {
      scanFolderStructure();
    }
    _coSnapshotStructureSheet('FullAuto_Before');

    // 1. Dry-run 預覽
    log('[1/7] Dry-run 預覽…');
    previewFolderReorg();

    // 2. 實體驗證
    log('[2/7] 實體路徑驗證…');
    if (typeof verifyFolderReorg === 'function') verifyFolderReorg();

    // 3~6. Step 1~4
    log('[3/7] Step1 產品簡報搬移…');
    _runReorgStep(1);

    log('[4/7] Step2 品項軸重編(8→7)…');
    _runReorgStep(2);

    log('[5/7] Step3 其他分支重編…');
    _runReorgStep(3);

    log('[6/7] Step4 院所 3 位數化…');
    _runReorgStep(4);

    // 7. 重掃 + snapshot
    log('[7/7] 完整重掃結構…');
    if (typeof scanFolderStructure === 'function') scanFolderStructure();
    _coSnapshotStructureSheet('FullAuto_After');

    var sec = ((Date.now() - t0) / 1000).toFixed(1);
    ss.toast('全部完成!總耗時 ' + sec + ' 秒', '🎉', 10);

    ui.alert(
      '🎉 一鍵全自動重編完成',
      '所有 Step 執行完畢。\n\n' +
      '• 耗時:' + sec + ' 秒\n' +
      '• 備份:「📁 資料夾結構_FullAuto_Before」「_FullAuto_After」\n' +
      '• 日誌:「🗂️ 重編日誌」分頁\n\n' +
      '舊業務腳本(產品捷徑 / 同意書同步 / DM_FILE_MAP 等)\n' +
      '已由模組⑭ 兼容層自動翻譯路徑,可直接使用。\n\n' +
      '如遇問題,請用「↩️ 還原上一次」回退操作。',
      ui.ButtonSet.OK
    );

  } catch (err) {
    ui.alert(
      '❌ 全自動執行中斷',
      '在某一步出現錯誤:\n\n' + String(err) + '\n\n' +
      '前面已完成的步驟不會自動回退,\n' +
      '請先到「🗂️ 重編日誌」查看進度,\n' +
      '再決定要「↩️ 還原上一次」或手動續跑剩餘 Step。',
      ui.ButtonSet.OK
    );
    Logger.log('[FullAuto] 中斷:' + err);
  }
}

/** 內部:複製 FS_STRUCTURE_SHEET 為指定後綴的 snapshot */
function _coSnapshotStructureSheet(tag) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var src = ss.getSheetByName(FS_STRUCTURE_SHEET);
    if (!src) return;
    var newName = FS_STRUCTURE_SHEET + '_' + tag + '_' +
      Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMdd_HHmm');
    // 若同名存在,加序號
    var existing = ss.getSheetByName(newName);
    if (existing) ss.deleteSheet(existing);
    src.copyTo(ss).setName(newName);
  } catch (e) {
    Logger.log('snapshot 失敗:' + e);
  }
}

// ─── 14.5 註冊控制面板按鈕 ────────────────────────────────

CONTROL_PANEL_ITEMS.push(
  { icon:'🚀', cat:'全站重編', name:'⭐ 一鍵全自動(建議)', fn:'runReorgFullAuto',
    desc:'Lite備份 → Preview → Verify → Step1~4 → 完整重掃,全部自動(含確認對話框)' }
);

// ═══════════════════════ 模組 ⑭ 結束 ═══════════════════════════════


// ═══════════════════════════════════════════════════════════════
// ⑮ 新檔案自動偵測 + 自動同步(每日定時執行)
// ───────────────────────────────────────────────────────────────
// 目的:你陸續放新檔案進來,腳本自動:
//   • 掃描散落檔案(2.1 產品文宣、母檔管理區、各院所資料夾)
//   • 自動建立/更新捷徑到 7. 品項分類軸 的對應品項/院所
//   • 同步同意書、產品 DM、院所客製 DM、產品簡報母檔
//   • 產生日報寫入「📈 自動同步日誌」分頁
//
// 使用方式:
//   1. 手動執行一次看結果:autoSyncDaily()
//   2. 裝定時觸發器:installAutoSyncTrigger()  (每天清晨 3 點跑)
//   3. 停掉定時觸發器:uninstallAutoSyncTrigger()
//   4. 看最近 30 次執行紀錄:showAutoSyncHistory()
// ═══════════════════════════════════════════════════════════════

var AUTOSYNC_LOG_SHEET = '📈 自動同步日誌';
var AUTOSYNC_MAX_LOG_ROWS = 500;
var _AUTOSYNC_IN_PROGRESS = false;

/**
 * 是否在「互動環境」(有人類在前台看著)
 * 自動同步跑起來時視為非互動,讓內部函式 throw 而不是跳對話框
 */
function _isInteractiveContext() {
  return !_AUTOSYNC_IN_PROGRESS;
}

/**
 * autoSyncDaily()
 * 每日自動同步總控。依序執行各類 sync 函式,全部包 try/catch,
 * 單一函式失敗不影響後續。
 */
function autoSyncDaily() {
  var t0 = Date.now();
  var runId = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMdd_HHmmss');
  Logger.log('═══ 自動同步 ' + runId + ' 開始 ═══');

  _AUTOSYNC_IN_PROGRESS = true;  // 子函式遇錯改成 throw,不要跳對話框
  var results = [];
  var totalOk = 0, totalFail = 0;

  // 定義要跑的任務(含顯示名稱 + 函式名稱 + 描述)
  var tasks = [
    { name:'掃描散落新檔', fn:'scanForNewFiles',
      desc:'2.1 產品文宣 根目錄 / 8. 品項分類軸 空夾' },
    { name:'產品 DM 捷徑批建', fn:'runDM',
      desc:'重建所有 58 個品項→院所的 DM 捷徑' },
    { name:'同意書同步(Word)', fn:'syncConsentFormWord',
      desc:'母檔 Word 同意書 → 各院所 1.2 同意書 捷徑' },
    { name:'同意書同步(PDF)',  fn:'syncConsentFormPDF',
      desc:'母檔 PDF 同意書 → 各院所 1.2 同意書 捷徑' },
    { name:'院所客製 DM → 品項軸', fn:'buildHospitalDMtoProductAxis',
      desc:'3. 院所分類軸/各院所/文宣品_DM → 7. 品項分類軸 捷徑' },
    { name:'產品簡報母檔 → 品項簡報', fn:'syncProductPresentationShortcuts',
      desc:'00_產品簡報_母檔/共用 + 活動 → 各品項 簡報 捷徑' },
    { name:'結構重掃(Lite)', fn:'scanFolderStructureLite',
      desc:'更新 alias→ID 索引(不算檔案數)' }
  ];

  tasks.forEach(function(task){
    var fn = _getGlobalFn(task.fn);
    if (!fn) {
      results.push({
        name: task.name, fn: task.fn, status:'⏭️ 跳過',
        msg:'函式不存在', sec: 0
      });
      return;
    }
    Logger.log('── ' + task.name + ' (' + task.fn + ') ──');
    var tStart = Date.now();
    var lastErr = null;
    var success = false;
    // 瞬時錯誤(服務錯誤：雲端硬碟 / unknown)自動 retry 一次
    for (var attempt = 0; attempt < 2 && !success; attempt++) {
      try {
        if (attempt > 0) {
          Logger.log('  🔄 retry #' + attempt + ' for ' + task.fn);
          Utilities.sleep(4000);
        }
        fn();
        success = true;
      } catch (e) {
        lastErr = e;
        var _msg = String(e);
        var transient = _msg.indexOf('服務錯誤') >= 0 ||
                        _msg.indexOf('Service error') >= 0 ||
                        _msg.indexOf('backend') >= 0 ||
                        _msg.indexOf('unknown error') >= 0 ||
                        _msg.indexOf('不明錯誤') >= 0 ||
                        _msg.indexOf('timed out') >= 0;
        if (!transient) break;
      }
    }
    var sec = ((Date.now()-tStart)/1000).toFixed(1);
    if (success) {
      results.push({
        name: task.name, fn: task.fn, status:'✅ 完成',
        msg: task.desc, sec: sec
      });
      totalOk++;
      Logger.log('  ✅ ' + sec + 's');
    } else {
      results.push({
        name: task.name, fn: task.fn, status:'❌ 失敗',
        msg: String(lastErr).substring(0, 200), sec: sec
      });
      totalFail++;
      Logger.log('  ❌ ' + lastErr);
    }
    Utilities.sleep(1000);
  });

  var totalSec = ((Date.now()-t0)/1000).toFixed(1);
  Logger.log('═══ 完成 OK=' + totalOk + ' FAIL=' + totalFail + ' 耗時=' + totalSec + 's ═══');

  _autoSyncWriteLog(runId, results, totalSec);
  _AUTOSYNC_IN_PROGRESS = false;

  SpreadsheetApp.getActiveSpreadsheet().toast(
    'OK ' + totalOk + ' / FAIL ' + totalFail + ' / ' + totalSec + 's',
    '📈 自動同步完成', 8
  );
}

/** 把結果寫入 📈 自動同步日誌 分頁(append 模式,只保留最近 500 列) */
function _autoSyncWriteLog(runId, results, totalSec) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(AUTOSYNC_LOG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(AUTOSYNC_LOG_SHEET);
    sh.getRange(1,1,1,6).setValues([['執行批次','任務','狀態','函式','說明','耗時(秒)']])
      .setFontWeight('bold').setBackground('#1F3864').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1,150);
    sh.setColumnWidth(2,180);
    sh.setColumnWidth(3,80);
    sh.setColumnWidth(4,200);
    sh.setColumnWidth(5,360);
    sh.setColumnWidth(6,80);
  }

  // 加個總計列 + 每筆結果
  var rows = [];
  rows.push([runId, '── 總計 ──', 'OK:'+results.filter(function(r){return r.status.indexOf('完成')>=0;}).length +
    ' FAIL:'+results.filter(function(r){return r.status.indexOf('失敗')>=0;}).length,
    '', '', totalSec]);
  results.forEach(function(r){
    rows.push([runId, r.name, r.status, r.fn, r.msg, r.sec]);
  });

  sh.insertRowsAfter(1, rows.length);
  sh.getRange(2, 1, rows.length, 6).setValues(rows);

  // 砍掉超出 500 列的歷史
  var total = sh.getLastRow();
  if (total > AUTOSYNC_MAX_LOG_ROWS + 1) {
    sh.deleteRows(AUTOSYNC_MAX_LOG_ROWS + 2, total - AUTOSYNC_MAX_LOG_ROWS - 1);
  }
}

/** 拿 global function(Apps Script 的 globalThis 機制) */
function _getGlobalFn(name) {
  try {
    var fn = eval(name);
    return (typeof fn === 'function') ? fn : null;
  } catch(e) { return null; }
}

// ─── 15.2 定時觸發器管理 ───────────────────────────────────

/**
 * 安裝每日 03:00 自動同步觸發器
 * 執行一次就好,會先清掉舊的同名觸發器避免重複
 */
function installAutoSyncTrigger() {
  // 清掉舊的
  var removed = 0;
  ScriptApp.getProjectTriggers().forEach(function(t){
    if (t.getHandlerFunction() === 'autoSyncDaily') {
      ScriptApp.deleteTrigger(t);
      removed++;
    }
  });

  // 新裝
  ScriptApp.newTrigger('autoSyncDaily')
    .timeBased()
    .everyDays(1)
    .atHour(3)
    .create();

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.toast('✅ 已安裝每日 03:00 自動同步觸發器(清除 '+removed+' 個舊觸發器)', '📈', 8);
  Logger.log('✅ 已安裝觸發器');
}

/** 停用自動同步觸發器 */
function uninstallAutoSyncTrigger() {
  var removed = 0;
  ScriptApp.getProjectTriggers().forEach(function(t){
    if (t.getHandlerFunction() === 'autoSyncDaily') {
      ScriptApp.deleteTrigger(t);
      removed++;
    }
  });
  SpreadsheetApp.getActiveSpreadsheet().toast(
    '已停用 '+removed+' 個自動同步觸發器', '📈', 6
  );
}

/** 查看目前有哪些觸發器 */
function showAutoSyncTriggers() {
  var tgs = ScriptApp.getProjectTriggers();
  Logger.log('═══ 目前安裝的觸發器 ═══');
  if (tgs.length === 0) { Logger.log('(無)'); return; }
  tgs.forEach(function(t, i){
    var info = [
      '#' + (i+1),
      '函式=' + t.getHandlerFunction(),
      '來源=' + t.getEventType(),
      'ID=' + t.getUniqueId()
    ];
    Logger.log(info.join(' | '));
  });
  SpreadsheetApp.getActiveSpreadsheet().toast(
    '共 '+tgs.length+' 個觸發器,詳見 Logger', '📈', 6
  );
}

/** 顯示最近執行歷史(跳到日誌分頁) */
function showAutoSyncHistory() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(AUTOSYNC_LOG_SHEET);
  if (!sh) { ss.toast('還沒有日誌','📈',5); return; }
  sh.activate();
  ss.toast('已跳到 📈 自動同步日誌 分頁','📈',4);
}

// ─── 15.3 註冊到控制面板 ───────────────────────────────────

CONTROL_PANEL_ITEMS.push(
  { icon:'📈', cat:'自動同步', name:'⭐ 立即執行一次',     fn:'autoSyncDaily',
    desc:'手動觸發一次完整同步,結果寫入「📈 自動同步日誌」' },
  { icon:'⏰', cat:'自動同步', name:'安裝每日 03:00 觸發', fn:'installAutoSyncTrigger',
    desc:'安裝定時觸發器,每天凌晨 3 點自動跑 autoSyncDaily' },
  { icon:'⏹️', cat:'自動同步', name:'停用自動觸發',         fn:'uninstallAutoSyncTrigger',
    desc:'移除所有 autoSyncDaily 觸發器' },
  { icon:'🔔', cat:'自動同步', name:'列出目前觸發器',       fn:'showAutoSyncTriggers',
    desc:'看 Logger 輸出,確認觸發器狀態' },
  { icon:'📋', cat:'自動同步', name:'查看執行日誌',         fn:'showAutoSyncHistory',
    desc:'跳到「📈 自動同步日誌」分頁' }
);

// 讓 _catIcon 認得新類別
(function _autoSyncPatchCatIcon() {
  if (typeof _catIcon !== 'function') return;
  var _prev = _catIcon;
  _catIcon = function(cat) {
    if (cat === '自動同步') return '📈';
    if (cat === '簡報同步') return '🎞️';
    if (cat === '修復工具') return '🔧';
    return _prev(cat);
  };
})();

// ═══════════════════════ 模組 ⑮ 結束 ═══════════════════════════════


// ═══════════════════════════════════════════════════════════════
// ⑯ 產品簡報母檔 → 各品項「簡報」子夾 捷徑自動建立
// ───────────────────────────────────────────────────────────────
// 目的:你把新簡報放到「7. 品項分類軸/00_產品簡報_母檔/共用」
//      或「...活動」底下後,腳本自動為每個 01~15 品項的「簡報」
//      子夾建立捷徑,不用手動一個個貼。
//
// 邏輯:
//   來源:
//     7. 品項分類軸 / 00_產品簡報_母檔 / 共用 / *   (適用所有品項)
//     7. 品項分類軸 / 00_產品簡報_母檔 / 活動 / *   (適用所有品項)
//     7. 品項分類軸 / 00_產品簡報_母檔 / NN_品項名 / *
//                                                   (只給對應單一品項)
//   目的地:
//     7. 品項分類軸 / NN_品項名 / 簡報 /
//
//   對每個來源(檔案或資料夾)→ 每個目的品項:
//     • 若該目的已有「同名」項目(捷徑或本尊) → 跳過
//     • 否則建立指向來源 ID 的捷徑
//
//   冪等:可重覆跑,不會重複建立
// ═══════════════════════════════════════════════════════════════

var PPT_AXIS_NAME        = '7. 品項分類軸';
var PPT_MASTER_NAME      = '00_產品簡報_母檔';
var PPT_SHARED_NAME      = '共用';
var PPT_EVENT_NAME       = '活動';
var PPT_TARGET_SUBFOLDER = '簡報';
var PPT_PRODUCT_REGEX    = /^(0[1-9]|1[0-5])_/;  // 自營 01~15

/**
 * syncProductPresentationShortcuts()
 * 把 00_產品簡報_母檔 / 共用 + 活動 底下的檔案或資料夾,
 * 建立捷徑到每個 01~15 品項的「簡報」子夾。
 */
function syncProductPresentationShortcuts() {
  Logger.log('═══ 產品簡報捷徑同步 開始 ═══');
  var t0 = Date.now();

  // 最外層根目錄 retry
  var root = _pptRetry('getRoot', function(){
    return DriveApp.getFolderById(ROOT_FOLDER_ID);
  });
  var axis = _pptRetry('findAxis', function(){
    return _pptFindChild(root, PPT_AXIS_NAME);
  });
  if (!axis) throw new Error('找不到「' + PPT_AXIS_NAME + '」');

  // 找母檔
  var master = _pptRetry('findMaster', function(){
    return _pptFindChild(axis, PPT_MASTER_NAME);
  });
  if (!master) {
    Logger.log('⚠️ 找不到「' + PPT_MASTER_NAME + '」,跳過');
    SpreadsheetApp.getActiveSpreadsheet().toast(
      '找不到 00_產品簡報_母檔,跳過','🎞️',5
    );
    return;
  }

  // 收集所有 01~15 品項資料夾
  var products = [];
  _pptRetry('iterProducts', function(){
    products = [];
    var pit = axis.getFolders();
    while (pit.hasNext()) {
      var p = pit.next();
      if (PPT_PRODUCT_REGEX.test(p.getName())) products.push(p);
    }
  });
  products.sort(function(a,b){ return a.getName().localeCompare(b.getName()); });
  Logger.log('找到 ' + products.length + ' 個自營品項');

  // 確保每個品項底下都有「簡報」子夾
  var targets = [];  // { product, jianbao, productName }
  products.forEach(function(p){
    var pName = p.getName();
    try {
      var j = _pptRetry('findJianbao-'+pName, function(){
        return _pptFindChild(p, PPT_TARGET_SUBFOLDER);
      });
      if (!j) {
        j = _pptRetry('createJianbao-'+pName, function(){
          return p.createFolder(PPT_TARGET_SUBFOLDER);
        });
        Logger.log('  ➕ 補建 簡報: ' + pName);
      }
      targets.push({ product: p, jianbao: j, productName: pName });
    } catch(e) {
      Logger.log('  ❌ 確認 簡報 失敗: ' + pName + ' ' + e);
    }
  });
  Logger.log('可用目的數: ' + targets.length);

  // 處理來源:共用、活動
  var totalCreated = 0, totalSkipped = 0, totalFailed = 0;
  var sources = [];

  var shared = null, events = null;
  try { shared = _pptRetry('findShared', function(){ return _pptFindChild(master, PPT_SHARED_NAME); }); } catch(e) {}
  try { events = _pptRetry('findEvents', function(){ return _pptFindChild(master, PPT_EVENT_NAME); }); } catch(e) {}

  if (shared) sources.push({ name: PPT_SHARED_NAME, folder: shared, scope: 'all' });
  else Logger.log('(沒有 共用 資料夾,跳過)');
  if (events) sources.push({ name: PPT_EVENT_NAME, folder: events, scope: 'all' });
  else Logger.log('(沒有 活動 資料夾,跳過)');

  // 額外:若 master 下有 NN_品項名 資料夾,只給對應單一品項
  try {
    _pptRetry('iterMasterSubs', function(){
      var mit = master.getFolders();
      while (mit.hasNext()) {
        var sub = mit.next();
        var subName = sub.getName();
        if (subName === PPT_SHARED_NAME || subName === PPT_EVENT_NAME) continue;
        if (!PPT_PRODUCT_REGEX.test(subName)) continue;
        sources.push({ name: subName, folder: sub, scope: 'product', productName: subName });
      }
    });
  } catch(e) { Logger.log('枚舉 master 子夾失敗: ' + e); }

  sources.forEach(function(src){
    Logger.log('── 來源: ' + src.name + ' (' + src.scope + ') ──');
    var items = [];
    try {
      items = _pptRetry('collect-'+src.name, function(){
        return _pptCollectDirectChildren(src.folder);
      });
    } catch(e) {
      Logger.log('  ❌ 讀子項失敗,整個來源跳過: ' + e);
      return;
    }
    Logger.log('  子項數: ' + items.length);

    var destList;
    if (src.scope === 'product') {
      destList = targets.filter(function(t){ return t.productName === src.productName; });
      if (destList.length === 0) {
        Logger.log('  ⚠️ 找不到對應品項: ' + src.productName + ',跳過');
        return;
      }
    } else {
      destList = targets;
    }

    items.forEach(function(it){
      destList.forEach(function(tg){
        try {
          var existed = _pptRetry('check-'+it.name+'@'+tg.productName, function(){
            return _pptHasSameNameChild(tg.jianbao, it.name);
          });
          if (existed) { totalSkipped++; return; }
          _pptRetry('makeShortcut-'+it.name+'@'+tg.productName, function(){
            _pptCreateShortcut(it.id, tg.jianbao.getId(), it.name);
          });
          totalCreated++;
          if (totalCreated % 20 === 0) Logger.log('  ...已建 ' + totalCreated + ' 個');
        } catch(e) {
          Logger.log('  ❌ ' + it.name + ' → ' + tg.productName + ': ' + e);
          totalFailed++;
        }
        Utilities.sleep(150);
      });
    });
  });

  var sec = ((Date.now()-t0)/1000).toFixed(1);
  Logger.log('═══ 簡報捷徑同步完成 建=' + totalCreated +
             ' 跳=' + totalSkipped + ' 失=' + totalFailed +
             ' 耗時=' + sec + 's ═══');
  SpreadsheetApp.getActiveSpreadsheet().toast(
    '建 '+totalCreated+' 跳 '+totalSkipped+' 失 '+totalFailed+' / '+sec+'s',
    '🎞️ 簡報捷徑同步', 8
  );
}

/** Dry run:只列出要建的捷徑,不實際建立 */
function previewProductPresentationShortcuts() {
  Logger.log('═══ [Preview] 產品簡報捷徑 ═══');
  var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var axis = _pptFindChild(root, PPT_AXIS_NAME);
  if (!axis) { Logger.log('找不到 ' + PPT_AXIS_NAME); return; }
  var master = _pptFindChild(axis, PPT_MASTER_NAME);
  if (!master) { Logger.log('找不到 ' + PPT_MASTER_NAME); return; }

  var products = [];
  var pit = axis.getFolders();
  while (pit.hasNext()) {
    var p = pit.next();
    if (PPT_PRODUCT_REGEX.test(p.getName())) products.push(p);
  }
  products.sort(function(a,b){ return a.getName().localeCompare(b.getName()); });

  var wouldCreate = 0, wouldSkip = 0;
  [PPT_SHARED_NAME, PPT_EVENT_NAME].forEach(function(srcName){
    var sf = _pptFindChild(master, srcName);
    if (!sf) return;
    Logger.log('── 來源: ' + srcName + ' ──');
    var items = _pptCollectDirectChildren(sf);
    items.forEach(function(it){
      products.forEach(function(p){
        var j = _pptFindChild(p, PPT_TARGET_SUBFOLDER);
        if (!j) { Logger.log('  (缺 簡報) ' + p.getName() + ' / ' + it.name); return; }
        if (_pptHasSameNameChild(j, it.name)) { wouldSkip++; return; }
        wouldCreate++;
        if (wouldCreate <= 20) {
          Logger.log('  + ' + p.getName() + ' ← ' + srcName + '/' + it.name);
        }
      });
    });
  });
  Logger.log('(僅列前 20 條) 預計建 ' + wouldCreate + ' 個,跳過 ' + wouldSkip + ' 個');
  SpreadsheetApp.getActiveSpreadsheet().toast(
    '建 '+wouldCreate+' 跳 '+wouldSkip+' (Preview)','🎞️',6
  );
}

/** 清理某品項「簡報」子夾裡的重複/失效捷徑(可選工具) */
function cleanupProductPresentationShortcuts() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = SpreadsheetApp.getUi();
  var res = ui.alert(
    '清理簡報捷徑',
    '會掃描每個品項「簡報」子夾,刪除指向已失效目標的捷徑。\n確定嗎?',
    ui.ButtonSet.YES_NO
  );
  if (res !== ui.Button.YES) return;

  var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var axis = _pptFindChild(root, PPT_AXIS_NAME);
  if (!axis) { ui.alert('找不到 ' + PPT_AXIS_NAME); return; }

  var removed = 0, kept = 0, err = 0;
  var pit = axis.getFolders();
  while (pit.hasNext()) {
    var p = pit.next();
    if (!PPT_PRODUCT_REGEX.test(p.getName())) continue;
    var j = _pptFindChild(p, PPT_TARGET_SUBFOLDER);
    if (!j) continue;
    var fit = j.getFiles();
    while (fit.hasNext()) {
      var f = fit.next();
      var mime = f.getMimeType();
      if (mime !== 'application/vnd.google-apps.shortcut') { kept++; continue; }
      var targetId = null;
      try {
        var meta = Drive.Files.get(f.getId(), { fields: 'shortcutDetails' });
        targetId = meta && meta.shortcutDetails && meta.shortcutDetails.targetId;
      } catch(e) { err++; continue; }
      if (!targetId) { try { f.setTrashed(true); removed++; } catch(e){ err++; } continue; }
      // 嘗試存取目標
      var alive = false;
      try { DriveApp.getFileById(targetId); alive = true; } catch(e) {
        try { DriveApp.getFolderById(targetId); alive = true; } catch(e2) { alive = false; }
      }
      if (!alive) {
        try { f.setTrashed(true); removed++; Logger.log('清 失效捷徑: ' + p.getName() + '/' + f.getName()); }
        catch(e) { err++; }
      } else { kept++; }
      Utilities.sleep(80);
    }
  }
  ui.alert('清理完成','刪 '+removed+' 保留 '+kept+' 失敗 '+err, ui.ButtonSet.OK);
}

// ─── 16.2 內部工具 ────────────────────────────────────────

/** Drive 瞬時錯誤自動 retry(最多 3 次,指數退避) */
function _pptRetry(label, fn, maxTries) {
  maxTries = maxTries || 3;
  var lastErr = null;
  for (var i = 0; i < maxTries; i++) {
    try { return fn(); }
    catch (e) {
      lastErr = e;
      var msg = String(e);
      var transient = msg.indexOf('服務錯誤') >= 0 ||
                      msg.indexOf('Service error') >= 0 ||
                      msg.indexOf('backend') >= 0 ||
                      msg.indexOf('unknown error') >= 0 ||
                      msg.indexOf('不明錯誤') >= 0 ||
                      msg.indexOf('timed out') >= 0;
      if (!transient) throw e;
      var wait = 1500 * (i + 1);
      Logger.log('    ⚠️ ' + label + ' 失敗(' + (i+1) + '/' + maxTries + '): sleep ' + wait + 'ms');
      Utilities.sleep(wait);
    }
  }
  throw lastErr || new Error('retry exhausted for ' + label);
}

function _pptFindChild(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : null;
}

/** 收集資料夾直接子項(檔案 + 子夾),回傳 [{type,name,id}] */
function _pptCollectDirectChildren(folder) {
  var out = [];
  try {
    var fit = folder.getFiles();
    while (fit.hasNext()) {
      var f = fit.next();
      // 跳過已經是捷徑的(避免捷徑的捷徑)
      if (f.getMimeType() === 'application/vnd.google-apps.shortcut') continue;
      out.push({ type:'file', name:f.getName(), id:f.getId() });
    }
  } catch(e) { Logger.log('  讀檔失敗: ' + e); }
  try {
    var dit = folder.getFolders();
    while (dit.hasNext()) {
      var d = dit.next();
      out.push({ type:'folder', name:d.getName(), id:d.getId() });
    }
  } catch(e) { Logger.log('  讀夾失敗: ' + e); }
  return out;
}

/** 同名子項(含檔案、子夾、捷徑)是否存在 */
function _pptHasSameNameChild(parent, name) {
  try {
    var fit = parent.getFilesByName(name);
    if (fit.hasNext()) return true;
  } catch(e) {}
  try {
    var dit = parent.getFoldersByName(name);
    if (dit.hasNext()) return true;
  } catch(e) {}
  return false;
}

/** 在 parent 下建立指向 targetId 的捷徑,名稱用 displayName */
function _pptCreateShortcut(targetId, parentFolderId, displayName) {
  // 優先用 Drive v2 API(可指定顯示名稱)
  try {
    if (typeof Drive !== 'undefined' && Drive.Files && Drive.Files.insert) {
      var resource = {
        title: displayName,
        mimeType: 'application/vnd.google-apps.shortcut',
        parents: [{ id: parentFolderId }],
        shortcutDetails: { targetId: targetId }
      };
      Drive.Files.insert(resource);
      return;
    }
  } catch(e) {
    Logger.log('  (Drive v2 失敗 fallback) ' + e);
  }
  // Fallback:DriveApp.createShortcut → 搬到 parent
  var sc = DriveApp.getFileById(targetId).createShortcut
    ? DriveApp.getFileById(targetId).createShortcut()  // 不一定存在
    : null;
  if (!sc) {
    // 最後用 Folder 版
    try {
      sc = DriveApp.getFolderById(targetId).createShortcut();
    } catch(e) {
      throw new Error('createShortcut 不可用: ' + e);
    }
  }
  // 移到目的 parent
  var parent = DriveApp.getFolderById(parentFolderId);
  try {
    parent.addFile(sc);
    // 從原本 root 位置移除(若在 root)
    var roots = sc.getParents();
    while (roots.hasNext()) {
      var rp = roots.next();
      if (rp.getId() !== parentFolderId) { try { rp.removeFile(sc); } catch(e){} }
    }
  } catch(e) {}
  try { sc.setName(displayName); } catch(e) {}
}

// ─── 16.3 註冊控制面板 ────────────────────────────────────

CONTROL_PANEL_ITEMS.push(
  { icon:'🎞️', cat:'簡報同步', name:'⭐ 產品簡報捷徑同步', fn:'syncProductPresentationShortcuts',
    desc:'00_產品簡報_母檔 / 共用 + 活動 → 各 01~15 品項 簡報 子夾' },
  { icon:'👀', cat:'簡報同步', name:'Preview(不動)',      fn:'previewProductPresentationShortcuts',
    desc:'只列出將會建立的捷徑,不實際建立' },
  { icon:'🧹', cat:'簡報同步', name:'清理失效捷徑',        fn:'cleanupProductPresentationShortcuts',
    desc:'掃描每個品項 簡報 子夾,刪除指向已刪除目標的捷徑' }
);

// ═══════════════════════ 模組 ⑯ 結束 ═══════════════════════════════


// ═══════════════════════════════════════════════════════════════
// 🔧 修復工具:空殼品項分類軸強力清除 + 簡報子夾補建
// ───────────────────────────────────────────────────────────────
// 用在 Step 2 重編之後,若出現「空殼 8. 品項分類軸」時的救急工具。
// 平常不會動到,放在這邊備用。
// ═══════════════════════════════════════════════════════════════

var PHANTOM_ID_DEFAULT = '';   // 若有固定 ID 可填這裡;否則用動態搜尋

/**
 * forceDeletePhantomAxis()
 * 針對根目錄下名為「8. 品項分類軸」的空殼做強力刪除(每個 API retry)
 * 若找不到、或裡面還有檔案,會保守跳過。
 */
function forceDeletePhantomAxis() {
  Logger.log('═══ 強力刪除空殼 8. 品項分類軸 ═══');

  function retry(label, fn, maxTries) {
    maxTries = maxTries || 4;
    for (var i = 0; i < maxTries; i++) {
      try {
        return fn();
      } catch (e) {
        var wait = 2000 * (i + 1);
        Logger.log('  ⚠️ ' + label + ' 失敗 (' + (i+1) + '/' + maxTries +
                   '): ' + e + ' → sleep ' + wait + 'ms');
        Utilities.sleep(wait);
      }
    }
    throw new Error('retry exhausted for ' + label);
  }

  var phantom = null;
  if (PHANTOM_ID_DEFAULT) {
    try { phantom = retry('getFolderById', function(){ return DriveApp.getFolderById(PHANTOM_ID_DEFAULT); }); }
    catch(e) { Logger.log('指定 ID 拿不到,改走搜尋'); }
  }
  if (!phantom) {
    var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    var it = root.getFoldersByName('8. 品項分類軸');
    if (it.hasNext()) phantom = it.next();
  }
  if (!phantom) {
    Logger.log('✅ 沒找到空殼 8. 品項分類軸,不需清理');
    SpreadsheetApp.getActiveSpreadsheet().toast('沒空殼,OK','🔧',5);
    return;
  }
  Logger.log('空殼: ' + phantom.getName() + ' ID=' + phantom.getId());

  // BFS 收集所有子夾(由淺到深)
  var allFolders = [];
  var queue = [{ f: phantom, depth: 0 }];
  while (queue.length > 0) {
    var node = queue.shift();
    allFolders.push(node);
    var subs = [];
    try {
      retry('getFolders-depth'+node.depth, function(){
        var sit = node.f.getFolders();
        while (sit.hasNext()) subs.push(sit.next());
      });
    } catch(e) {
      Logger.log('收集失敗,跳過此夾: ' + e);
      continue;
    }
    subs.forEach(function(s){ queue.push({ f: s, depth: node.depth+1 }); });
    Utilities.sleep(500);
  }

  Logger.log('共掃到 ' + allFolders.length + ' 個資料夾');
  allFolders.sort(function(a, b){ return b.depth - a.depth; });

  var ok = 0, fail = 0, skip = 0;
  allFolders.forEach(function(node, idx){
    var f = node.f;
    var name = f.getName();
    var id = f.getId();
    Logger.log('[' + (idx+1) + '/' + allFolders.length + '] depth='+node.depth+' ' + name);

    try {
      var hasFile = false, hasFolder = false;
      retry('check-content', function(){
        hasFile   = f.getFiles().hasNext();
        hasFolder = f.getFolders().hasNext();
      });

      if (hasFile) { Logger.log('  ⏭️ 有檔案,跳過 ID=' + id); skip++; return; }
      if (hasFolder) { Logger.log('  ⏭️ 還有子夾,跳過'); skip++; return; }

      retry('trash', function(){ f.setTrashed(true); });
      Logger.log('  🗑️ 已丟垃圾桶');
      ok++;
    } catch(e) {
      Logger.log('  ❌ 最終失敗: ' + e);
      fail++;
    }
    Utilities.sleep(1200);
  });

  Logger.log('═══ 結束 刪=' + ok + ' 跳=' + skip + ' 失=' + fail + ' ═══');
  SpreadsheetApp.getActiveSpreadsheet().toast(
    '刪 '+ok+' 跳 '+skip+' 失 '+fail, '🔧 強力清殼', 10
  );
}

/** 補建所有缺的 簡報 子夾到 7. 品項分類軸 的 01~15 品項 */
function createMissingJianbaoFolders() {
  Logger.log('═══ 補建 簡報 子夾 ═══');
  var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var real = null;
  var it = root.getFoldersByName('7. 品項分類軸');
  if (it.hasNext()) real = it.next();
  if (!real) { Logger.log('找不到 7. 品項分類軸!'); return; }

  var added = 0, exists = 0;
  var prods = real.getFolders();
  while (prods.hasNext()) {
    var rp = prods.next();
    var name = rp.getName();
    if (!/^(0[1-9]|1[0-5])_/.test(name)) continue;  // 只處理自營 01~15
    if (rp.getFoldersByName('簡報').hasNext()) {
      Logger.log('  ✓ ' + name + ' 已有 簡報');
      exists++;
      continue;
    }
    try {
      rp.createFolder('簡報');
      Logger.log('  ➕ 補建: ' + name);
      added++;
    } catch(e) {
      Logger.log('  ❌ 失敗: ' + name + ' ' + e);
    }
    Utilities.sleep(400);
  }
  Logger.log('補建 ' + added + ' 個 | 已存在 ' + exists + ' 個');
  SpreadsheetApp.getActiveSpreadsheet().toast('補建 '+added+' 已有 '+exists,'🔧',5);
}

/** 30 秒診斷當前 Drive 狀態(完全不動) */
function diagnoseCurrentState() {
  Logger.log('═══ 診斷開始 ═══');
  var root;
  try {
    root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    Logger.log('✅ ROOT 可存取: ' + root.getName() + ' (' + ROOT_FOLDER_ID + ')');
  } catch (e) {
    Logger.log('❌ ROOT 無法存取: ' + e);
    return;
  }

  Logger.log('');
  Logger.log('─── 根目錄直接子夾 ───');
  var names = [];
  var it = root.getFolders();
  var cnt = 0;
  while (it.hasNext()) {
    var f = it.next();
    names.push(f.getName());
    cnt++;
    if (cnt > 80) break;
  }
  names.sort();
  names.forEach(function(n){ Logger.log('  ' + n); });
  Logger.log('共 ' + cnt + ' 個');

  Logger.log('');
  Logger.log('─── 品項分類軸狀態 ───');
  var got7 = false, got8 = false;
  var seven = root.getFoldersByName('7. 品項分類軸');
  while (seven.hasNext()) {
    var f7 = seven.next();
    got7 = true;
    Logger.log('🔵 7. 品項分類軸 ID=' + f7.getId());
    var it7 = f7.getFolders();
    var s7 = [];
    while (it7.hasNext()) s7.push(it7.next().getName());
    s7.sort();
    Logger.log('    底下子夾 ' + s7.length + ' 個: ' + s7.slice(0,5).join(', ') + (s7.length>5 ? ' ...' : ''));
  }
  if (!got7) Logger.log('⚠️ 沒找到 7. 品項分類軸');

  var eight = root.getFoldersByName('8. 品項分類軸');
  while (eight.hasNext()) {
    var f8 = eight.next();
    got8 = true;
    Logger.log('🔴 8. 品項分類軸(空殼?) ID=' + f8.getId());
    var it8 = f8.getFolders();
    var s8 = [];
    while (it8.hasNext()) s8.push(it8.next().getName());
    s8.sort();
    Logger.log('    底下子夾 ' + s8.length + ' 個: ' + s8.slice(0,5).join(', ') + (s8.length>5 ? ' ...' : ''));
    if (f8.getFiles().hasNext()) Logger.log('    ⚠️ 有檔案(非純空殼)');
    else Logger.log('    ✅ 根無檔案');
  }
  if (!got8) Logger.log('✅ 沒 8. 品項分類軸(空殼已被清掉)');

  Logger.log('');
  Logger.log('─── 試算表狀態 ───');
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    Logger.log('✅ 試算表: ' + ss.getName() + ' 分頁數=' + ss.getSheets().length);
  } catch(e) {
    Logger.log('❌ 試算表異常: ' + e);
  }
  Logger.log('');
  Logger.log('═══ 診斷結束 ═══');
}

CONTROL_PANEL_ITEMS.push(
  { icon:'🔧', cat:'修復工具', name:'強力清殼 8.品項分類軸', fn:'forceDeletePhantomAxis',
    desc:'重編後若留下空殼,用這個強制清除(帶 retry)' },
  { icon:'📂', cat:'修復工具', name:'補建缺失 簡報 子夾',    fn:'createMissingJianbaoFolders',
    desc:'掃 7. 品項分類軸 下 01~15 品項,缺 簡報 就補' },
  { icon:'🩺', cat:'修復工具', name:'30秒 Drive 狀態診斷',   fn:'diagnoseCurrentState',
    desc:'只讀不改,印出根目錄子夾 + 7/8 軸狀態到 Logger' }
);

// ═══════════════════════ 修復工具區 結束 ═══════════════════════



// ═══════════════════════════════════════════════════════════════
// ⑰ 📥 新檔收件匣 — 嚴格模式自動分類 + 30 天搬移紀錄
// ───────────────────────────────────────────────────────────────
// ※ 註:processInboxFolder / previewInboxFolder / _inboxClassify
//   已由後面的 v5.5 模組覆蓋為「智慧版本管理」版本;
//   本區塊保留是因為 v5.5 會用到這裡的常數與輔助函式
//   (INBOX_* / _inboxEnsureFolder / _inboxMove / _inboxWriteLog 等)。
// ═══════════════════════════════════════════════════════════════

var INBOX_FOLDER_NAME    = '📥 新檔收件匣';
var INBOX_PENDING_NAME   = '❓ 待人工分類';
var INBOX_LOG_SHEET      = '🗂️ 最近 30 天搬移紀錄';
var INBOX_LOG_RETAIN_DAY = 30;
var INBOX_MAX_LOG_ROWS   = 1000;

/**
 * processInboxFolder()
 * 掃描「📥 新檔收件匣」根目錄直接子檔,依規則嚴格分類搬移,寫日誌。
 * ※ 此為 v5.3 原始版;下方 v5.5 會覆蓋為版本管理版。
 */
function processInboxFolder() {
  Logger.log('═══ 📥 新檔收件匣處理開始 ═══');
  var t0 = Date.now();

  var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var inbox = _inboxEnsureFolder(root, INBOX_FOLDER_NAME);
  var pending = _inboxEnsureFolder(inbox, INBOX_PENDING_NAME);

  // 讀收件匣根的直接檔(不遞迴,子夾 = 已人工分類不動)
  var files = [];
  var it = inbox.getFiles();
  while (it.hasNext()) files.push(it.next());
  Logger.log('收件匣找到 ' + files.length + ' 個待處理檔');

  if (files.length === 0) {
    SpreadsheetApp.getActiveSpreadsheet().toast('收件匣空的','📥',4);
    _inboxPurgeOldLogs();
    return;
  }

  var moved = 0, pendingCount = 0, failed = 0;
  var logRows = [];

  files.forEach(function(f){
    var name = f.getName();
    var mime = f.getMimeType();
    var id   = f.getId();
    try {
      var rule = _inboxClassify(name, mime);
      if (!rule) {
        // 搬到待人工
        _inboxMove(f, inbox, pending);
        logRows.push(_inboxLogRow(new Date(), name, id, '(根)', INBOX_FOLDER_NAME + '/' + INBOX_PENDING_NAME,
          '❓ 待人工分類', '檔名不符合任何嚴格規則', '待分類'));
        pendingCount++;
        return;
      }
      // 找目標資料夾
      var target = _inboxResolveTargetFolder(rule.targetPath);
      if (!target) {
        _inboxMove(f, inbox, pending);
        logRows.push(_inboxLogRow(new Date(), name, id, '(根)', INBOX_FOLDER_NAME + '/' + INBOX_PENDING_NAME,
          '❓ 找不到目的', '規則=' + rule.category + ' 但 ' + rule.targetPath + ' 不存在', '待分類'));
        pendingCount++;
        return;
      }
      _inboxMove(f, inbox, target);
      logRows.push(_inboxLogRow(new Date(), name, id, '(根)', rule.targetPath,
        rule.category, rule.reason, '✅ 已搬移'));
      moved++;
      Logger.log('  ✅ ' + name + ' → ' + rule.targetPath + ' [' + rule.category + ']');
    } catch (e) {
      logRows.push(_inboxLogRow(new Date(), name, id, '(根)', '(失敗)',
        '❌ 錯誤', String(e).substring(0,150), '❌ 失敗'));
      failed++;
      Logger.log('  ❌ ' + name + ': ' + e);
    }
    Utilities.sleep(300);
  });

  _inboxWriteLog(logRows);
  _inboxPurgeOldLogs();

  var sec = ((Date.now()-t0)/1000).toFixed(1);
  Logger.log('═══ 收件匣處理完成 搬='+moved+' 待='+pendingCount+' 失='+failed+' / '+sec+'s ═══');
  SpreadsheetApp.getActiveSpreadsheet().toast(
    '搬 '+moved+' 待 '+pendingCount+' 失 '+failed+' / '+sec+'s','📥 收件匣',8
  );
}

// ─── 17.1 分類規則(嚴格模式) ──────────────────────────────

/**
 * _inboxClassify(filename, mime)  ※ v5.3 原始版,下方 v5.5 會覆蓋
 */
function _inboxClassify(filename, mime) {
  var name = filename;
  var lower = name.toLowerCase();
  var ext = _inboxExt(name);

  // ① 同意書(Word / PDF)
  if (name.indexOf('同意書') >= 0) {
    if (ext === 'docx' || ext === 'doc') {
      return { category:'同意書(Word)', targetPath:'0. 母檔管理區/同意書_Word版',
               reason:'檔名含「同意書」+ .' + ext };
    }
    if (ext === 'pdf') {
      return { category:'同意書(PDF)', targetPath:'0. 母檔管理區/同意書_PDF版',
               reason:'檔名含「同意書」+ .pdf' };
    }
    return null;
  }

  // ② 報價單
  if (name.indexOf('報價') >= 0) {
    if (ext === 'docx' || ext === 'pdf' || ext === 'xlsx') {
      return { category:'報價單', targetPath:'0. 母檔管理區/報價單_公版',
               reason:'檔名含「報價」+ .' + ext };
    }
    return null;
  }

  // ③ 檢測報告範本
  if (name.indexOf('報告範本') >= 0 || name.indexOf('檢測報告') >= 0) {
    if (ext === 'docx' || ext === 'pdf') {
      return { category:'檢測報告範本', targetPath:'0. 母檔管理區/報告範本_公版',
               reason:'檔名含「報告範本/檢測報告」+ .' + ext };
    }
    return null;
  }

  // ④ 產品簡報(共用)
  if (ext === 'pptx' || ext === 'ppt' || name.indexOf('簡報') >= 0) {
    if (ext === 'pptx' || ext === 'ppt') {
      var prodMatch = name.match(/^(0[1-9]|1[0-5])_([^\s_\.]+)/);
      if (prodMatch) {
        return { category:'產品簡報(品項專屬)',
                 targetPath:'7. 品項分類軸/00_產品簡報_母檔/' + prodMatch[1] + '_*',
                 reason:'檔名開頭 ' + prodMatch[0] + ' + .' + ext };
      }
      return { category:'產品簡報(共用)', targetPath:'7. 品項分類軸/00_產品簡報_母檔/共用',
               reason:'副檔 .' + ext + ',未帶品項編號 → 共用' };
    }
    return null;
  }

  // ⑤ 品項 DM(01~15 自營 / 20~29 代理,副檔 pdf/jpg/png)
  var dmMatch = name.match(/^((0[1-9]|1[0-5])|(2[0-9]))_([^\s_\.]+)/);
  if (dmMatch && (ext === 'pdf' || ext === 'jpg' || ext === 'jpeg' || ext === 'png')) {
    var pidPrefix = dmMatch[1];
    return { category:'產品 DM', targetPath:'2.1 產品文宣/' + pidPrefix + '_*',
             reason:'檔名開頭 ' + dmMatch[0] + ' + .' + ext };
  }

  // ⑥ 院所客製:檔名以 [院所碼] 開頭,例:[TVH] 或 TVH_
  var hospMatch = name.match(/^(?:\[|\【)?([A-Z]{2,4})(?:\]|\】|_|-)/);
  if (hospMatch) {
    var hcode = hospMatch[1].toUpperCase();
    return { category:'院所客製 DM', targetPath:'2.2 客製化文宣/' + hcode + '_*',
             reason:'檔名開頭 ' + hospMatch[0] + ' (院所碼=' + hcode + ')' };
  }

  return null;
}

function _inboxExt(filename) {
  var m = filename.match(/\.([a-zA-Z0-9]+)$/);
  return m ? m[1].toLowerCase() : '';
}

/**
 * _inboxResolveTargetFolder(path)
 * path 可能結尾有 "*"(模糊對尾),例如 "2.1 產品文宣/02_*"
 */
function _inboxResolveTargetFolder(path) {
  var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var parts = path.split('/').filter(function(x){ return x.length > 0; });
  var cur = root;
  for (var i = 0; i < parts.length; i++) {
    var seg = parts[i];
    var next = null;
    if (seg.indexOf('*') >= 0) {
      var prefix = seg.replace('*','');
      var it = cur.getFolders();
      while (it.hasNext()) {
        var c = it.next();
        if (c.getName().indexOf(prefix) === 0) { next = c; break; }
      }
    } else {
      var it2 = cur.getFoldersByName(seg);
      if (it2.hasNext()) next = it2.next();
    }
    if (!next) return null;
    cur = next;
  }
  return cur;
}

// ─── 17.2 搬移 + 日誌 ────────────────────────────────────

function _inboxMove(file, fromFolder, toFolder) {
  toFolder.addFile(file);
  try { fromFolder.removeFile(file); } catch(e) {}
}

function _inboxEnsureFolder(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function _inboxLogRow(when, name, fileId, fromPath, toPath, category, reason, status) {
  return [
    Utilities.formatDate(when, 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss'),
    name,
    fileId,
    fromPath,
    toPath,
    category,
    reason,
    status,
    '='
  ];
}

function _inboxWriteLog(rows) {
  if (!rows || rows.length === 0) return;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(INBOX_LOG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(INBOX_LOG_SHEET);
    var headers = [['時間','檔名','File ID','來源','目的','分類','判斷依據','狀態','Undo']];
    sh.getRange(1,1,1,9).setValues(headers)
      .setFontWeight('bold').setBackground('#1F3864').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1,150);
    sh.setColumnWidth(2,260);
    sh.setColumnWidth(3,180);
    sh.setColumnWidth(4,180);
    sh.setColumnWidth(5,280);
    sh.setColumnWidth(6,140);
    sh.setColumnWidth(7,260);
    sh.setColumnWidth(8,90);
    sh.setColumnWidth(9,70);
  }
  sh.insertRowsAfter(1, rows.length);
  sh.getRange(2, 1, rows.length, 9).setValues(rows);
  // 限制最大列數
  var total = sh.getLastRow();
  if (total > INBOX_MAX_LOG_ROWS + 1) {
    sh.deleteRows(INBOX_MAX_LOG_ROWS + 2, total - INBOX_MAX_LOG_ROWS - 1);
  }
}

/** 刪掉 30 天前的紀錄 */
function _inboxPurgeOldLogs() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(INBOX_LOG_SHEET);
  if (!sh) return;
  var last = sh.getLastRow();
  if (last < 2) return;
  var cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - INBOX_LOG_RETAIN_DAY);
  var cutoffStr = Utilities.formatDate(cutoff, 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
  var vals = sh.getRange(2, 1, last-1, 1).getValues();
  var firstOldIdx = -1;
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]) < cutoffStr) { firstOldIdx = i; break; }
  }
  if (firstOldIdx >= 0) {
    var startRow = 2 + firstOldIdx;
    sh.deleteRows(startRow, last - startRow + 1);
    Logger.log('清掉 ' + (last - startRow + 1) + ' 列 30 天前的紀錄');
  }
}

// ─── 17.3 Undo(回退搬移) ──────────────────────────────

/**
 * undoInboxMoveAtCursor()
 * 點開「🗂️ 最近 30 天搬移紀錄」分頁 → 點選要回退的列任一 cell → 跑此函式
 */
function undoInboxMoveAtCursor() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(INBOX_LOG_SHEET);
  if (!sh) { SpreadsheetApp.getUi().alert('找不到日誌分頁'); return; }
  var sel = sh.getActiveRange();
  var row = sel.getRow();
  if (row < 2) { SpreadsheetApp.getUi().alert('請點要 Undo 的那一列(不能是標題列)'); return; }

  var rowData = sh.getRange(row, 1, 1, 9).getValues()[0];
  var fileId = rowData[2];
  var status = rowData[7];
  if (!fileId) { SpreadsheetApp.getUi().alert('該列沒有 File ID'); return; }
  if (String(status).indexOf('已 Undo') >= 0) {
    SpreadsheetApp.getUi().alert('這列已經 Undo 過了'); return;
  }

  var ui = SpreadsheetApp.getUi();
  var res = ui.alert('Undo 確認',
    '要把「' + rowData[1] + '」搬回 📥 新檔收件匣 根目錄嗎?',
    ui.ButtonSet.YES_NO);
  if (res !== ui.Button.YES) return;

  try {
    var file = DriveApp.getFileById(fileId);
    var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    var inbox = _inboxEnsureFolder(root, INBOX_FOLDER_NAME);
    // 從目前所有父移除,加回收件匣
    var parents = file.getParents();
    while (parents.hasNext()) {
      var p = parents.next();
      try { p.removeFile(file); } catch(e){}
    }
    inbox.addFile(file);
    sh.getRange(row, 8).setValue('↩️ 已 Undo ' +
      Utilities.formatDate(new Date(), 'Asia/Taipei', 'MM-dd HH:mm'));
    ui.alert('✅ 已搬回收件匣');
    Logger.log('Undo: ' + rowData[1] + ' 搬回 ' + INBOX_FOLDER_NAME);
  } catch (e) {
    ui.alert('❌ Undo 失敗', String(e), ui.ButtonSet.OK);
  }
}

/** 跳到日誌分頁 */
function showInboxMoveHistory() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(INBOX_LOG_SHEET);
  if (!sh) { ss.toast('還沒有搬移紀錄','📥',5); return; }
  sh.activate();
  ss.toast('已跳到 ' + INBOX_LOG_SHEET + ' 分頁','📥',4);
}

/** 預覽:只看不搬,列出每個檔會被歸到哪  ※ v5.5 會覆蓋 */
function previewInboxFolder() {
  Logger.log('═══ [Preview] 📥 收件匣 ═══');
  var root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var inbox = _inboxEnsureFolder(root, INBOX_FOLDER_NAME);
  var it = inbox.getFiles();
  var rows = [];
  while (it.hasNext()) {
    var f = it.next();
    var name = f.getName();
    var rule = _inboxClassify(name, f.getMimeType());
    if (rule) {
      var t = _inboxResolveTargetFolder(rule.targetPath);
      rows.push(name + ' → ' + (t ? rule.targetPath : '❓ 找不到目的:' + rule.targetPath) + ' [' + rule.category + ']');
    } else {
      rows.push(name + ' → ❓ 待人工分類');
    }
  }
  Logger.log('共 ' + rows.length + ' 個檔:');
  rows.forEach(function(r){ Logger.log('  ' + r); });
  SpreadsheetApp.getActiveSpreadsheet().toast('共 '+rows.length+' 個檔,詳見 Logger','📥',6);
}

// ─── 17.4 註冊控制面板 + 加入每日自動同步 ────────────────

CONTROL_PANEL_ITEMS.push(
  { icon:'📥', cat:'收件匣', name:'⭐ 處理新檔收件匣',   fn:'processInboxFolder',
    desc:'掃描 📥 新檔收件匣,符合規則者自動搬到母檔位置;其他搬進 ❓ 待人工分類' },
  { icon:'👀', cat:'收件匣', name:'Preview(不動)',       fn:'previewInboxFolder',
    desc:'列出每個檔會被歸到哪(不搬)' },
  { icon:'📋', cat:'收件匣', name:'查看搬移紀錄',         fn:'showInboxMoveHistory',
    desc:'跳到「🗂️ 最近 30 天搬移紀錄」分頁' },
  { icon:'↩️', cat:'收件匣', name:'Undo:回退選中那列',   fn:'undoInboxMoveAtCursor',
    desc:'在日誌分頁點選要回退的那一列後執行,會把檔案搬回收件匣' }
);

(function _inboxPatchCatIcon() {
  if (typeof _catIcon !== 'function') return;
  var _prev = _catIcon;
  _catIcon = function(cat) {
    if (cat === '收件匣') return '📥';
    return _prev(cat);
  };
})();

// 把 processInboxFolder 加到每日自動同步的最前面(先分類再同步下游)
(function _inboxRegisterToAutoSync() {
  if (typeof AUTOSYNC_PREPEND_TASK !== 'undefined') return;
  AUTOSYNC_PREPEND_TASK = { name:'📥 收件匣分類', fn:'processInboxFolder',
    desc:'先自動分類新進檔案,後續 sync 才能撿到' };
  // 動態 patch autoSyncDaily 的 tasks(執行時插入)
  if (typeof autoSyncDaily === 'function') {
    var _origAuto = autoSyncDaily;
    autoSyncDaily = function() {
      // 執行前把收件匣跑一遍(輕量,失敗不影響 main run)
      try { processInboxFolder(); } catch(e) { Logger.log('前置收件匣分類失敗:' + e); }
      Utilities.sleep(500);
      return _origAuto.apply(this, arguments);
    };
  }
})();

// ═══════════════════════ 模組 ⑰ 結束 ═══════════════════════════════


// ═══════════════════════════════════════════════════════════════
// ⑱ 🎯 快速面板 — 6 顆日常大按鈕(簡化版)
// ═══════════════════════════════════════════════════════════════

var QUICK_PANEL_SHEET = '🎯 快速面板';

/** 一鍵:先處理收件匣 → 跑完整自動同步 */
function quickRunAll() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.toast('開始 → 📥 收件匣 + 📈 全部同步','🎯 快速',4);
  try { processInboxFolder(); } catch(e) { Logger.log('收件匣:' + e); }
  Utilities.sleep(500);
  autoSyncDaily();
}

/** 一鍵:開「🕐 執行歷史」(含目前狀態 + 最近 500 筆) */
function quickCheckLogs() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var pref = [
    (typeof EXEC_HISTORY_SHEET !== 'undefined' ? EXEC_HISTORY_SHEET : '🕐 執行歷史'),
    AUTOSYNC_LOG_SHEET,
    INBOX_LOG_SHEET
  ];
  for (var i = 0; i < pref.length; i++) {
    var sh = ss.getSheetByName(pref[i]);
    if (sh) {
      sh.activate();
      ss.toast('已開 ' + pref[i] + ' (另可切換 📈 日誌 / 🗂️ 搬移紀錄)','🎯',6);
      return;
    }
  }
  ss.toast('還沒跑過,沒有紀錄','🎯',5);
}

/** 一鍵:裝或重裝每日 03:00 觸發 */
function quickInstallTrigger() {
  installAutoSyncTrigger();
}

/** 一鍵:30 秒快速診斷 */
function quickDiagnose() {
  diagnoseCurrentState();
  SpreadsheetApp.getActiveSpreadsheet().toast('診斷結果已印到 Logger','🎯',5);
}

/** 重建「🎯 快速面板」 — 只含 6 顆大按鈕 */
function buildQuickPanel() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 原詳細面板改名
  var oldPanel = ss.getSheetByName('🎛️ 控制台');
  if (oldPanel && !ss.getSheetByName('🎛️ 詳細控制台')) {
    oldPanel.setName('🎛️ 詳細控制台');
  }

  var sh = ss.getSheetByName(QUICK_PANEL_SHEET);
  if (!sh) sh = ss.insertSheet(QUICK_PANEL_SHEET, 0);
  else {
    sh.clear();
    ss.setActiveSheet(sh);
    ss.moveActiveSheet(1);
  }

  sh.setHiddenGridlines(true);
  sh.setColumnWidth(1, 40);
  sh.setColumnWidth(2, 240);
  sh.setColumnWidth(3, 420);
  sh.setColumnWidth(4, 40);

  var row = 2;
  // 標題
  sh.getRange(row, 2, 1, 2).merge()
    .setValue('🎯 快速面板 — 日常只需這 6 顆')
    .setFontSize(18).setFontWeight('bold')
    .setBackground('#1F3864').setFontColor('#ffffff')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  sh.setRowHeight(row, 46);
  row += 2;

  var buttons = [
    { emoji:'📥',  title:'處理新檔 + 全部同步', fn:'quickRunAll',
      desc:'先掃描 📥 新檔收件匣 自動分類,再跑每日自動同步全部任務。\n平常只要按這顆。',
      color:'#2E7D32' },
    { emoji:'📋',  title:'看日誌(昨夜結果)',     fn:'quickCheckLogs',
      desc:'跳到 📈 自動同步日誌 / 🗂️ 搬移紀錄,每天早上點開看有沒有 ❌',
      color:'#0277BD' },
    { emoji:'🩺',  title:'30 秒快速診斷',         fn:'quickDiagnose',
      desc:'列出根目錄資料夾 + 7/8 軸狀態到 Logger,有異狀時先按這顆',
      color:'#6A1B9A' },
    { emoji:'⏰',  title:'安裝每日 03:00 自動觸發', fn:'quickInstallTrigger',
      desc:'一次點完就好。之後每天凌晨 3 點自動跑一次',
      color:'#EF6C00' },
    { emoji:'👀',  title:'收件匣 Preview(不動)',  fn:'previewInboxFolder',
      desc:'先看每個新檔會被自動歸到哪,確定 OK 再按第一顆正式搬',
      color:'#455A64' },
    { emoji:'⚙️',  title:'打開詳細控制台(進階)',  fn:'openAdvancedPanel',
      desc:'40+ 個子功能、修復工具、一次性 setup 都在那邊',
      color:'#546E7A' }
  ];

  buttons.forEach(function(b){
    // emoji 欄
    sh.getRange(row, 2).setValue(b.emoji + '  ' + b.title)
      .setFontSize(14).setFontWeight('bold')
      .setBackground(b.color).setFontColor('#ffffff')
      .setVerticalAlignment('middle')
      .setHorizontalAlignment('left')
      .setBorder(true,true,true,true,false,false,'#ffffff', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
    sh.getRange(row, 3).setValue(b.desc)
      .setFontSize(11).setFontColor('#333333')
      .setVerticalAlignment('middle')
      .setWrap(true)
      .setBackground('#F5F5F5');
    sh.setRowHeight(row, 66);
    // 加入 Apps Script 觸發按鈕(drawing 層做不到,改用儲存格說明)
    row++;
  });

  row++;
  sh.getRange(row, 2, 1, 2).merge()
    .setValue('使用方式:Apps Script 編輯器 → 函式選單選對應 fn → ▶️  或在選單列自訂「工具」選單')
    .setFontSize(10).setFontColor('#666666').setFontStyle('italic')
    .setHorizontalAlignment('center');

  sh.setFrozenRows(3);
  SpreadsheetApp.getActiveSpreadsheet().toast('已重建 🎯 快速面板','',5);
}

/** 打開詳細控制台分頁 */
function openAdvancedPanel() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('🎛️ 詳細控制台') || ss.getSheetByName('🎛️ 控制台');
  if (!sh) {
    // 還沒建過,現建
    if (typeof buildControlPanel === 'function') buildControlPanel();
    sh = ss.getSheetByName('🎛️ 控制台') || ss.getSheetByName('🎛️ 詳細控制台');
    if (sh && sh.getName() === '🎛️ 控制台') sh.setName('🎛️ 詳細控制台');
  }
  if (sh) sh.activate();
  else ss.toast('找不到控制台','',5);
}

// (onOpen 已在模組 ⑯ 定義,此處改為補強版本——不重新宣告以免 override)
// 若你想要極簡版選單,請直接執行 buildQuickPanel()

// ─── 18.x 註冊到詳細控制台 ────────────────────────────────
CONTROL_PANEL_ITEMS.push(
  { icon:'🎯', cat:'快速面板', name:'⭐ 重建快速面板',   fn:'buildQuickPanel',
    desc:'建立 / 更新「🎯 快速面板」分頁,只含 6 顆日常大按鈕' },
  { icon:'⚙️', cat:'快速面板', name:'打開詳細控制台',    fn:'openAdvancedPanel',
    desc:'切換到「🎛️ 詳細控制台」' }
);

(function _quickPatchCatIcon() {
  if (typeof _catIcon !== 'function') return;
  var _prev = _catIcon;
  _catIcon = function(cat) {
    if (cat === '快速面板') return '🎯';
    return _prev(cat);
  };
})();

// ═══════════════════════ 模組 ⑱ 結束 ═══════════════════════════════


// ═══════════════════════════════════════════════════════════════
// ⑲ 📖 使用說明首頁 + 分頁整理
// ═══════════════════════════════════════════════════════════════

var INTRO_SHEET_NAME = '📖 使用說明';
var SCRIPT_VERSION   = 'v5.3';

/** 首頁 — 試算表目的 + 所有按鍵速查表(從 CONTROL_PANEL_ITEMS 動態產生) */
function buildIntroSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(INTRO_SHEET_NAME);
  if (!sh) sh = ss.insertSheet(INTRO_SHEET_NAME, 0);
  sh.clear();
  sh.setHiddenGridlines(true);
  sh.setColumnWidth(1, 30);
  sh.setColumnWidth(2, 230);
  sh.setColumnWidth(3, 150);
  sh.setColumnWidth(4, 430);
  sh.setColumnWidth(5, 30);

  var row = 1;

  // ── 標題 banner ──
  sh.getRange(row, 2, 1, 3).merge()
    .setValue('📖 範例公司 — Drive 捷徑管理試算表')
    .setFontSize(20).setFontWeight('bold')
    .setBackground('#1F3864').setFontColor('#ffffff')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  sh.setRowHeight(row, 52);
  row++;

  sh.getRange(row, 2, 1, 3).merge()
    .setValue('版本 ' + SCRIPT_VERSION + '  ｜  最後更新:' +
      Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm'))
    .setFontSize(10).setFontColor('#666666').setFontStyle('italic')
    .setHorizontalAlignment('center');
  row += 2;

  // ── 目的 ──
  row = _introSection(sh, row, '🎯 這份試算表的目的');
  sh.getRange(row, 2, 1, 3).merge().setValue(
    '統一管理範例公司 Google Drive 全站「捷徑」。把各類文件(同意書、產品 DM、' +
    '院所客製 DM、產品簡報)的「母檔」集中放在固定位置,再自動建立捷徑散到各院所、' +
    '各品項資料夾,讓業務查檔只要一個入口。新檔丟進「📥 收件匣」會自動分類歸檔,' +
    '每天凌晨 03:00 全自動跑一次同步。'
  ).setFontSize(11).setWrap(true).setVerticalAlignment('top')
   .setBackground('#F5F5F5');
  sh.setRowHeight(row, 72);
  row += 2;

  // ── 快速入門 ──
  row = _introSection(sh, row, '🚀 三步驟上手');
  var steps = [
    ['1', '貼上最新 v5.3 腳本', 'Apps Script 編輯器 → 覆蓋全部 → 儲存'],
    ['2', '執行一次 buildIntroSheet + buildQuickPanel', '產生 📖 使用說明 + 🎯 快速面板兩個分頁'],
    ['3', '點選單「🎯 工具」→「⏰ 安裝每日自動觸發」', '裝一次就好,之後每天凌晨自動跑同步']
  ];
  steps.forEach(function(s){
    sh.getRange(row, 2).setValue(s[0]).setFontSize(14).setFontWeight('bold')
      .setBackground('#2E7D32').setFontColor('#ffffff')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sh.getRange(row, 3).setValue(s[1]).setFontSize(12).setFontWeight('bold')
      .setVerticalAlignment('middle');
    sh.getRange(row, 4).setValue(s[2]).setFontSize(11).setFontColor('#555555')
      .setVerticalAlignment('middle').setWrap(true);
    sh.setRowHeight(row, 40);
    row++;
  });
  row += 2;

  // ── 日常 6 顆 ──
  row = _introSection(sh, row, '🟢 日常只需這 6 顆按鈕(在「🎯 工具」選單裡)');
  var daily = [
    ['📥', '處理新檔 + 全部同步',   'quickRunAll',          '最常按。會先跑收件匣分類 → 再跑全部自動同步'],
    ['📋', '看日誌(昨夜結果)',       'quickCheckLogs',       '每天早上點開,看有沒有 ❌ 失敗項'],
    ['🩺', '30 秒快速診斷',           'quickDiagnose',        '有異狀時第一步,不會動任何資料夾'],
    ['⏰', '安裝每日自動觸發',        'quickInstallTrigger',  '一次點完就好,之後每天 03:00 自動跑'],
    ['👀', '收件匣 Preview(不動)',   'previewInboxFolder',   '先看新檔會被歸到哪,再決定要不要正式搬'],
    ['⚙️', '全部功能(進階)',        '(子選單)',           '其他 40+ 子功能,平常不用碰']
  ];
  _introTableHeader(sh, row); row++;
  daily.forEach(function(d){
    sh.getRange(row, 2).setValue(d[0] + '  ' + d[1]).setFontSize(11).setFontWeight('bold').setBackground('#E8F5E9');
    sh.getRange(row, 3).setValue(d[2]).setFontSize(10).setFontFamily('Consolas').setBackground('#E8F5E9');
    sh.getRange(row, 4).setValue(d[3]).setFontSize(11).setWrap(true).setBackground('#E8F5E9');
    sh.setRowHeight(row, 36);
    row++;
  });
  row += 2;

  // ── 所有按鍵速查表(從 CONTROL_PANEL_ITEMS 動態產生) ──
  row = _introSection(sh, row, '📚 所有按鍵速查表(依分類)');
  _introTableHeader(sh, row); row++;

  var byCat = {};
  var catOrder = [];
  CONTROL_PANEL_ITEMS.forEach(function(it){
    if (!byCat[it.cat]) { byCat[it.cat] = []; catOrder.push(it.cat); }
    byCat[it.cat].push(it);
  });

  catOrder.forEach(function(cat){
    // 分類標頭
    sh.getRange(row, 2, 1, 3).merge()
      .setValue((_catIcon ? _catIcon(cat) : '') + '  ' + cat +
        '   (' + byCat[cat].length + ' 項)')
      .setFontSize(12).setFontWeight('bold')
      .setBackground('#37474F').setFontColor('#ffffff')
      .setVerticalAlignment('middle');
    sh.setRowHeight(row, 28);
    row++;
    byCat[cat].forEach(function(it){
      sh.getRange(row, 2).setValue(it.icon + '  ' + it.name).setFontSize(11);
      sh.getRange(row, 3).setValue(it.fn).setFontSize(10).setFontFamily('Consolas').setFontColor('#0b5394');
      sh.getRange(row, 4).setValue(it.desc || '').setFontSize(10).setFontColor('#555555').setWrap(true);
      sh.setRowHeight(row, 32);
      row++;
    });
  });
  row += 2;

  // ── 分頁導覽 ──
  row = _introSection(sh, row, '📑 試算表分頁一覽');
  var sheetsInfo = [
    ['📖 使用說明',              '本頁。目的 + 所有按鍵速查'],
    ['🎯 快速面板',              '6 顆日常大按鈕的視覺版'],
    ['🎛️ 詳細控制台',            '原完整控制台(40+ 按鈕)'],
    ['📈 自動同步日誌',          '每次 autoSyncDaily 的執行紀錄,保留 500 列'],
    ['🗂️ 最近 30 天搬移紀錄',    '📥 收件匣每次搬移的完整紀錄,可逐列 Undo'],
    ['📝 同意書同步結果',        'syncConsentFormWord/PDF 最近一次的結果'],
    ['📊 進度總覽',              '院所捷徑建置完成率'],
    ['📂 資料夾結構',            'scanFolderStructure 最新一次的結構快照'],
    ['📁 資料夾結構_FullAuto_*',  '全站重編前/後的結構備份(可整理)'],
    ['各院所分頁(TVH、LHC…)',  '每個院所的捷徑建置明細']
  ];
  _introTableHeader(sh, row, ['分頁名', '用途']); row++;
  sheetsInfo.forEach(function(s){
    sh.getRange(row, 2).setValue(s[0]).setFontSize(11).setFontWeight('bold');
    sh.getRange(row, 3, 1, 2).merge().setValue(s[1]).setFontSize(10).setFontColor('#555555').setWrap(true);
    sh.setRowHeight(row, 32);
    row++;
  });
  row += 2;

  // ── 常見問題 ──
  row = _introSection(sh, row, '❓ 常見問題');
  var faqs = [
    ['Q1. 新買的檔案要放哪?',
     '丟進「📥 新檔收件匣」就好。檔名符合規則的會自動歸位;不符合的會進「❓ 待人工分類」。'],
    ['Q2. 自動同步出現 ❌ 失敗怎麼辦?',
     '先按「🩺 30 秒快速診斷」看結構。Drive 瞬時錯誤(服務錯誤:雲端硬碟)通常 retry 就好,直接按「📥 處理新檔 + 全部同步」再跑一次。'],
    ['Q3. 搬錯檔案想復原?',
     '打開「🗂️ 最近 30 天搬移紀錄」分頁 → 點那一列 → 選單「🎯 工具 → ⚙️ 全部功能 → 收件匣 → ↩️ Undo」。'],
    ['Q4. 重編後出現空殼「8. 品項分類軸」?',
     '選單「⚙️ 全部功能 → 修復工具 → 🔧 強力清殼 8.品項分類軸」。'],
    ['Q5. 忘記哪個按鈕幹嘛?',
     '翻本頁「📚 所有按鍵速查表」,或選單「⚙️ 全部功能」找對應分類。']
  ];
  faqs.forEach(function(f){
    sh.getRange(row, 2).setValue(f[0]).setFontSize(11).setFontWeight('bold').setBackground('#FFF3E0')
      .setVerticalAlignment('top').setWrap(true);
    sh.getRange(row, 3, 1, 2).merge().setValue(f[1]).setFontSize(10).setFontColor('#555555').setBackground('#FFF3E0')
      .setVerticalAlignment('top').setWrap(true);
    sh.setRowHeight(row, 48);
    row++;
  });

  sh.setFrozenRows(3);
  // 把本頁移到第一個
  ss.setActiveSheet(sh);
  ss.moveActiveSheet(1);

  SpreadsheetApp.getActiveSpreadsheet().toast('已建立「📖 使用說明」首頁','✅',5);
}

function _introSection(sh, row, title) {
  sh.getRange(row, 2, 1, 3).merge()
    .setValue(title)
    .setFontSize(14).setFontWeight('bold')
    .setBackground('#E3F2FD').setFontColor('#0D47A1')
    .setVerticalAlignment('middle')
    .setBorder(null, null, true, null, null, null, '#0D47A1', SpreadsheetApp.BorderStyle.SOLID_THICK);
  sh.setRowHeight(row, 36);
  return row + 1;
}

function _introTableHeader(sh, row, titles) {
  titles = titles || ['按鈕', '函式', '說明'];
  sh.getRange(row, 2).setValue(titles[0]).setFontWeight('bold').setBackground('#CFD8DC');
  sh.getRange(row, 3).setValue(titles[1]).setFontWeight('bold').setBackground('#CFD8DC');
  sh.getRange(row, 4).setValue(titles[2] || '').setFontWeight('bold').setBackground('#CFD8DC');
}

// ─── 19.2 分頁整理 ────────────────────────────────

/**
 * organizeSheets()
 * 按固定優先序重排分頁
 */
function organizeSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var order = [
    '📖 使用說明',
    '🎯 快速面板',
    '🎛️ 詳細控制台',
    '🎛️ 控制台',           // 舊名,若還在也排到前
    '📈 自動同步日誌',
    '🗂️ 最近 30 天搬移紀錄',
    '📝 同意書同步結果',
    '📊 進度總覽',
    '📂 資料夾結構'
  ];
  var pos = 1;
  order.forEach(function(name){
    var sh = ss.getSheetByName(name);
    if (sh) {
      ss.setActiveSheet(sh);
      ss.moveActiveSheet(pos);
      pos++;
    }
  });
  // 其餘分頁保持現狀,但把備份 snapshot 推到最後
  var all = ss.getSheets();
  var snapshotPattern = /(_FullAuto_(Before|After)|_Step\d|_Reorg_|_backup_|_\d{8}_\d{4,6}$)/;
  all.forEach(function(sh){
    var nm = sh.getName();
    if (snapshotPattern.test(nm) || /^📁 .*_\d{6,}$/.test(nm)) {
      ss.setActiveSheet(sh);
      ss.moveActiveSheet(ss.getSheets().length);
    }
  });
  ss.toast('分頁已重排','📑',5);
}

/**
 * listAllSheets()
 * Logger 列出所有分頁 + 列數 + 建議(常用 / 備份 / 可刪)
 */
function listAllSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var all = ss.getSheets();
  Logger.log('═══ 共 ' + all.length + ' 個分頁 ═══');
  all.forEach(function(sh, i){
    var nm = sh.getName();
    var rows = sh.getLastRow();
    var tag = '';
    if (/^📖|^🎯|^🎛️|^📈|^🗂️|^📝|^📊|^📂/.test(nm)) tag = '【常用】';
    else if (/_Before|_After|_Step\d|_Reorg_|_backup_|_\d{8}/.test(nm)) tag = '【備份,可刪】';
    else if (rows === 0) tag = '【空頁,可刪】';
    Logger.log('  ' + (i+1) + '. ' + tag + ' ' + nm + ' (rows=' + rows + ')');
  });
  SpreadsheetApp.getActiveSpreadsheet().toast('分頁清單已印到 Logger','📑',6);
}

/**
 * cleanupOldSnapshots()
 * 互動式:問你要不要刪掉命名像 snapshot 備份的分頁
 */
function cleanupOldSnapshots() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = SpreadsheetApp.getUi();
  var all = ss.getSheets();
  var snapshotPattern = /(_FullAuto_(Before|After)|_Step\d|_Reorg_|_backup_|_\d{8}_\d{4,6}$)/;
  var toDel = [];
  all.forEach(function(sh){
    var nm = sh.getName();
    if (snapshotPattern.test(nm) || /^📁 .*_\d{6,}$/.test(nm)) toDel.push(nm);
  });
  if (toDel.length === 0) {
    ui.alert('沒找到備份 snapshot 分頁'); return;
  }
  var res = ui.alert('清理備份分頁',
    '找到 ' + toDel.length + ' 個疑似備份 snapshot 分頁:\n\n' +
    toDel.slice(0, 20).join('\n') + (toDel.length > 20 ? '\n...(其餘省略)' : '') +
    '\n\n全部刪掉嗎?(原始 Drive 資料夾不會動到)',
    ui.ButtonSet.YES_NO);
  if (res !== ui.Button.YES) return;
  var deleted = 0;
  toDel.forEach(function(nm){
    try {
      var sh = ss.getSheetByName(nm);
      if (sh) { ss.deleteSheet(sh); deleted++; }
    } catch(e) { Logger.log('刪 ' + nm + ' 失敗:' + e); }
  });
  ui.alert('已刪 ' + deleted + ' 個備份分頁');
}

// ─── 19.3 註冊按鈕 ────────────────────────────────
CONTROL_PANEL_ITEMS.push(
  { icon:'📖', cat:'使用說明', name:'⭐ 重建首頁說明', fn:'buildIntroSheet',
    desc:'產生 📖 使用說明 首頁,列出目的 + 所有按鍵速查(會動態同步當前所有功能)' },
  { icon:'📑', cat:'使用說明', name:'重排分頁順序',     fn:'organizeSheets',
    desc:'常用分頁排前,備份 snapshot 推到最後' },
  { icon:'📋', cat:'使用說明', name:'列出所有分頁',     fn:'listAllSheets',
    desc:'Logger 輸出所有分頁 + 分類建議' },
  { icon:'🧹', cat:'使用說明', name:'清理備份 snapshot', fn:'cleanupOldSnapshots',
    desc:'互動式刪除 _FullAuto / _Before / _backup_ 等備份分頁' }
);

(function _introPatchCatIcon() {
  if (typeof _catIcon !== 'function') return;
  var _prev = _catIcon;
  _catIcon = function(cat) {
    if (cat === '使用說明') return '📖';
    return _prev(cat);
  };
})();

// ═══════════════════════ 模組 ⑲ 結束 ═══════════════════════════════



// ═══════════════════════════════════════════════════════════════
// ⑳ 🕐 執行歷史 — 實時追蹤每次執行到哪裡、耗時多久
// ───────────────────────────────────────────────────────────────
// ※ _execStart / _execEnd 已由後面的 v5.6 修補為 token 版(修巢狀寫錯行)
// ═══════════════════════════════════════════════════════════════

var EXEC_HISTORY_SHEET   = '🕐 執行歷史';
var EXEC_HISTORY_MAX_ROWS = 500;

/** 包裝器:把任何函式套上「開始→完成/失敗」紀錄 */
function _execWrap(name, fn) {
  var rowIdx = _execStart(name);
  var t0 = Date.now();
  try {
    var result = fn();
    var sec = ((Date.now()-t0)/1000).toFixed(1);
    _execEnd(rowIdx, '✅ 完成', sec, '');
    return result;
  } catch (e) {
    var sec2 = ((Date.now()-t0)/1000).toFixed(1);
    _execEnd(rowIdx, '❌ 失敗', sec2, String(e).substring(0,200));
    throw e;
  }
}

function _execStart(name) {
  var sh = _execEnsureSheet();
  var now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
  sh.insertRowAfter(4);  // 第 4 列是表頭下方,第 5 列開始是內容
  var targetRow = 5;
  sh.getRange(targetRow, 1, 1, 5).setValues([[now, name, '🔄 執行中', '', '']]);
  sh.getRange(targetRow, 3).setBackground('#FFF59D');
  _execUpdateStatusBar(sh, '🔄 執行中:' + name, now);
  _execTrim(sh);
  return targetRow;
}

function _execEnd(rowIdx, status, sec, detail) {
  var sh = _execEnsureSheet();
  try {
    sh.getRange(5, 3).setValue(status);
    sh.getRange(5, 4).setValue(sec);
    sh.getRange(5, 5).setValue(detail || '');
    var color = status.indexOf('完成') >= 0 ? '#C8E6C9'
              : status.indexOf('失敗') >= 0 ? '#FFCDD2'
              : '#FFF59D';
    sh.getRange(5, 3).setBackground(color);
    var now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
    _execUpdateStatusBar(sh, status + ':' + sh.getRange(5, 2).getValue() + ' (' + sec + 's)', now);
  } catch(e) { Logger.log('_execEnd fail: ' + e); }
}

function _execEnsureSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(EXEC_HISTORY_SHEET);
  if (sh) return sh;
  sh = ss.insertSheet(EXEC_HISTORY_SHEET);

  // 頂部狀態條
  sh.getRange(1, 1, 1, 5).merge().setValue('📡 目前狀態')
    .setFontSize(12).setFontWeight('bold').setBackground('#1F3864').setFontColor('#ffffff')
    .setHorizontalAlignment('center');
  sh.getRange(2, 1).setValue('狀態:').setFontWeight('bold').setBackground('#E3F2FD');
  sh.getRange(2, 2, 1, 4).merge().setValue('(尚未執行)').setBackground('#E3F2FD');
  sh.getRange(3, 1).setValue('更新時間:').setFontWeight('bold').setBackground('#E3F2FD');
  sh.getRange(3, 2, 1, 4).merge().setValue('').setBackground('#E3F2FD');

  // 表頭
  sh.getRange(4, 1, 1, 5).setValues([['時間','函式','狀態','耗時(秒)','備註/錯誤']])
    .setFontWeight('bold').setBackground('#37474F').setFontColor('#ffffff');

  sh.setFrozenRows(4);
  sh.setColumnWidth(1, 160);
  sh.setColumnWidth(2, 260);
  sh.setColumnWidth(3, 90);
  sh.setColumnWidth(4, 80);
  sh.setColumnWidth(5, 420);
  return sh;
}

function _execUpdateStatusBar(sh, statusText, timeText) {
  try {
    sh.getRange(2, 2, 1, 4).setValue(statusText);
    sh.getRange(3, 2, 1, 4).setValue(timeText);
  } catch(e) {}
}

function _execTrim(sh) {
  var last = sh.getLastRow();
  if (last > EXEC_HISTORY_MAX_ROWS + 4) {
    sh.deleteRows(EXEC_HISTORY_MAX_ROWS + 5, last - EXEC_HISTORY_MAX_ROWS - 4);
  }
}

/** 跳到 🕐 執行歷史 分頁 */
function showExecutionHistory() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = _execEnsureSheet();
  sh.activate();
  ss.toast('已跳到 ' + EXEC_HISTORY_SHEET,'🕐',4);
}

/** 清空執行歷史(保留表頭) */
function clearExecutionHistory() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert('清空執行歷史', '確定要清空全部執行紀錄嗎?', ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  var sh = _execEnsureSheet();
  var last = sh.getLastRow();
  if (last > 4) sh.deleteRows(5, last - 4);
  _execUpdateStatusBar(sh, '(已清空)', '');
  ui.alert('已清空');
}

// ─── 20.2 替主要 entry 函式掛 wrapper ───────────────

(function _execInstrumentMainFns() {
  var targets = [
    'quickRunAll',
    'autoSyncDaily',
    'processInboxFolder',
    'syncProductPresentationShortcuts',
    'syncConsentFormWord',
    'syncConsentFormPDF',
    'runDM',
    'buildHospitalDMtoProductAxis',
    'scanFolderStructure',
    'scanFolderStructureLite',
    'scanForNewFiles',
    'buildQuickPanel',
    'buildIntroSheet',
    'buildControlPanel',
    'forceDeletePhantomAxis',
    'createMissingJianbaoFolders',
    'cleanupProductPresentationShortcuts',
    'runReorgFullAuto'
  ];
  targets.forEach(function(fnName){
    try {
      var orig = eval(fnName);
      if (typeof orig !== 'function') return;
      // 避免重複包裝
      if (orig._execWrapped) return;
      var wrapped = function() {
        var args = arguments;
        return _execWrap(fnName, function(){ return orig.apply(null, args); });
      };
      wrapped._execWrapped = true;
      // 覆蓋全域
      eval(fnName + ' = wrapped;');
    } catch(e) { Logger.log('wrap ' + fnName + ' 失敗: ' + e); }
  });
})();

// ─── 20.3 註冊按鈕 ─────────────────────────────────

CONTROL_PANEL_ITEMS.push(
  { icon:'🕐', cat:'執行歷史', name:'⭐ 看執行歷史',  fn:'showExecutionHistory',
    desc:'查看「🕐 執行歷史」分頁,包含目前狀態 + 最近 500 筆執行紀錄' },
  { icon:'🧹', cat:'執行歷史', name:'清空歷史',        fn:'clearExecutionHistory',
    desc:'清掉所有執行紀錄(僅清本分頁,不影響 Drive)' }
);

(function _execPatchCatIcon() {
  if (typeof _catIcon !== 'function') return;
  var _prev = _catIcon;
  _catIcon = function(cat) {
    if (cat === '執行歷史') return '🕐';
    return _prev(cat);
  };
})();

// ═══════════════════════ 模組 ⑳ 結束 ═══════════════════════════════


// ═══════════════════════════════════════════════════════════════
// ㉑+㉒ 📥 智慧收件匣 + 🧬 版本管理 — v5.5（2026-07-02）
// ───────────────────────────────────────────────────────────────
// 【貼法】貼在現有 v5.3 腳本「最後面」（或存成一個新 .gs 檔）。
//        本檔內含 v5.4 的分類升級 + 全新版本管理，
//        會自動覆蓋 v5.3 模組⑰ 的舊 processInboxFolder / previewInboxFolder。
//        ⚠️ 若你之前貼過「收件匣v2_升級補丁_v5.4」，請把它整段刪掉，只留這一份。
//
// 【新檔進來時，自動做完這 6 件事】
//   1. 🧠 認品項        用 KEYWORD_PRODUCT_MAP 中英文關鍵字判斷（中文檔名也認得）
//   2. ✏️ 標準化改名     例：產品說明-xxx.pdf → 01_產品01_...
//   3. 🔍 比對現有檔案   掃描目標資料夾，算「文件身分（去掉日期/版本字樣）」+ MD5
//   4. 🧬 判斷新舊版：
//        • 內容完全相同(MD5一致)   → ♻️ 判為重複，丟垃圾桶，不重複建檔
//        • 同一份文件、日期較新     → ⬆️ 舊版自動移進「_舊版存放」，新版上位
//        • 同一份文件、日期較舊/相同 → 📥 直接存進「_舊版存放」，主檔不動
//        • 找不到同名文件           → ✅ 當全新文件歸位
//   5. 🗂️ 自動分類搬移   搬到母檔位置（同意書/報價單/報告/產品DM/簡報）
//   6. 🔗 自動建/修捷徑  連到 品項分類軸/[品項]/文宣品_DM，並把舊版捷徑改指向新版
//
// 【另附稽核工具】auditDuplicatesAndVersions()
//   不必等新檔——直接掃「現在」所有母檔資料夾，列出重複檔與多版本群組。
// ═══════════════════════════════════════════════════════════════

// ─── 設定 ──────────────────────────────────────────────────────

var INBOX_V2_BASE21    = '2. 行銷文宣/2.1 產品文宣';   // 產品 DM 母檔位置
var INBOX_V2_BASE22    = '3. 院所分類軸';              // 院所客製位置（2026-12-06 起；2.2 已封存。對不到院所會進 ❓ 待人工分類）
var INBOX_V2_AXIS8     = '8. 品項分類軸';               // 模組⑭ 兼容層會自動翻成 7.
var INBOX_V2_DM_SUB    = '文宣品_DM';
var INBOX_V2_OLDVER_SUB = '_舊版存放';                  // 舊版統一收納子夾
var AUDIT_SHEET        = '🔎 重複與版本稽核';
var AUDIT_FOLDERS      = ['0. 母檔管理區', '2. 行銷文宣/2.1 產品文宣'];

/** 品項縮寫（自動命名用），key = KEYWORD_PRODUCT_MAP 的品項資料夾名稱 */
var INBOX_V2_ABBR = {
  '01_產品01':              '產品01',
  '02_產品02 方案A（第一階段）':             '產品02',
  '03_產品02 方案B（第一階段）':                '產品02',
  '04_產品02 方案C（第二階段）':          '產品02',
  '05~07_產品05 1.0~3.0':           '產品05',
  '08_產品08':                       '產品08',
  '09_產品09（樣本A）':              '產品09',
  '10_產品09（樣本B）':              '產品09',
  '11_產品11（樣本A）':                 '產品11',
  '12_產品11（樣本B）':                 '產品11',
  '13_優惠套組_產品09+產品11 雙檢測（樣本A）':           '產品09+產品11',
  '14_產品14':                         '產品14',
  '15_優惠套組_產品09+產品11+產品14 三檢測（樣本A）':        '產品09+產品11+產品14',
  '16_產品16':                       '產品16',
  '17_產品17':                  '產品17',
  '18_產品18':                    '產品18',
  '19_產品19':               '產品19',
  '20_產品20 方案A':      '產品20',
  '21_產品20 方案B':      '產品20',
  '22_產品20+產品01':                              '產品20+產品01',
  '36_產品36 A':                                   '產品36',
  '37_產品36 B':                                   '產品36',
  '38_產品36 C':                                   '產品36',
  '23_產品23':                   '產品23',
  '24_產品24':                           '產品24'
};

/** 不可被誤判成院所代碼的產品/檢測縮寫黑名單 */
var INBOX_V2_NOT_HOSPITAL = [
  // ⚠️ 把這裡換成你自己的產品縮寫（2~4 個英文大寫字母），避免被當成院所代碼
  'DM','PDF','FAQ','SOP','AI'
];

// ═══════════════════════════════════════════════════════════════
// A. 分類器（v5.4）
// ═══════════════════════════════════════════════════════════════

/**
 * 回傳 { category, targetPath, reason, products, autoRename } 或 null
 */
function _inboxClassify(filename, mime) {
  var name = filename;
  var ext  = _inboxExt(name);
  mime = mime || '';

  if (!ext) {
    if (mime === 'application/vnd.google-apps.document')          ext = 'gdoc';
    else if (mime === 'application/vnd.google-apps.presentation') ext = 'gslides';
    else if (mime === 'application/vnd.google-apps.spreadsheet')  ext = 'gsheet';
  }
  var isDocLike  = (ext === 'docx' || ext === 'doc' || ext === 'gdoc');
  var isSlide    = (ext === 'pptx' || ext === 'ppt' || ext === 'gslides');
  var isImgOrPdf = (ext === 'pdf' || ext === 'jpg' || ext === 'jpeg' || ext === 'png');

  // ① 同意書
  if (name.indexOf('同意書') >= 0) {
    if (isDocLike) {
      return { category:'同意書(Word)', targetPath:'0. 母檔管理區/同意書_Word版',
               reason:'含「同意書」+ ' + (ext==='gdoc' ? 'Google文件(建議轉存.docx,同步⑮才認得)' : '.'+ext) };
    }
    if (ext === 'pdf') {
      return { category:'同意書(PDF)', targetPath:'0. 母檔管理區/同意書_PDF版',
               reason:'含「同意書」+ .pdf' };
    }
    return null;
  }

  // ② 報價單
  if (name.indexOf('報價') >= 0) {
    if (isDocLike || ext === 'pdf' || ext === 'xlsx' || ext === 'gsheet') {
      return { category:'報價單', targetPath:'0. 母檔管理區/報價單_公版',
               reason:'含「報價」+ .' + ext };
    }
    return null;
  }

  // ③ 檢測報告範本
  if (name.indexOf('報告範本') >= 0 || name.indexOf('檢測報告') >= 0) {
    if (isDocLike || ext === 'pdf') {
      return { category:'檢測報告範本', targetPath:'0. 母檔管理區/報告範本_公版',
               reason:'含「報告範本/檢測報告」+ .' + ext };
    }
    return null;
  }

  // ④ 產品簡報
  if (isSlide) {
    var prodsP = (typeof _detectProductsFromName === 'function') ? _detectProductsFromName(name) : [];
    if (prodsP.length > 0) {
      return { category:'產品簡報(品項專屬)',
               targetPath: INBOX_V2_AXIS8 + '/' + prodsP[0] + '/簡報',
               products: prodsP,
               reason:'簡報檔 + 關鍵字命中 ' + prodsP.map(_inboxV2ShortName).join('/') };
    }
    return { category:'產品簡報(共用)',
             targetPath: INBOX_V2_AXIS8 + '/00_產品簡報_母檔/共用',
             reason:'簡報檔，未命中品項 → 共用' };
  }

  // ⑤ 產品 DM：關鍵字判斷（核心升級）
  if (isImgOrPdf || ext === 'gdoc') {
    var prods = (typeof _detectProductsFromName === 'function') ? _detectProductsFromName(name) : [];
    if (prods.length > 0) {
      return { category:'產品 DM(關鍵字)',
               targetPath: INBOX_V2_BASE21 + '/' + prods[0],
               products: prods,
               autoRename: true,
               reason:'關鍵字命中 ' + prods.map(_inboxV2ShortName).join('/') };
    }
    var dmMatch = name.match(/^(\d{2}(?:~\d{2})?)_/);
    if (dmMatch) {
      return { category:'產品 DM(編號)',
               targetPath: INBOX_V2_BASE21 + '/' + dmMatch[1] + '_*',
               reason:'編號前綴 ' + dmMatch[1] };
    }
  }

  // ⑥ 院所客製
  var hospMatch = name.match(/^(?:\[|\【)?([A-Z]{2,4})(?:\]|\】|_|-)/);
  if (hospMatch) {
    var hcode = hospMatch[1].toUpperCase();
    if (INBOX_V2_NOT_HOSPITAL.indexOf(hcode) === -1) {
      return { category:'院所客製 DM',
               targetPath: INBOX_V2_BASE22 + '/' + hcode + '_*',
               reason:'檔名開頭院所碼 ' + hcode };
    }
  }

  return null;
}

function _inboxV2ShortName(prod) { return String(prod || '').split(' ')[0]; }

/** 標準檔名：產品說明-xxx.pdf → 01_產品01_產品說明-xxx.pdf */
function _inboxV2StandardName(origName, productFolderName) {
  if (/^\d/.test(origName)) return origName;
  var extM = origName.match(/\.[A-Za-z0-9]+$/);
  var ext  = extM ? extM[0] : '';
  var base = ext ? origName.slice(0, -ext.length) : origName;
  var numM = String(productFolderName).match(/^([\d~]+)/);
  var num  = numM ? numM[1].replace(/~/g, '-') : '';
  var abbr = INBOX_V2_ABBR[productFolderName] ||
             String(productFolderName).replace(/^[\d~]+_?/, '').split(/[\s（(]/)[0];
  var head = [num, abbr].filter(Boolean).join('_');
  return head ? head + '_' + base + ext : origName;
}

/** 正規化資料夾名稱（給模糊比對用） */
function _inboxV2Norm(s) {
  return String(s || '')
    .toUpperCase().replace(/\s+/g, '')
    .replace(/（/g, '(').replace(/）/g, ')')
    .replace(/優惠/g, '')
    .replace(/^[\d~\.]+[_\s]*/, '');
}

function _inboxV2ResolveProductFolder(basePath, prodName, subName) {
  var exact = null;
  try { exact = _getFolderByPath(basePath + '/' + prodName + (subName ? '/' + subName : '')); } catch (e) {}
  if (exact) return exact;
  var parent = null;
  try { parent = _getFolderByPath(basePath); } catch (e) {}
  if (!parent) return null;
  var want = _inboxV2Norm(prodName);
  if (!want) return null;
  var best = null, it = parent.getFolders();
  while (it.hasNext()) {
    var c = it.next(), cn = _inboxV2Norm(c.getName());
    if (cn && (cn.indexOf(want) === 0 || want.indexOf(cn) === 0)) { best = c; break; }
  }
  if (!best) return null;
  if (!subName) return best;
  var sit = best.getFoldersByName(subName);
  return sit.hasNext() ? sit.next() : null;
}

function _inboxV2Resolve(rule) {
  var f = null;
  try { f = _inboxResolveTargetFolder(rule.targetPath); } catch (e) {}
  if (f) return f;
  if (rule.targetPath.indexOf('*') === -1) {
    try { f = _getFolderByPath(rule.targetPath); } catch (e) {}
    if (f) return f;
  }
  if (rule.products && rule.products.length > 0) {
    if (rule.category.indexOf('簡報(品項專屬)') >= 0)
      return _inboxV2ResolveProductFolder(INBOX_V2_AXIS8, rule.products[0], '簡報');
    if (rule.category.indexOf('產品 DM') >= 0)
      return _inboxV2ResolveProductFolder(INBOX_V2_BASE21, rule.products[0], null);
  }
  return null;
}

// ═══════════════════════════════════════════════════════════════
// B. 版本管理核心（v5.5 新增）
// ═══════════════════════════════════════════════════════════════

/**
 * _docIdentityKey(name)
 * 算「文件身分」：去掉副檔名、日期、版本字樣、編號/縮寫前綴、標點，
 * 剩下的核心字串。兩個檔身分相同 = 視為同一份文件的不同版本。
 * 例：「產品11三折頁-2025.09.16更新.pdf」與「產品11＿三折頁20241105.pdf」→ 同一身分
 */
function _docIdentityKey(name) {
  var s = String(name || '');
  s = s.replace(/\.[A-Za-z0-9]{1,5}$/, '').toUpperCase();
  // 日期
  s = s.replace(/20\d{2}[._\-]?\d{2}[._\-]?\d{2}/g, '');   // 20260424 / 2026.04.24
  s = s.replace(/20\d{2}[._\-]\d{1,2}(?!\d)/g, '');        // 2022.10
  s = s.replace(/(?:^|[^0-9])(\d{6,8})(?![0-9])/g, ' ');   // 241105 等純數字日期
  // 版本字樣
  s = s.replace(/更新|舊版|新版|定稿|最新|修正|副本|COPY|FINAL|DRAFT/g, '');
  s = s.replace(/[（(]\s*[vV]?\d+\s*[）)]/g, '');
  s = s.replace(/[_\-\s]?[vV]\d+/g, '');
  // 編號 / 縮寫前綴
  s = s.replace(/^(\d+(?:[~\-]\d+)?[_\s]+)+/, '');
  s = s.replace(/^(產品\d+(?:\+產品\d+)*)[_\s]+/, '');
  // 標點/分隔
  s = s.replace(/（/g, '(').replace(/）/g, ')');
  s = s.replace(/[\s_\-＿.,、·]+/g, '');
  return s;
}

/**
 * _docDateScore(name, file)
 * 取檔名中的日期（YYYYMMDD 整數）；沒有就用檔案最後修改日。
 */
function _docDateScore(name, file) {
  var s = String(name || ''), m;
  m = s.match(/(20\d{2})[._\-]?(\d{2})[._\-]?(\d{2})/);
  if (m) return parseInt(m[1] + m[2] + m[3], 10);
  m = s.match(/(20\d{2})[._\-](\d{1,2})(?!\d)/);
  if (m) return parseInt(m[1] + ('0' + m[2]).slice(-2) + '00', 10);
  try { return parseInt(Utilities.formatDate(file.getLastUpdated(), 'Asia/Taipei', 'yyyyMMdd'), 10); }
  catch (e) { return 0; }
}

/** 取檔案 MD5（Google 原生檔/捷徑沒有 → 回 null） */
function _fileMd5(fileId) {
  try { var m = Drive.Files.get(fileId, { fields: 'md5Checksum', supportsAllDrives: true }); return (m && m.md5Checksum) || null; }
  catch (e) {
    try { var m2 = Drive.Files.get(fileId, { fields: 'md5Checksum' }); return (m2 && m2.md5Checksum) || null; }
    catch (e2) { return null; }
  }
}

/** 掃描資料夾內與 identityKey 相同的實體檔（略過捷徑、_舊版存放子夾） */
function _scanFolderVersions(folder, key) {
  var out = [], it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getMimeType() === 'application/vnd.google-apps.shortcut') continue;
    if (_docIdentityKey(f.getName()) === key) {
      out.push({ file: f, id: f.getId(), name: f.getName(), md5: _fileMd5(f.getId()), date: _docDateScore(f.getName(), f) });
    }
  }
  return out;
}

function _v2EnsureOldver(folder) {
  var it = folder.getFoldersByName(INBOX_V2_OLDVER_SUB);
  return it.hasNext() ? it.next() : folder.createFolder(INBOX_V2_OLDVER_SUB);
}

/** 把檔案移進 target（從其他所有父資料夾移除） */
function _v2MoveInto(file, target) {
  target.addFile(file);
  var ps = file.getParents();
  while (ps.hasNext()) { var p = ps.next(); if (p.getId() !== target.getId()) { try { p.removeFile(file); } catch (e) {} } }
}

/** 舊版存檔名：加「_舊版_YYYYMMDD」 */
function _v2ArchiveName(name, dateScore) {
  var extM = name.match(/\.[A-Za-z0-9]{1,5}$/), ext = extM ? extM[0] : '';
  var base = ext ? name.slice(0, -ext.length) : name;
  if (/_舊版/.test(base)) return name;
  var ds = (dateScore && dateScore > 10000000) ? '_' + dateScore : '';
  return base + '_舊版' + ds + ext;
}

/**
 * _v2SyncShortcut(dmFolder, oldId, newId, name)
 * 把資料夾內指向 oldId 的捷徑刪掉，確保有一個指向 newId、名稱正確的捷徑。
 */
function _v2SyncShortcut(dmFolder, oldId, newId, name) {
  var haveNew = false;
  try {
    var res = Drive.Files.list({
      q: "mimeType='application/vnd.google-apps.shortcut' and trashed=false and " + _qId(dmFolder.getId()) + " in parents",
      includeItemsFromAllDrives: true, supportsAllDrives: true, corpora: "allDrives",
      fields: "files(id,name,shortcutDetails)"
    });
    if (res.files) {
      res.files.forEach(function (sc) {
        var tId = sc.shortcutDetails && sc.shortcutDetails.targetId;
        if (oldId && tId === oldId && oldId !== newId) { try { DriveApp.getFileById(sc.id).setTrashed(true); } catch (e) {} return; }
        if (tId === newId) { haveNew = true; if (sc.name !== name) { try { DriveApp.getFileById(sc.id).setName(name); } catch (e) {} } }
      });
    }
  } catch (e) { Logger.log('  syncShortcut 列舉失敗: ' + e); }
  if (!haveNew) { try { _makeShortcut(newId, name, dmFolder.getId()); } catch (e) { Logger.log('  建捷徑失敗: ' + e); } }
}

/**
 * _placeWithVersionControl(incoming, target, finalName, rule)
 * 版本判斷 + 歸位。回傳 { action, masterId, currentName, oldMasterId, note }
 *   action: DUP / NEW / UPDATED / OLDER
 */
function _placeWithVersionControl(incoming, target, finalName, rule) {
  var key = _docIdentityKey(finalName);
  var incMd5 = _fileMd5(incoming.getId());
  var incDate = _docDateScore(finalName, incoming);
  var existing = _scanFolderVersions(target, key);

  // 1. 內容完全相同 → 重複
  if (incMd5) {
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].md5 && existing[i].md5 === incMd5) {
        try { incoming.setTrashed(true); } catch (e) {}
        return { action: 'DUP', masterId: existing[i].id, currentName: existing[i].name,
                 note: '內容與現有「' + existing[i].name + '」完全相同(MD5一致) → 已丟垃圾桶，未重複建檔' };
      }
    }
  }

  // 2. 全新文件
  if (existing.length === 0) {
    _v2MoveInto(incoming, target);
    try { incoming.setName(finalName); } catch (e) {}
    return { action: 'NEW', masterId: incoming.getId(), currentName: finalName, note: '無同名版本，當全新文件歸位' };
  }

  // 3. 版本衝突：最新的現有檔當主檔
  existing.sort(function (a, b) { return b.date - a.date; });
  var master = existing[0];

  if (incDate > master.date) {
    // 進來的比較新 → 舊版全部歸檔，新版上位
    var oldver = _v2EnsureOldver(target);
    existing.forEach(function (ev) {
      try { ev.file.setName(_v2ArchiveName(ev.name, ev.date)); } catch (e) {}
      _v2MoveInto(ev.file, oldver);
    });
    _v2MoveInto(incoming, target);
    try { incoming.setName(finalName); } catch (e) {}
    return { action: 'UPDATED', masterId: incoming.getId(), oldMasterId: master.id, currentName: finalName,
             note: '偵測到新版(' + incDate + ' > ' + master.date + ') → 舊版移入「' + INBOX_V2_OLDVER_SUB + '」，捷徑改指向新版' };
  } else {
    // 進來的較舊/相同 → 存為舊版，主檔不動
    var oldver2 = _v2EnsureOldver(target);
    try { incoming.setName(_v2ArchiveName(finalName, incDate)); } catch (e) {}
    _v2MoveInto(incoming, oldver2);
    return { action: 'OLDER', masterId: master.id, currentName: master.name,
             note: '日期(' + incDate + ')不新於現有版本(' + master.date + ') → 存入「' + INBOX_V2_OLDVER_SUB + '」，主檔維持不變' };
  }
}

// ═══════════════════════════════════════════════════════════════
// C. 主流程（覆蓋模組⑰ 的 processInboxFolder）
// ═══════════════════════════════════════════════════════════════

function processInboxFolder() {
  Logger.log('═══ 📥 智慧收件匣 v5.5（含版本管理）開始 ═══');
  var t0 = Date.now();

  var root    = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var inbox   = _inboxEnsureFolder(root, INBOX_FOLDER_NAME);
  var pending = _inboxEnsureFolder(inbox, INBOX_PENDING_NAME);

  var files = [], it = inbox.getFiles();
  while (it.hasNext()) files.push(it.next());
  Logger.log('收件匣找到 ' + files.length + ' 個待處理檔');

  if (files.length === 0) {
    SpreadsheetApp.getActiveSpreadsheet().toast('收件匣空的', '📥', 4);
    _inboxPurgeOldLogs();
    return;
  }

  var cNew = 0, cUpd = 0, cDup = 0, cOld = 0, cPend = 0, cFail = 0;
  var logRows = [];

  files.forEach(function (f) {
    var name = f.getName(), mime = f.getMimeType(), id = f.getId();
    try {
      var rule = _inboxClassify(name, mime);
      if (!rule) {
        _inboxMove(f, inbox, pending);
        logRows.push(_inboxLogRow(new Date(), name, id, '(根)',
          INBOX_FOLDER_NAME + '/' + INBOX_PENDING_NAME,
          '❓ 待人工分類', '檔名/關鍵字都認不出（可補 KEYWORD_PRODUCT_MAP 後跑 reclassifyPendingFolder）', '待分類'));
        cPend++; return;
      }
      var target = _inboxV2Resolve(rule);
      if (!target) {
        _inboxMove(f, inbox, pending);
        logRows.push(_inboxLogRow(new Date(), name, id, '(根)',
          INBOX_FOLDER_NAME + '/' + INBOX_PENDING_NAME,
          '❓ 找不到目的', '規則=' + rule.category + ' 但 ' + rule.targetPath + ' 不存在', '待分類'));
        cPend++; return;
      }

      // 預先算標準檔名
      var finalName = name;
      if (rule.autoRename && rule.products && rule.products.length)
        finalName = _inboxV2StandardName(name, rule.products[0]);

      // 版本判斷 + 歸位
      var vc = _placeWithVersionControl(f, target, finalName, rule);
      var masterId = vc.masterId, currentName = vc.currentName;

      // 建/修捷徑（DUP/NEW/UPDATED/OLDER 都確保捷徑指向現行主檔）
      var linked = [];
      if (rule.products && rule.products.length) {
        var subName = (rule.category.indexOf('簡報') >= 0) ? '簡報' : INBOX_V2_DM_SUB;
        var linkList = (rule.category.indexOf('簡報(品項專屬)') >= 0) ? rule.products.slice(1) : rule.products;
        linkList.forEach(function (prod) {
          var df = _inboxV2ResolveProductFolder(INBOX_V2_AXIS8, prod, subName);
          if (df) { _v2SyncShortcut(df, vc.oldMasterId || null, masterId, currentName); linked.push(_inboxV2ShortName(prod)); }
          else Logger.log('  ⚠️ 找不到品項軸資料夾：' + prod + '/' + subName);
        });
      }

      var statusMap = { DUP: '♻️ 重複略過', NEW: '✅ 新增', UPDATED: '⬆️ 更新版本', OLDER: '📥 存為舊版' };
      var detail = rule.reason +
        (currentName !== name ? '｜✏️ ' + name + ' → ' + currentName : '') +
        '｜🧬 ' + vc.note +
        (linked.length ? '｜🔗 捷徑→' + linked.join('/') : '');
      logRows.push(_inboxLogRow(new Date(), currentName, masterId, '(根)',
        vc.action === 'DUP' ? '🗑️垃圾桶' : (vc.action === 'OLDER' ? rule.targetPath + '/' + INBOX_V2_OLDVER_SUB : rule.targetPath),
        rule.category, detail, statusMap[vc.action] || vc.action));

      if (vc.action === 'NEW') cNew++;
      else if (vc.action === 'UPDATED') cUpd++;
      else if (vc.action === 'DUP') cDup++;
      else if (vc.action === 'OLDER') cOld++;
      Logger.log('  ' + (statusMap[vc.action] || vc.action) + ' ' + currentName + ' [' + rule.category + ']');
    } catch (e) {
      logRows.push(_inboxLogRow(new Date(), name, id, '(根)', '(失敗)', '❌ 錯誤', String(e).substring(0, 150), '❌ 失敗'));
      cFail++; Logger.log('  ❌ ' + name + ': ' + e);
    }
    Utilities.sleep(300);
  });

  _inboxWriteLog(logRows);
  _inboxPurgeOldLogs();

  var sec = ((Date.now() - t0) / 1000).toFixed(1);
  Logger.log('═══ 完成 新=' + cNew + ' 更新=' + cUpd + ' 重複=' + cDup + ' 舊版=' + cOld + ' 待=' + cPend + ' 失=' + cFail + ' / ' + sec + 's ═══');
  SpreadsheetApp.getActiveSpreadsheet().toast(
    '新 ' + cNew + ' ⬆️ ' + cUpd + ' ♻️ ' + cDup + ' 📥 ' + cOld + ' ❓ ' + cPend + ' ❌ ' + cFail, '📥 收件匣 v5.5', 9);
}

// ═══════════════════════════════════════════════════════════════
// D. Preview（覆蓋模組⑰）— 含版本預測
// ═══════════════════════════════════════════════════════════════

function previewInboxFolder() {
  Logger.log('═══ [Preview] 📥 智慧收件匣 v5.5 ═══');
  var root  = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var inbox = _inboxEnsureFolder(root, INBOX_FOLDER_NAME);
  var it = inbox.getFiles(), n = 0;
  while (it.hasNext()) {
    var f = it.next(), name = f.getName();
    var rule = _inboxClassify(name, f.getMimeType());
    n++;
    if (!rule) { Logger.log('  ' + name + ' → ❓ 待人工分類'); continue; }
    var target = _inboxV2Resolve(rule);
    var newName = (rule.autoRename && rule.products && rule.products.length)
                  ? _inboxV2StandardName(name, rule.products[0]) : name;

    var verdict = '(找不到目的資料夾)';
    if (target) {
      var key = _docIdentityKey(newName);
      var existing = _scanFolderVersions(target, key);
      var incMd5 = _fileMd5(f.getId()), incDate = _docDateScore(newName, f);
      if (existing.length === 0) verdict = '✅ 新增';
      else {
        var dup = incMd5 && existing.some(function (e) { return e.md5 === incMd5; });
        existing.sort(function (a, b) { return b.date - a.date; });
        if (dup) verdict = '♻️ 內容重複，會丟垃圾桶';
        else if (incDate > existing[0].date) verdict = '⬆️ 判為新版，舊版「' + existing[0].name + '」會存進 ' + INBOX_V2_OLDVER_SUB;
        else verdict = '📥 判為舊版，會存進 ' + INBOX_V2_OLDVER_SUB + '（主檔維持「' + existing[0].name + '」）';
      }
    }
    Logger.log('  ' + name +
      (newName !== name ? '\n    ✏️ 改名 → ' + newName : '') +
      '\n    📁 ' + rule.targetPath + '  [' + rule.category + ']' +
      '\n    🧬 ' + verdict +
      (rule.products && rule.products.length ? '\n    🔗 捷徑 → ' + rule.products.map(_inboxV2ShortName).join(' / ') : ''));
  }
  Logger.log('共 ' + n + ' 個檔（以上僅預覽，未動任何檔案）');
  SpreadsheetApp.getActiveSpreadsheet().toast('共 ' + n + ' 個檔，詳見 Logger', '📥 Preview v5.5', 6);
}

// ═══════════════════════════════════════════════════════════════
// E. 待人工分類重掃（v5.4）
// ═══════════════════════════════════════════════════════════════

function reclassifyPendingFolder() {
  var root    = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var inbox   = _inboxEnsureFolder(root, INBOX_FOLDER_NAME);
  var pending = _inboxEnsureFolder(inbox, INBOX_PENDING_NAME);
  var back = 0, still = 0, files = [], it = pending.getFiles();
  while (it.hasNext()) files.push(it.next());
  files.forEach(function (f) {
    if (_inboxClassify(f.getName(), f.getMimeType())) { _inboxMove(f, pending, inbox); back++; }
    else still++;
  });
  Logger.log('重掃待分類：可認得 ' + back + '，仍不認得 ' + still);
  if (back > 0) processInboxFolder();
  else SpreadsheetApp.getActiveSpreadsheet().toast('待分類 ' + still + ' 個仍認不出，請補 KEYWORD_PRODUCT_MAP', '♻️', 8);
}

// ═══════════════════════════════════════════════════════════════
// F. 稽核工具：掃現有母檔資料夾，列出重複檔 + 多版本群組
// ═══════════════════════════════════════════════════════════════

/**
 * auditDuplicatesAndVersions()
 * 不必等新檔。直接掃 AUDIT_FOLDERS 底下每個子資料夾，
 * 依「文件身分」分群，標出：🔴內容重複(MD5同) / 🟡多版本 / 🟢單一。
 * 結果寫入「🔎 重複與版本稽核」分頁。
 */
function auditDuplicatesAndVersions() { return _auditDuplicatesCore(false); }

function _auditDuplicatesCore(silent) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(AUDIT_SHEET);
  if (ws) ws.clear(); else ws = ss.insertSheet(AUDIT_SHEET);

  ws.getRange('A1').setValue('稽核時間：' + new Date().toLocaleString('zh-TW'))
    .setFontWeight('bold').setFontSize(11);
  var headers = ['資料夾', '文件身分(群組)', '檔案數', '狀態', '檔案清單（含日期/大小）'];
  ws.getRange(2, 1, 1, headers.length).setValues([headers])
    .setBackground('#1F3864').setFontColor('white').setFontWeight('bold');
  ws.setFrozenRows(2);

  var rows = [];
  var totDup = 0, totVer = 0, totGrp = 0;

  AUDIT_FOLDERS.forEach(function (basePath) {
    var base = null;
    try { base = _getFolderByPath(basePath); } catch (e) {}
    if (!base) { rows.push([basePath, '(找不到)', '', '❌', '']); return; }

    var subs = base.getFolders();
    while (subs.hasNext()) {
      var sub = subs.next();
      var subName = sub.getName();
      if (subName === INBOX_V2_OLDVER_SUB) continue;

      // 收集該子夾內實體檔（略過捷徑與 _舊版存放）
      var groups = {};  // identity → [ {name,md5,date} ]
      var fit = sub.getFiles();
      while (fit.hasNext()) {
        var f = fit.next();
        if (f.getMimeType() === 'application/vnd.google-apps.shortcut') continue;
        var key = _docIdentityKey(f.getName());
        if (!groups[key]) groups[key] = [];
        groups[key].push({ name: f.getName(), md5: _fileMd5(f.getId()), date: _docDateScore(f.getName(), f), size: f.getSize() });
      }

      Object.keys(groups).forEach(function (key) {
        var g = groups[key];
        if (g.length <= 1) return;  // 只列有 >1 檔的群組（真正需要看的）
        totGrp++;
        // 判斷是否有 MD5 完全相同
        var md5map = {}, hasDup = false;
        g.forEach(function (x) { if (x.md5) { if (md5map[x.md5]) hasDup = true; else md5map[x.md5] = 1; } });
        var status = hasDup ? '🔴 內容重複(可刪)' : '🟡 多版本(可留新刪舊)';
        if (hasDup) totDup++; else totVer++;
        g.sort(function (a, b) { return b.date - a.date; });
        var listStr = g.map(function (x, i) {
          return (i === 0 ? '★最新 ' : '     ') + x.name + '  [' + (x.date || '?') + ', ' + (x.size / 1024).toFixed(0) + 'KB]';
        }).join('\n');
        rows.push([basePath + '/' + subName, key, g.length, status, listStr]);
      });
    }
  });

  if (rows.length > 0) {
    ws.getRange(3, 1, rows.length, headers.length).setValues(rows);
    for (var r = 0; r < rows.length; r++) {
      var bg = rows[r][3].indexOf('🔴') !== -1 ? '#FFEBEE' : rows[r][3].indexOf('🟡') !== -1 ? '#FFF9C4' : '#FFFFFF';
      ws.getRange(r + 3, 4).setBackground(bg);
      ws.setRowHeight(r + 3, Math.min(120, 18 + rows[r][2] * 16));
    }
  }
  ws.setColumnWidth(1, 240); ws.setColumnWidth(2, 220); ws.setColumnWidth(3, 60);
  ws.setColumnWidth(4, 150); ws.setColumnWidth(5, 460);
  SpreadsheetApp.flush();

  var summary =
    '重複與版本稽核完成！\n\n' +
    '🔴 內容重複群組：' + totDup + ' 組（同內容多份，可刪多餘）\n' +
    '🟡 多版本群組：' + totVer + ' 組（同文件不同版本，可留新刪舊）\n' +
    '共 ' + totGrp + ' 組需要看\n\n' +
    '詳見「' + AUDIT_SHEET + '」分頁。\n' +
    '（此工具只列出、不刪改任何檔案）';
  if (silent) Logger.log(summary);
  else Browser.msgBox(summary);
  return { dup: totDup, ver: totVer, grp: totGrp };
}

// ═══════════════════════════════════════════════════════════════
// G. 註冊控制面板
// ═══════════════════════════════════════════════════════════════

CONTROL_PANEL_ITEMS.push(
  { icon:'♻️', cat:'收件匣', name:'補關鍵字後重掃待分類', fn:'reclassifyPendingFolder',
    desc:'把 ❓ 待人工分類 裡「現在認得出」的檔案自動歸位（先補 KEYWORD_PRODUCT_MAP 再按）' },
  { icon:'🔎', cat:'收件匣', name:'稽核重複 / 多版本檔',   fn:'auditDuplicatesAndVersions',
    desc:'掃現有母檔資料夾，列出內容重複與多版本群組（只列不刪），結果寫入 🔎 重複與版本稽核 分頁' }
);

// ═══════════════════════ v5.5 結束 ═══════════════════════════════


// ═══════════════════════════════════════════════════════════════
// ㉓ 📅 每週自動維護 + 🩺 按鈕健檢 + 🐛 修補 — v5.6（2026-07-02）
// ───────────────────────────────────────────────────────────────
// 【貼法】貼在同一個腳本檔的「最後面」（v5.5 之後）。務必是整份腳本的
//        最末段——本檔會「重新定義」三個既有函式來修 bug，靠檔尾位置勝出。
//
// 【本版內容】
//   一、每週自動維護 weeklyMaintenance()
//       比每日同步更完整：收件匣+版本管理 → 每日同步全套 → 完整結構重掃
//       → 重複/版本稽核 → 更新儀表板。預設每週一 04:00 自動跑。
//   二、修 3 個 bug：
//       1. onEditDispatch    改名成「詳細控制台」後勾選鈕失效 → 兩個名字都認
//       2. _execStart/_execEnd 巢狀執行寫錯行 → 改用 token 精準定位
//       3.（v5.5 已配合拆出 _auditDuplicatesCore，稽核可在觸發器裡安靜跑）
//   三、按鈕健檢 checkAllButtons()
//       逐一驗證每顆按鈕對應的函式是否真的存在、有無重複註冊、
//       觸發器與關鍵分頁是否就緒，結果寫入「🩺 按鈕健檢」分頁。
// ═══════════════════════════════════════════════════════════════

var WEEKLY_LOG_SHEET   = '📅 每週維護日誌';
var WEEKLY_MAX_ROWS    = 300;
var BUTTON_CHECK_SHEET = '🩺 按鈕健檢';

// ═══════════════════════════════════════════════════════════════
// 一、每週自動維護
// ═══════════════════════════════════════════════════════════════

/**
 * weeklyMaintenance()
 * 每週跑一次的深度維護。可手動按，也可由觸發器自動跑。
 * 全程用 toast（不用 Browser.msgBox），確保在無 UI 的觸發器環境也能跑完。
 */
function weeklyMaintenance() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var t0 = Date.now();
  var runId = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMdd_HHmmss');
  Logger.log('═══ 📅 每週維護 ' + runId + ' 開始 ═══');

  var prevFlag = _AUTOSYNC_IN_PROGRESS;
  _AUTOSYNC_IN_PROGRESS = true;   // 讓子函式以「非互動」模式運作（throw 而非跳窗）

  var results = [];
  function step(name, fn) {
    var s = Date.now(), ok = true, msg = '';
    try { fn(); }
    catch (e) {
      // Browser.msgBox 之類的 UI 呼叫在觸發器會丟例外，但實際工作多半已完成
      var es = String(e);
      if (es.indexOf('Browser') >= 0 || es.indexOf('getUi') >= 0 || es.indexOf('對話') >= 0) {
        msg = '（工作已完成，略過彈窗）';
      } else { ok = false; msg = es.substring(0, 140); }
    }
    var sec = ((Date.now() - s) / 1000).toFixed(1);
    results.push([name, ok ? '✅ 完成' : '❌ 失敗', sec, msg]);
    Logger.log('  ' + (ok ? '✅' : '❌') + ' ' + name + ' ' + sec + 's ' + msg);
    ss.toast(name + ' ' + (ok ? '✅' : '❌'), '📅 每週維護', 5);
    Utilities.sleep(800);
  }

  // 1. 收件匣分類 + 版本管理（新檔比對/新舊版/改名/建捷徑）
  step('📥 收件匣分類＋版本管理', function () {
    if (typeof processInboxFolder === 'function') processInboxFolder();
  });
  // 2. 每日同步全套（同意書/產品DM/院所DM/簡報/結構Lite…）
  step('📈 每日同步全套', function () {
    if (typeof autoSyncDaily === 'function') autoSyncDaily();
  });
  // 3. 完整結構重掃（含檔案數，重建 alias→ID 索引）
  step('📁 完整結構重掃', function () {
    if (typeof scanFolderStructure === 'function') scanFolderStructure();
  });
  // 4. 重複 / 多版本稽核（安靜模式，不跳窗）
  step('🔎 重複與版本稽核', function () {
    if (typeof _auditDuplicatesCore === 'function') _auditDuplicatesCore(true);
    else if (typeof auditDuplicatesAndVersions === 'function') auditDuplicatesAndVersions();
  });
  // 5. 更新儀表板（refreshDashboard 結尾有彈窗，觸發器會被 step 的 catch 吃掉）
  step('📊 更新儀表板', function () {
    if (typeof refreshDashboard === 'function') refreshDashboard();
  });

  _AUTOSYNC_IN_PROGRESS = prevFlag;

  var totalSec = ((Date.now() - t0) / 1000).toFixed(1);
  var okN   = results.filter(function (r) { return r[1].indexOf('完成') >= 0; }).length;
  var failN = results.length - okN;
  _weeklyWriteLog(runId, results, totalSec);
  Logger.log('═══ 每週維護完成 OK=' + okN + ' FAIL=' + failN + ' / ' + totalSec + 's ═══');
  ss.toast('OK ' + okN + ' / FAIL ' + failN + ' / ' + totalSec + 's', '📅 每週維護完成', 8);
}

function _weeklyWriteLog(runId, results, totalSec) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(WEEKLY_LOG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(WEEKLY_LOG_SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['執行批次', '步驟', '狀態', '耗時(秒)', '備註']])
      .setFontWeight('bold').setBackground('#1F3864').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 150); sh.setColumnWidth(2, 200); sh.setColumnWidth(3, 90);
    sh.setColumnWidth(4, 80);  sh.setColumnWidth(5, 360);
  }
  var rows = [[runId, '── 本次總計 ──',
    'OK:' + results.filter(function (r) { return r[1].indexOf('完成') >= 0; }).length +
    ' FAIL:' + results.filter(function (r) { return r[1].indexOf('失敗') >= 0; }).length,
    totalSec, '']];
  results.forEach(function (r) { rows.push([runId, r[0], r[1], r[2], r[3]]); });
  sh.insertRowsAfter(1, rows.length);
  sh.getRange(2, 1, rows.length, 5).setValues(rows);
  var total = sh.getLastRow();
  if (total > WEEKLY_MAX_ROWS + 1) sh.deleteRows(WEEKLY_MAX_ROWS + 2, total - WEEKLY_MAX_ROWS - 1);
}

/** 安裝每週一 04:00 自動維護觸發器（先清舊的同名觸發器） */
function installWeeklyMaintenanceTrigger() {
  var removed = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'weeklyMaintenance') { ScriptApp.deleteTrigger(t); removed++; }
  });
  ScriptApp.newTrigger('weeklyMaintenance')
    .timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).create();
  SpreadsheetApp.getActiveSpreadsheet().toast(
    '✅ 已安裝每週一 04:00 維護觸發器（清除 ' + removed + ' 個舊的）', '📅', 8);
  Logger.log('✅ 已安裝每週維護觸發器');
}

/** 停用每週維護觸發器 */
function uninstallWeeklyMaintenanceTrigger() {
  var removed = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'weeklyMaintenance') { ScriptApp.deleteTrigger(t); removed++; }
  });
  SpreadsheetApp.getActiveSpreadsheet().toast('已停用 ' + removed + ' 個每週維護觸發器', '📅', 6);
}

// ═══════════════════════════════════════════════════════════════
// 二、Bug 修補（重新定義既有函式，靠檔尾位置勝出）
// ═══════════════════════════════════════════════════════════════

/**
 * 【修 1】onEditDispatch — 控制台勾選分派器
 * 原版只認「🎛️ 控制台」，改名成「🎛️ 詳細控制台」後就失效。
 * 這裡兩個名字都接受。
 */
function onEditDispatch(e) {
  try {
    if (!e || !e.range) return;
    var range = e.range, sheet = range.getSheet(), nm = sheet.getName();
    if (nm !== '🎛️ 控制台' && nm !== '🎛️ 詳細控制台') return;
    if (range.getColumn() !== 1 || range.getNumRows() !== 1 || range.getNumColumns() !== 1) return;
    if (range.getValue() !== true) return;

    var row = range.getRow();
    var fnName = String(sheet.getRange(row, 6).getValue() || '').trim();
    range.setValue(false);
    SpreadsheetApp.flush();
    if (!fnName) return;
    try { eval(fnName + '()'); }
    catch (ex) {
      SpreadsheetApp.getUi().alert('❌ 執行失敗\n\n函式:' + fnName + '\n錯誤:' + ex.toString());
    }
  } catch (err) { Logger.log('onEditDispatch error: ' + err); }
}

/**
 * 【修 2】_execStart / _execEnd — 執行歷史紀錄
 * 原版 _execEnd 寫死第 5 列，巢狀執行（autoSyncDaily 內含多個被包裝的子函式）
 * 會互相覆蓋。改用 token 寫到隱藏第 6 欄，結束時掃 token 精準定位那一列。
 */
function _execStart(name) {
  var sh = _execEnsureSheet();
  var now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
  var token = Utilities.getUuid();
  sh.insertRowAfter(4);                    // 表頭在第 4 列，內容從第 5 列起
  sh.getRange(5, 1, 1, 6).setValues([[now, name, '🔄 執行中', '', '', token]]);
  sh.getRange(5, 3).setBackground('#FFF59D');
  try { sh.hideColumns(6); } catch (e) {}
  _execUpdateStatusBar(sh, '🔄 執行中:' + name, now);
  _execTrim(sh);
  return token;
}

function _execEnd(token, status, sec, detail) {
  var sh = _execEnsureSheet();
  try {
    var last = sh.getLastRow();
    if (last < 5 || !token) return;
    var col6 = sh.getRange(5, 6, last - 4, 1).getValues();
    var target = -1;
    for (var i = 0; i < col6.length; i++) {
      if (String(col6[i][0]) === String(token)) { target = 5 + i; break; }
    }
    if (target < 0) return;
    sh.getRange(target, 3).setValue(status);
    sh.getRange(target, 4).setValue(sec);
    sh.getRange(target, 5).setValue(detail || '');
    var color = status.indexOf('完成') >= 0 ? '#C8E6C9'
              : status.indexOf('失敗') >= 0 ? '#FFCDD2' : '#FFF59D';
    sh.getRange(target, 3).setBackground(color);
    var now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
    _execUpdateStatusBar(sh, status + ':' + sh.getRange(target, 2).getValue() + ' (' + sec + 's)', now);
  } catch (e) { Logger.log('_execEnd fail: ' + e); }
}

// ═══════════════════════════════════════════════════════════════
// 三、按鈕健檢
// ═══════════════════════════════════════════════════════════════

/**
 * checkAllButtons()
 * 逐一檢查控制面板每顆按鈕：
 *   • 對應函式是否真的存在（抓到打錯字/漏定義的死鈕）
 *   • 是否重複註冊
 *   • 觸發器（每日/每週/勾選分派）是否就緒
 *   • 關鍵分頁是否存在
 * 結果寫入「🩺 按鈕健檢」分頁，並跳出摘要。
 */
function checkAllButtons() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(BUTTON_CHECK_SHEET);
  if (ws) ws.clear(); else ws = ss.insertSheet(BUTTON_CHECK_SHEET);

  ws.getRange('A1').setValue('按鈕健檢時間：' + new Date().toLocaleString('zh-TW'))
    .setFontWeight('bold').setFontSize(11);
  var headers = ['分類', '按鈕名稱', '對應函式', '結果', '說明'];
  ws.getRange(2, 1, 1, headers.length).setValues([headers])
    .setBackground('#1F3864').setFontColor('white').setFontWeight('bold');
  ws.setFrozenRows(2);

  var rows = [];
  var okN = 0, deadN = 0;
  var seen = {};   // fn → 次數

  (CONTROL_PANEL_ITEMS || []).forEach(function (it) {
    seen[it.fn] = (seen[it.fn] || 0) + 1;
    var fn = null;
    try { fn = eval(it.fn); } catch (e) {}
    var isFn = (typeof fn === 'function');
    if (isFn) okN++; else deadN++;
    rows.push([it.cat, it.name, it.fn,
      isFn ? '✅ 正常' : '❌ 死鈕(函式不存在)',
      isFn ? '' : '按了會報「函式不存在」，請檢查是否漏貼對應模組']);
  });

  // 重複註冊
  var dupRows = [];
  Object.keys(seen).forEach(function (k) {
    if (seen[k] > 1) dupRows.push(['(重複註冊)', k + ' 出現 ' + seen[k] + ' 次', k, '⚠️ 重複', '面板會出現多顆一樣的按鈕，可清掉多餘註冊']);
  });

  // 觸發器狀態
  var trg = {};
  ScriptApp.getProjectTriggers().forEach(function (t) {
    trg[t.getHandlerFunction()] = (trg[t.getHandlerFunction()] || 0) + 1;
  });
  var trgChecks = [
    ['onEditDispatch',              '控制台勾選鈕'],
    ['autoSyncDaily',               '每日 03:00 自動同步'],
    ['weeklyMaintenance',           '每週一 04:00 深度維護']
  ];
  var trgRows = [];
  trgChecks.forEach(function (c) {
    var n = trg[c[0]] || 0;
    trgRows.push(['(觸發器)', c[1], c[0],
      n > 0 ? '✅ 已安裝(' + n + ')' : '⚪ 未安裝',
      n > 0 ? '' : (c[0] === 'onEditDispatch'
        ? '勾選控制台方框不會反應，請執行 installControlPanelTrigger'
        : c[0] === 'autoSyncDaily'
        ? '不會每天自動跑，請按「安裝每日 03:00 觸發」'
        : '不會每週自動跑，請按「安裝每週維護觸發」')]);
  });

  // 關鍵分頁
  var mustSheets = ['🎯 快速面板', '🗂️ 最近 30 天搬移紀錄', '📈 自動同步日誌', '🕐 執行歷史'];
  var shtRows = [];
  mustSheets.forEach(function (nm) {
    var ex = !!(ss.getSheetByName(nm) || (nm === '🎛️ 詳細控制台' && ss.getSheetByName('🎛️ 控制台')));
    shtRows.push(['(分頁)', nm, '—', ex ? '✅ 存在' : '⚪ 尚未建立', ex ? '' : '執行對應建立函式後會自動出現']);
  });

  var all = rows.concat(dupRows).concat(trgRows).concat(shtRows);
  if (all.length > 0) {
    ws.getRange(3, 1, all.length, headers.length).setValues(all);
    for (var r = 0; r < all.length; r++) {
      var res = all[r][3];
      var bg = res.indexOf('✅') !== -1 ? '#E8F5E9'
             : res.indexOf('❌') !== -1 ? '#FFEBEE'
             : res.indexOf('⚠️') !== -1 ? '#FFF9C4' : '#F0F0F0';
      ws.getRange(r + 3, 4).setBackground(bg);
    }
  }
  ws.setColumnWidth(1, 150); ws.setColumnWidth(2, 260); ws.setColumnWidth(3, 240);
  ws.setColumnWidth(4, 130); ws.setColumnWidth(5, 380);
  SpreadsheetApp.flush();

  Browser.msgBox(
    '🩺 按鈕健檢完成！\n\n' +
    '按鈕總數：' + (rows.length) + '\n' +
    '✅ 正常：' + okN + '\n' +
    '❌ 死鈕：' + deadN + (deadN > 0 ? '（請看分頁，多半是某模組沒貼到）' : '') + '\n' +
    '⚠️ 重複註冊：' + dupRows.length + '\n\n' +
    '觸發器與關鍵分頁狀態一併列在「' + BUTTON_CHECK_SHEET + '」分頁。'
  );
}

// ═══════════════════════════════════════════════════════════════
// 四、註冊控制面板
// ═══════════════════════════════════════════════════════════════

CONTROL_PANEL_ITEMS.push(
  { icon:'📅', cat:'自動同步', name:'⭐ 立即執行每週深度維護', fn:'weeklyMaintenance',
    desc:'手動跑一次：收件匣+版本管理 → 每日同步 → 完整結構重掃 → 重複稽核 → 儀表板' },
  { icon:'🗓️', cat:'自動同步', name:'安裝每週一 04:00 維護',   fn:'installWeeklyMaintenanceTrigger',
    desc:'安裝每週深度維護觸發器（比每日同步多跑完整重掃＋重複稽核）' },
  { icon:'⏹️', cat:'自動同步', name:'停用每週維護觸發',         fn:'uninstallWeeklyMaintenanceTrigger',
    desc:'移除所有 weeklyMaintenance 觸發器' },
  { icon:'🩺', cat:'診斷 / 初始化', name:'⭐ 按鈕健檢（驗證所有按鈕）', fn:'checkAllButtons',
    desc:'檢查每顆按鈕的函式是否存在、有無重複、觸發器與分頁是否就緒，結果寫入 🩺 按鈕健檢 分頁' }
);

// ═══════════════════════════════════════════════════════════════
// 五、把新功能放進上方「🎯 工具」選單最外層
//     （重新定義 onOpen，靠檔尾位置勝出；重整後保留原結構）
// ═══════════════════════════════════════════════════════════════

function onOpen() {
  var ui   = SpreadsheetApp.getUi();
  var menu = ui.createMenu('🎯 工具');

  // ⭐ 最上層 — 日常常用
  menu.addItem('📥 處理新檔 + 全部同步', 'quickRunAll');
  menu.addItem('📋 看日誌(昨夜結果)',    'quickCheckLogs');
  menu.addItem('🩺 30 秒快速診斷',         'quickDiagnose');
  menu.addItem('🩺 按鈕健檢(驗證所有按鈕)', 'checkAllButtons');
  menu.addSeparator();

  // ⏰ 自動化
  menu.addItem('⏰ 安裝每日 03:00 自動觸發', 'quickInstallTrigger');
  menu.addItem('🗓️ 立即執行每週深度維護',   'weeklyMaintenance');
  menu.addItem('📅 安裝每週一 04:00 維護',   'installWeeklyMaintenanceTrigger');
  menu.addItem('👀 收件匣 Preview',          'previewInboxFolder');
  menu.addSeparator();

  // ⚙️ 全部功能（按分類收到子選單）
  var advanced = ui.createMenu('⚙️ 全部功能(進階)');
  var catOrder = [];
  var byCat    = {};
  for (var i = 0; i < CONTROL_PANEL_ITEMS.length; i++) {
    var it = CONTROL_PANEL_ITEMS[i];
    if (!byCat[it.cat]) { byCat[it.cat] = []; catOrder.push(it.cat); }
    byCat[it.cat].push(it);
  }
  for (var c = 0; c < catOrder.length; c++) {
    var cat  = catOrder[c];
    var sub  = ui.createMenu(_catIcon(cat) + ' ' + cat);
    var list = byCat[cat];
    for (var j = 0; j < list.length; j++) {
      sub.addItem(list[j].icon + ' ' + list[j].name, list[j].fn);
    }
    advanced.addSubMenu(sub);
  }
  menu.addSubMenu(advanced);

  menu.addSeparator();
  menu.addItem('🎛️ 重建快速面板',                      'buildQuickPanel');
  menu.addItem('🎛️ 重建詳細控制台',                    'buildControlPanel');
  menu.addItem('🛠️ 初始化控制台(建立分頁+安裝觸發器)', 'setupControlPanel');
  menu.addToUi();
}

// ═══════════════════════ v5.6 結束 ═══════════════════════════════


// ═══════════════════════════════════════════════════════════════
// ㉔ 選單重整 v5.7 — 直覺三層 + 🧰 進階抽屜（2026-07-02）
// ───────────────────────────────────────────────────────────────
// 重新定義 onOpen（附在最末端，後定義者勝出）：
//   【每天用】4 顆 → 【常用維護】→ 【設定 & 檢查】→ 【🧰 進階（全部功能）】
// 進階抽屜 = 依分類自動收納「所有」CONTROL_PANEL_ITEMS，
//           所以沒有任何功能被拿掉，只是不常用的收進抽屜裡。
// 另外強化 organizeSheets() 的排序，涵蓋目前所有分頁（只重排、不隱藏）。
// ═══════════════════════════════════════════════════════════════

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  var m  = ui.createMenu('🎯 工具');

  // ── 每天用 ──
  m.addItem('📥 處理新檔 + 全部同步', 'quickRunAll');
  m.addItem('📋 看今天結果（日誌）',   'quickCheckLogs');
  m.addItem('🔎 檢查重複 / 新舊版',    'auditDuplicatesAndVersions');
  m.addItem('👀 收件匣預覽（不動任何檔）', 'previewInboxFolder');
  m.addSeparator();

  // ── 常用維護 ──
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

  // ── 設定 & 檢查 ──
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
    .addItem('重建 🎯 快速面板',   'buildQuickPanel')
    .addItem('重建 🎛️ 詳細控制台', 'buildControlPanel')
    .addItem('重建 📖 使用說明',   'buildIntroSheet')
    .addItem('🗂️ 重排分頁順序',    'organizeSheets')
    .addItem('🛠️ 初始化控制台（建分頁+裝勾選觸發器）', 'setupControlPanel');
  m.addSubMenu(rebuild);
  m.addSeparator();

  // ── 🧰 進階（全部功能，依分類自動收納，不遺漏任何按鈕）──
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

/**
 * organizeSheets() v5.7 — 強化排序（只重排、不隱藏）
 * 依「首頁 → 面板 → 日常看的 → 結果/紀錄 → 系統/檢查 → 備份」順序排列，
 * 備份 snapshot 一律推到最後。
 */
function organizeSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var order = [
    // 首頁 / 面板
    '📖 使用說明', '🎯 快速面板', '🎛️ 詳細控制台', '🎛️ 控制台',
    // 日常會看的
    '📊 進度總覽', '🕐 執行歷史', '📅 每週維護日誌', '📈 自動同步日誌',
    '🗂️ 最近 30 天搬移紀錄', '🔎 重複與版本稽核',
    // 各種結果
    '📝 同意書同步結果', '🔍 掃描結果', '🔗 自動掃描結果',
    '📂 客製文宣處理結果', '📋 母檔狀態', '🔗 建捷徑紀錄', '🔍 來源掃描結果',
    // 系統 / 檢查
    '🩺 按鈕健檢', '🔧 系統診斷', '📁 資料夾結構', '📁 資料夾選取',
    '🗂️ 實體驗證', '__預覽_重編操作__', '🗂️ 重編日誌',
    // 試算表資料來源
    '🔗 品項捷徑（180）', '📢 文宣捷徑（58）', '說明'
  ];
  var pos = 1;
  order.forEach(function(name){
    var sh = ss.getSheetByName(name);
    if (sh) { ss.setActiveSheet(sh); ss.moveActiveSheet(pos); pos++; }
  });
  // 備份 snapshot（含 _FullAuto / _Before / _After / _Step / 📸 Snapshot_ / _時間戳）推到最後
  var snapshotPattern = /(_FullAuto_(Before|After)|_Step\d|_Reorg_|_backup_|_\d{8}_\d{3,6}$)/;
  ss.getSheets().forEach(function(sh){
    var nm = sh.getName();
    if (snapshotPattern.test(nm) || /^📸 Snapshot_/.test(nm) || /^📁 .*_\d{6,}/.test(nm)) {
      ss.setActiveSheet(sh);
      ss.moveActiveSheet(ss.getSheets().length);
    }
  });
  ss.toast('分頁已依「首頁→面板→日常→結果→系統→備份」重排', '🗂️', 6);
}

// ═══════════════════════ v5.7 選單重整 結束 ═══════════════════════


// ═══════════════════════════════════════════════════════════════
// ㉕ 💡 檔案建議清單 — 掃任意資料夾，建議該放哪/改什麼名（2026-07-02）
// ───────────────────────────────────────────────────────────────
// Google Drive 沒有「拖檔進來就即時彈窗」的事件，所以改用「建議清單」：
//   ① buildFileSuggestions()   掃 SUGGEST_WATCH_FOLDERS 各資料夾根層的檔案，
//      對每個檔給「建議位置 + 建議新檔名 + 版本判斷 + 信心」，寫入「💡 檔案建議」分頁
//   ② 你檢查那張表（可手動改「建議改名」欄）→ 在最前面勾「採用」
//   ③ applyCheckedSuggestions()  只處理打勾的列：自動歸位 + 改名 + 建捷徑
// 完全沿用收件匣的分類腦與版本管理邏輯（v5.5），只是改成「先建議、勾了才動」。
// ═══════════════════════════════════════════════════════════════

var SUGGEST_SHEET = '💡 檔案建議';

/**
 * 監看清單：這些資料夾「根層」的散落檔案會被列入建議。
 * 想監看更多地方就往下加一行路徑即可（相對根資料夾）。
 */
var SUGGEST_WATCH_FOLDERS = [
  '📥 新檔收件匣',
  '2. 行銷文宣/2.1 產品文宣',
  '0. 母檔管理區'
];

/** 產生建議清單（只讀、不動任何檔案） */
function buildFileSuggestions() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(SUGGEST_SHEET);
  if (ws) ws.clear(); else ws = ss.insertSheet(SUGGEST_SHEET);

  ws.getRange('A1').setValue('產生時間：' + new Date().toLocaleString('zh-TW') +
    '（勾「採用」欄後，執行「✅ 採用打勾的建議」）')
    .setFontWeight('bold').setFontSize(11);
  var headers = ['採用', '檔名', '目前位置', '建議放哪', '建議改名（可手動改）', '版本判斷', '信心', 'FileID'];
  ws.getRange(2, 1, 1, headers.length).setValues([headers])
    .setBackground('#1F3864').setFontColor('white').setFontWeight('bold');
  ws.setFrozenRows(2);

  var rows = [];
  var cntKnown = 0, cntUnknown = 0;

  for (var w = 0; w < SUGGEST_WATCH_FOLDERS.length; w++) {
    var wp = SUGGEST_WATCH_FOLDERS[w];
    var folder = null;
    try { folder = _getFolderByPath(wp); } catch (e) {}
    if (!folder) continue;

    var it = folder.getFiles();
    while (it.hasNext()) {
      var f = it.next();
      if (f.getMimeType() === 'application/vnd.google-apps.shortcut') continue;
      var name = f.getName();
      var rule = _inboxClassify(name, f.getMimeType());

      var target = null, targetPath = '', newName = name, verdict = '—', conf = '';
      if (!rule) {
        conf = '低（無法判斷，請人工）';
        targetPath = '❓ 認不出，請看檔名或補關鍵字';
        cntUnknown++;
      } else {
        target = _inboxV2Resolve(rule);
        targetPath = target ? rule.targetPath + '（' + rule.category + '）'
                            : '❓ ' + rule.targetPath + ' 不存在';
        if (rule.autoRename && rule.products && rule.products.length)
          newName = _inboxV2StandardName(name, rule.products[0]);
        verdict = _suggestVerdict(target, newName, f);
        conf = (rule.products && rule.products.length) ? '高' : '高（依檔名關鍵字）';
        cntKnown++;
      }

      rows.push([false, name, wp, targetPath, newName, verdict, conf, f.getId()]);
    }
  }

  if (rows.length > 0) {
    ws.getRange(3, 1, rows.length, headers.length).setValues(rows);
    ws.getRange(3, 1, rows.length, 1).insertCheckboxes();
    for (var r = 0; r < rows.length; r++) {
      var cf = rows[r][6];
      var bg = cf.indexOf('低') !== -1 ? '#FFF9C4' : '#E8F5E9';
      ws.getRange(r + 3, 7).setBackground(bg);
      ws.setRowHeight(r + 3, 26);
    }
  }
  [55, 240, 200, 300, 280, 200, 150, 220].forEach(function(px, i){ ws.setColumnWidth(i + 1, px); });
  ws.hideColumns(8);
  SpreadsheetApp.flush();

  Browser.msgBox(
    '💡 檔案建議產生完成！\n\n' +
    '共 ' + rows.length + ' 個檔（' + cntKnown + ' 個有明確建議、' + cntUnknown + ' 個需人工）\n\n' +
    '請到「' + SUGGEST_SHEET + '」分頁：\n' +
    '1. 看「建議放哪／建議改名」（改名那格可自己改）\n' +
    '2. 在最前面「採用」欄打勾\n' +
    '3. 執行「✅ 採用打勾的建議」，勾的檔就自動歸位＋改名＋建捷徑'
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

/** 採用打勾的建議：只處理「採用」欄打勾的列 */
function applyCheckedSuggestions() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ws = ss.getSheetByName(SUGGEST_SHEET);
  if (!ws || ws.getLastRow() < 3) { Browser.msgBox('請先執行「💡 產生檔案建議清單」'); return; }

  var last = ws.getLastRow();
  var data = ws.getRange(3, 1, last - 2, 8).getValues();
  var ok = 0, skip = 0, fail = 0, done = 0;

  for (var i = 0; i < data.length; i++) {
    var row = i + 3;
    var checked = data[i][0] === true;
    var editedName = String(data[i][4] || '').trim();
    var fileId = data[i][7];
    if (!checked) continue;
    if (!fileId) { ws.getRange(row, 6).setValue('❌ 無 FileID'); fail++; continue; }

    try {
      var file = DriveApp.getFileById(fileId);
      var rule = _inboxClassify(file.getName(), file.getMimeType());
      if (!rule) { ws.getRange(row, 6).setValue('❓ 認不出，未套用'); skip++; ws.getRange(row, 1).setValue(false); continue; }
      var target = _inboxV2Resolve(rule);
      if (!target) { ws.getRange(row, 6).setValue('❓ 目的資料夾不存在'); skip++; ws.getRange(row, 1).setValue(false); continue; }

      var finalName = editedName || file.getName();
      var vc = _placeWithVersionControl(file, target, finalName, rule);
      var masterId = vc.masterId, currentName = vc.currentName;

      var linked = [];
      if (rule.products && rule.products.length) {
        var subName = (rule.category.indexOf('簡報') >= 0) ? '簡報' : INBOX_V2_DM_SUB;
        var linkList = (rule.category.indexOf('簡報(品項專屬)') >= 0) ? rule.products.slice(1) : rule.products;
        linkList.forEach(function(prod){
          var df = _inboxV2ResolveProductFolder(INBOX_V2_AXIS8, prod, subName);
          if (df) { _v2SyncShortcut(df, vc.oldMasterId || null, masterId, currentName); linked.push(_inboxV2ShortName(prod)); }
        });
      }

      var map = { DUP:'♻️ 重複略過', NEW:'✅ 已歸位', UPDATED:'⬆️ 已更新版本', OLDER:'📥 存為舊版' };
      ws.getRange(row, 6).setValue((map[vc.action] || vc.action) +
        (currentName !== data[i][1] ? '｜改名→' + currentName : '') +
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
  Browser.msgBox('採用完成！\n\n✅ 已歸位/處理：' + ok + '\n⏭️ 跳過（認不出/無目的）：' + skip + '\n❌ 失敗：' + fail +
    '\n\n結果寫在「' + SUGGEST_SHEET + '」的「版本判斷」欄。');
}

// ── 註冊控制面板 + 選單 ──
CONTROL_PANEL_ITEMS.push(
  { icon:'💡', cat:'檔案建議', name:'產生檔案建議清單', fn:'buildFileSuggestions',
    desc:'掃 SUGGEST_WATCH_FOLDERS 各資料夾，列出每個檔的建議位置/改名/版本判斷（只讀不動）' },
  { icon:'✅', cat:'檔案建議', name:'採用打勾的建議',   fn:'applyCheckedSuggestions',
    desc:'只處理「💡 檔案建議」分頁裡打勾的列：自動歸位＋改名＋建捷徑' }
);

(function _suggestPatchCatIcon() {
  if (typeof _catIcon !== 'function') return;
  var _prev = _catIcon;
  _catIcon = function(cat) { if (cat === '檔案建議') return '💡'; return _prev(cat); };
})();

// 重新定義 onOpen：在「每天用」加入 💡 檔案建議兩顆（後定義者勝出）
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  var m  = ui.createMenu('🎯 工具');

  // ── 每天用 ──
  m.addItem('📥 處理新檔 + 全部同步', 'quickRunAll');
  m.addItem('💡 產生檔案建議清單',   'buildFileSuggestions');
  m.addItem('✅ 採用打勾的建議',      'applyCheckedSuggestions');
  m.addItem('📋 看今天結果（日誌）',   'quickCheckLogs');
  m.addItem('🔎 檢查重複 / 新舊版',    'auditDuplicatesAndVersions');
  m.addItem('👀 收件匣預覽（不動任何檔）', 'previewInboxFolder');
  m.addSeparator();

  // ── 常用維護 ──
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

  // ── 設定 & 檢查 ──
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
    .addItem('重建 🎯 快速面板',   'buildQuickPanel')
    .addItem('重建 🎛️ 詳細控制台', 'buildControlPanel')
    .addItem('重建 📖 使用說明',   'buildIntroSheet')
    .addItem('🗂️ 重排分頁順序',    'organizeSheets')
    .addItem('🛠️ 初始化控制台（建分頁+裝勾選觸發器）', 'setupControlPanel');
  m.addSubMenu(rebuild);
  m.addSeparator();

  // ── 🧰 進階（全部功能）──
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

// ═══════════════════════ ㉕ 檔案建議 結束 ═══════════════════════

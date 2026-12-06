/**
 * 聯絡人備註（例如「已離職」「改到 OO 公司」）— 2026-12-04 新增
 *
 * • 每位同事都可以替任何一張名片加備註；同一個人對同一張名片再寫一次＝更新自己的那則
 * • 備註顯示在名字旁邊（最新的一則），卡片下方列出全部備註＋誰寫的＋日期
 * • 資料存在同一份試算表的「ContactNotes」分頁（第一次用會自動建立），不改原本 Contacts 的欄位
 *
 * LINE：搜尋結果卡片多一個「📝 備註」按鈕 → 輸入備註（或點「已離職」）
 * 電腦版：搜尋結果名字旁顯示備註，多一個「備註」按鈕
 *
 * 安裝：Apps Script 新增指令碼檔，取名 Notes，整份貼上；再照「修改步驟.md」改 4 個小地方。
 */

var NOTES_SHEET = 'ContactNotes';
var NOTE_MAX = 100;
var NOTE_QUICK = ['已離職', '已退休', '換公司了', '電話已失效'];

function notesSheet_() {
  var ss = ss_();
  var sh = ss.getSheetByName(NOTES_SHEET);
  if (!sh) {
    sh = ss.insertSheet(NOTES_SHEET);
    sh.appendRow(['名片代碼', '備註', '寫的人', 'userId', '時間']);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), 5).setNumberFormat('@');
  }
  return sh;
}

/** 名片的代碼：有 id 用 id；沒有就用 Email，再不然用 姓名|公司 */
function noteKey_(r) {
  if (!r) return '';
  if (r.id) return String(r.id);
  if (r.email) return 'e:' + String(r.email).trim().toLowerCase();
  var k = [r.name || r.name_en || '', r.company || ''].join('|');
  return k === '|' ? '' : 'n:' + k;
}

var NOTES_MEMO_ = null;
/** 讀整張備註表一次（同一次執行內重複用）：{ 代碼: [{text, author, userId, time}, ...新到舊] } */
function notesMap_() {
  if (NOTES_MEMO_) return NOTES_MEMO_;
  var map = {};
  var sh = notesSheet_();
  var last = sh.getLastRow();
  if (last >= 2) {
    sh.getRange(2, 1, last - 1, 5).getValues().forEach(function (v) {
      var k = String(v[0] || ''); if (!k || !v[1]) return;
      (map[k] = map[k] || []).push({ text: String(v[1]), author: String(v[2] || ''), userId: String(v[3] || ''), time: String(v[4] || '') });
    });
    Object.keys(map).forEach(function (k) { map[k].sort(function (a, b) { return a.time < b.time ? 1 : -1; }); });
  }
  NOTES_MEMO_ = map;
  return map;
}
function notesOf_(key) { return key ? (notesMap_()[key] || []) : []; }

/** 新增或更新（同一個人寫同一張就覆蓋自己那則）；text 空字串＝刪掉自己那則 */
function saveNote_(key, text, author, userId) {
  if (!key) throw new Error('找不到這張名片的代碼');
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
  author = String(author || '').trim() || '同事';
  var who = String(userId || author);   // LINE 用 userId 認人；電腦版用名字
  var sh = notesSheet_();
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var last = sh.getLastRow();
    var rows = last >= 2 ? sh.getRange(2, 1, last - 1, 5).getValues() : [];
    var hit = -1;
    for (var i = 0; i < rows.length; i++) {
      var mine = userId ? String(rows[i][3]) === who : (!rows[i][3] && String(rows[i][2]) === author);
      if (String(rows[i][0]) === key && mine) { hit = i; break; }
    }
    var now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm');
    if (!text) { if (hit >= 0) sh.deleteRow(hit + 2); }
    else if (hit >= 0) sh.getRange(hit + 2, 2, 1, 4).setValues([[text, author, userId || '', now]]);
    else sh.appendRow([key, text, author, userId || '', now]);
  } finally { lock.releaseLock(); }
  NOTES_MEMO_ = null;
  return text;
}

/* ---------- LINE 顯示 ---------- */

/** 名字＋旁邊的最新備註（紅字）；給 contactBubble_ 用 */
function nameWithNote_(nm, r) {
  var ns = notesOf_(noteKey_(r));
  if (!ns.length) return fText(nm, { weight: 'bold', size: 'lg', wrap: true });
  return { type: 'text', wrap: true, contents: [
    { type: 'span', text: nm + '  ', weight: 'bold', size: 'lg' },
    { type: 'span', text: '〔' + ns[0].text + '〕', size: 'sm', color: '#D93025', weight: 'bold' }
  ] };
}

/** 卡片下方列出全部備註 */
function noteLines_(r) {
  return notesOf_(noteKey_(r)).slice(0, 5).map(function (n) {
    return fText('📝 ' + n.text + '（' + n.author + ' ' + n.time.slice(5, 10).replace('-', '/') + '）', { size: 'xs', color: '#D93025', wrap: true });
  });
}

/** 純文字版（超過 10 筆時）名字旁邊的備註 */
function noteTag_(r) {
  var ns = notesOf_(noteKey_(r));
  return ns.length ? '〔' + ns[0].text + '〕' : '';
}

/** 卡片上的「📝 備註」按鈕 */
function noteBtn_(r, nm) {
  var key = noteKey_(r); if (!key) return null;
  var data = 'a=note&k=' + encodeURIComponent(key) + '&n=' + encodeURIComponent(String(nm).slice(0, 30));
  if (data.length > 300) data = 'a=note&k=' + encodeURIComponent(key);
  return { type: 'button', style: 'secondary', height: 'sm',
    action: { type: 'postback', label: '📝 備註（離職等）', data: data, displayText: '幫「' + String(nm).slice(0, 20) + '」加備註' } };
}

/* ---------- LINE 輸入流程 ---------- */

/** 按了「📝 備註」：記住是哪張，請使用者輸入 */
function askNote_(ev, userId, key, nm) {
  if (!key) { reply_(ev, [txt_('這張卡片太舊了，請重新搜尋一次再按「📝 備註」。')]); return; }
  CacheService.getScriptCache().put('nt_' + userId, JSON.stringify({ k: key, n: nm || '' }), 600);
  var mine = notesOf_(key).filter(function (x) { return x.userId === userId; })[0];
  var q = NOTE_QUICK.map(function (t) { return [t, t]; });
  if (mine) q.push(['🗑 刪除我的備註', '刪除我的備註']);
  q.push(['取消', '取消']);
  reply_(ev, [txt_('要給「' + (nm || '這位') + '」加什麼備註？\n直接輸入，或點下方按鈕。例如：已離職、改到 OO 公司、改找 王經理。\n所有同事搜尋到他時，名字旁邊都會看到。' +
    (mine ? '\n\n你之前寫的：' + mine.text + '（再輸入一次會更新）' : ''), q)]);
}

/** onText_ 開頭呼叫：剛按過「📝 備註」的下一則文字就是備註。處理了回傳 true */
function handleNoteText_(ev, userId, text) {
  var cache = CacheService.getScriptCache();
  var raw = cache.get('nt_' + userId);
  if (!raw) return false;
  cache.remove('nt_' + userId);
  var o = JSON.parse(raw);
  if (text === '取消') { reply_(ev, [txt_('好的，沒有加備註。')]); return true; }
  if (/^(說明|help|\?|？|新手教學|教學|怎麼找人|電腦版|網頁版|設定場合)$/i.test(text)) return false;   // 像指令的就照原本處理
  if (text === '刪除我的備註') {
    saveNote_(o.k, '', uploaderName_(userId), userId);
    reply_(ev, [txt_('已刪除你給「' + (o.n || '這位') + '」的備註。')]);
    return true;
  }
  if (text.length > NOTE_MAX || /\n/.test(text)) { askNote_(ev, userId, o.k, o.n); return true; }
  var saved = saveNote_(o.k, text, uploaderName_(userId), userId);
  reply_(ev, [txt_('已加上備註：' + (o.n || '') + '〔' + saved + '〕\n同事搜尋到他時，名字旁邊會顯示。要修改：再按一次卡片上的「📝 備註」。', menuQuick_())]);
  return true;
}

/* ---------- 電腦版（Index.html 用 google.script.run 呼叫） ---------- */

function checkCode_(code) {
  var c = prop_('ACCESS_CODE', '');
  if (!c || String(code || '') !== c) throw new Error('通行碼錯誤，請重新整理頁面再輸入');
}

/** 一次取回多張名片的備註：rows 傳搜尋結果，回傳 { 代碼: [備註...] } 與每筆的代碼 */
function contactNotes(code, rows) {
  checkCode_(code);
  var map = notesMap_(), keys = [], out = {};
  (rows || []).forEach(function (r) { var k = noteKey_(r); keys.push(k); if (k && map[k]) out[k] = map[k].map(function (n) { return { text: n.text, author: n.author, time: n.time }; }); });
  return { keys: keys, notes: out };
}

function addContactNote(code, key, text, author) {
  checkCode_(code);
  return saveNote_(key, text, author, '');
}

/* ======================================================================
 * 修改舊名片（2026-12-04 新增）
 * 搜尋結果卡片多一個「✏️ 修改資料」按鈕 → 打開跟第一次存檔一樣的修改表單 → 存檔＝更新那一筆
 * 沿用原本的 getPending／savePending 表單流程，不另做網頁
 * ====================================================================== */

var CARD_FIELDS = ['name', 'name_en', 'company', 'department', 'title', 'email', 'phone', 'mobile', 'address', 'website'];

/** 卡片上的「✏️ 修改資料」按鈕；同時把這筆的資料暫存 6 小時，按下去才拿得到 */
function editBtn_(r) {
  if (!r || !r.id || !webUrl_()) return null;
  var card = {};
  CARD_FIELDS.forEach(function (f) { card[f] = r[f] || ''; });
  CacheService.getScriptCache().put('rc_' + r.id, JSON.stringify(card), 21600);
  return { type: 'button', style: 'secondary', height: 'sm',
    action: { type: 'postback', label: '✏️ 修改資料', data: 'a=edit&id=' + encodeURIComponent(String(r.id)), displayText: '修改這張名片' } };
}

/** 按了「✏️ 修改資料」：建立一張「修改舊資料」的待確認卡，回一個打開表單的按鈕 */
function startEditExisting_(ev, userId, id) {
  var raw = id && CacheService.getScriptCache().get('rc_' + id);
  if (!raw) { reply_(ev, [txt_('這張卡片太舊了，請重新搜尋一次再按「✏️ 修改資料」。')]); return; }
  var cur = getState_(userId);
  if (cur && !cur.existingId) { reply_(ev, [txt_('你還有一張剛拍的名片沒確認，先按「存」或「取消」，再來修改舊資料。')]); return; }
  var card = JSON.parse(raw);
  var st = { cid: Utilities.getUuid().slice(0, 8), card: card, matches: [], existingId: String(id) };
  var url = editUrl_(st, userId);
  if (!url) { reply_(ev, [txt_('還沒設定電腦版網址，暫時不能修改。請聯絡管理者。')]); return; }
  setState_(userId, st);
  var nm = [card.name, card.name_en].filter(Boolean).join(' / ') || card.email || '這張名片';
  reply_(ev, [{
    type: 'flex', altText: '修改「' + nm + '」',
    contents: { type: 'bubble', size: 'kilo', body: { type: 'box', layout: 'vertical', spacing: 'md', contents: [
      fText('修改「' + nm + '」', { weight: 'bold', size: 'md', wrap: true }),
      fText('點下方按鈕打開表單，改好按「存檔」就會更新這一筆（不會新增一筆）。10 分鐘內有效。', { size: 'sm', color: '#555555', wrap: true }),
      { type: 'button', style: 'primary', height: 'sm', action: { type: 'uri', label: '✏️ 打開修改表單', uri: url } }
    ] } }
  }]);
}

/**
 * LINE 機器人入口 — 與網頁版共用同一份 Contacts 試算表
 *
 * 需要新增的指令碼屬性：
 *   LINE_CHANNEL_TOKEN  Messaging API 的 Channel access token（長期）
 *   LINE_WEBHOOK_KEY    自訂一串亂數字串；Webhook 網址要寫成 .../exec?key=這串字串
 * 並且 ACCESS_CODE 必須已設定：LINE 使用者首次要傳「驗證 通行碼」才能使用。
 *
 * 已驗證的 LINE 使用者記錄在試算表的 LineUsers 分頁，刪除該列即可停用。
 */

var LINE_REPLY_URL = 'https://api.line.me/v2/bot/message/reply';
var USERS_SHEET = 'LineUsers';
var STATE_TTL = 600; // 暫存的辨識結果保留 10 分鐘

var NEED_AUTH = '請先輸入「驗證 通行碼」（向管理者詢問通行碼）後再使用。';
var HELP_TEXT =
  '【名片小幫手用法】\n' +
  '1. 直接傳名片照片 → 自動辨識並檢查是否已見過\n' +
  '2. 辨識後可按：存 / 有背面 / 取消\n' +
  '3. 有錯：按卡片上的「修改」開表單改，或直接輸入「公司 範例公司」\n' +
  '   可改欄位：姓名 英文名 公司 部門 職稱 Email 電話 手機 地址 網站\n' +
  '4. 搜尋：直接輸入姓名、公司（簡稱也可以）、部門、Email 網域、電話、場合或標籤\n' +
  '   多個關鍵字用空白分開會一起比對，例如：範例 經理\n' +
  '5. 設定場合 → 輸入展會或拜訪名稱，之後存的每張自動記上（7 天自動結束；結束場合 可提前結束）\n' +
  '6. 最近 → 看最近 5 筆（最近 20 看 20 筆）；統計 → 看總筆數\n' +
  '7. 我是 名字 → 設定存檔時記上的上傳者；我是誰 → 查看\n' +
  '8. 電腦版 → 取得網頁版網址（電腦查詢、批次上傳）；新手教學 → 看圖解\n' +
  '9. 聯絡人離職、換公司：搜尋到他後按卡片上的「📝 備註」；資料有錯按「✏️ 修改資料」\n' +
  '\n【標籤】\n' +
  '• 存檔後點按鈕加標籤（可多選）；輸入「標籤」看清單\n' +
  '• 整個場合都加：設定場合後點「＋#投資人」\n' +
  '• 找某類的人：直接輸入標籤名，例如「投資人」\n' +
  '\n【一次傳一整批】\n' +
  '• 在相簿一次選多張照片傳送，辨識完會問你：全部存／一張張確認\n' +
  '• 已見過的人會自動更新原資料並記上這次場合，不會重複建檔\n' +
  '• 不想每次被問：選「以後都直接存」或輸入 批次 開；恢復詢問：批次 關\n' +
  '• 雙面名片：正反面一起選，Email 或手機相同就會自動合併成一筆\n' +
  '• 傳完可輸入「最近 20」檢查這批結果';

var LABEL_TO_FIELD = {
  '姓名': 'name', '英文名': 'name_en', '公司': 'company', '部門': 'department', '職稱': 'title',
  'email': 'email', '電話': 'phone', '手機': 'mobile', '地址': 'address', '網站': 'website'
};

/* ---------- Webhook 入口 ---------- */

function doPost(e) {
  try {
    // Apps Script 讀不到 LINE 的簽章標頭，改用網址上的密鑰參數擋掉非 LINE 的請求
    var want = prop_('LINE_WEBHOOK_KEY', '');
    if (!want || !e || !e.parameter || e.parameter.key !== want) return out_('forbidden');
    var body = JSON.parse(e.postData.contents);
    (body.events || []).forEach(handleEvent_);
  } catch (err) {
    console.error(err);
  }
  return out_('ok');
}

function out_(s) { return ContentService.createTextOutput(s); }

/**
 * 這次回覆的引導設定（每則事件重設）：
 * menu：回覆最後一則沒有按鈕時，自動附上功能按鈕列，使用者隨時看得到「說明」「新手教學」
 * tip：很久沒用的人回來時，在回覆最前面加一句提醒
 */
var GUIDE = { menu: false, tip: '', userId: '' };

/** 想結束場合的各種說法：結束場合、可以結束場合嗎、取消這個場合… */
var END_EVENT_RE = /^(結束場合|清除場合|取消場合)$|(結束|取消|清除|停止|關閉|關掉|不要).{0,4}場合|場合.{0,4}(結束|取消|清除|停止|關閉|關掉)/;
/** 看起來是在發問，而不是在輸入場合名稱 */
var QUESTION_RE = /[?？]|嗎\s*$|怎麼|如何|能不能|要不要|可不可以|是什麼/;

var IDLE_DAYS = 14;

/** 每則回覆都會帶著的「新手教學」按鈕 */
var TUTORIAL_BTN = ['📖 新手教學', '新手教學'];

/** 記錄最後使用日；超過 IDLE_DAYS 天沒用，這次回覆加一句提醒 */
function touchUser_(userId) {
  var p = PropertiesService.getScriptProperties();
  var today = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
  var last = p.getProperty('LS_' + userId) || '';
  if (last === today) return;
  p.setProperty('LS_' + userId, today);
  if (last) {
    var days = (new Date(today) - new Date(last)) / 86400000;
    if (days >= IDLE_DAYS) GUIDE.tip = '好久不見 👋 忘記怎麼用的話，點下方「📖 新手教學」或輸入「說明」。';
  }
}

function handleEvent_(ev) {
  GUIDE = { menu: false, tip: '', userId: '' };
  var uid0 = ev.source && ev.source.userId;
  GUIDE.userId = uid0 || '';
  if (uid0 && ev.type !== 'follow' && isAuthorized_(uid0)) { GUIDE.menu = true; touchUser_(uid0); }
  if (ev.type === 'follow' && ev.replyToken) { onFollow_(ev); return; }
  if (ev.type === 'postback' && ev.replyToken && ev.postback) { handlePostback_(ev); return; }
  if (ev.type !== 'message' || !ev.replyToken || !ev.message) return;
  var userId = ev.source && ev.source.userId;
  if (!userId) return;

  // LINE 可能重送同一則訊息，用訊息 id 去重，避免重複辨識與重複扣額度
  var cache = CacheService.getScriptCache();
  var key = 'ev_' + ev.message.id;
  if (cache.get(key)) return;
  cache.put(key, '1', 600);

  try {
    if (ev.message.type === 'text') {
      onText_(ev, userId, String(ev.message.text || '').trim());
    } else if (ev.message.type === 'image') {
      if (!lineReady_(ev)) return;
      if (!isAuthorized_(userId)) { reply_(ev, [needAuthMsg_()]); return; }
      if (getBatch_(userId)) onImageBatch_(ev, userId);
      else onImage_(ev, userId);
    } else {
      reply_(ev, [txt_('我看得懂的是：名片照片（📷 拍名片／🖼 相簿選），或輸入姓名、公司來搜尋。\n不知道怎麼做，點下方「❓ 說明」或「📖 新手教學」。')]);
    }
  } catch (err) {
    console.error(err);
    reply_(ev, [txt_('處理失敗：' + (err && err.message ? err.message : '未知錯誤') + '\n可以再試一次，或點下方按鈕。', menuQuick_())]);
  }
}

function lineReady_(ev) {
  if (!prop_('ACCESS_CODE', '')) {
    reply_(ev, [txt_('管理者尚未設定通行碼，暫時無法使用。')]);
    return false;
  }
  return true;
}

/* ---------- 使用者驗證 ---------- */

function usersSheet_() {
  var ss = ss_();
  var sh = ss.getSheetByName(USERS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(USERS_SHEET);
    sh.appendRow(['userId', '名稱', '加入時間']);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), 3).setNumberFormat('@');
  }
  return sh;
}

function isAuthorized_(userId) {
  var cache = CacheService.getScriptCache();
  if (cache.get('au_' + userId) === '1') return true;
  var sh = usersSheet_();
  var last = sh.getLastRow();
  if (last < 2) return false;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(userId)) { cache.put('au_' + userId, '1', 600); return true; }
  }
  return false;
}

function authorize_(userId, name) {
  var sh = usersSheet_();
  var now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm');
  sh.getRange(sh.getLastRow() + 1, 1, 1, 3).setNumberFormat('@').setValues([[userId, clean_(name), now]]);
  CacheService.getScriptCache().put('au_' + userId, '1', 600);
}

/** LINE 顯示名稱；抓不到時回空字串，且不快取失敗結果（避免一直顯示「同事」） */
function profileName_(userId) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('pn_' + userId);
  if (hit) return hit;
  try {
    var res = UrlFetchApp.fetch('https://api.line.me/v2/bot/profile/' + encodeURIComponent(userId), {
      headers: { Authorization: 'Bearer ' + prop_('LINE_CHANNEL_TOKEN', '') }, muteHttpExceptions: true
    });
    if (res.getResponseCode() === 200) {
      var name = clean_(JSON.parse(res.getContentText()).displayName || '');
      if (name) { cache.put('pn_' + userId, name, 21600); return name; }
    }
  } catch (e) { console.error(e); }
  return '';
}

/* ---------- 上傳者名字（驗證後詢問，記在 LineUsers） ---------- */

/** 存檔時記上的上傳者：使用者自己填的名字 → LINE 顯示名稱 → 「同事」 */
function uploaderName_(userId) {
  var n = storedName_(userId);
  return n || profileName_(userId) || '同事';
}

function storedName_(userId) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('nm_' + userId);
  if (hit !== null && hit !== undefined) return hit;
  var sh = usersSheet_();
  var last = sh.getLastRow();
  var name = '';
  if (last >= 2) {
    var rows = sh.getRange(2, 1, last - 1, 2).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) === String(userId)) { name = String(rows[i][1] || ''); break; }
    }
  }
  if (name === '同事') name = ''; // 舊版抓不到名稱時存的預設值，視為沒填
  cache.put('nm_' + userId, name, 21600);
  return name;
}

function setUserName_(userId, name) {
  name = clean_(name).slice(0, 30);
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = usersSheet_();
    var last = sh.getLastRow();
    if (last >= 2) {
      var ids = sh.getRange(2, 1, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String(userId)) {
          sh.getRange(i + 2, 2, 1, 1).setNumberFormat('@').setValues([[name]]);
          break;
        }
      }
    }
  } finally {
    lock.releaseLock();
  }
  CacheService.getScriptCache().put('nm_' + userId, name, 21600);
  return name;
}

function askName_(ev, userId, head) {
  GUIDE.menu = false;
  CacheService.getScriptCache().put('an_' + userId, '1', 1800);
  var pn = profileName_(userId);
  reply_(ev, [txt_(head + '請問你的名字？（直接輸入，例如：王小明）\n之後你存的每張名片都會記上是你上傳的，同事查詢時就知道該找誰。',
    pn ? [['用「' + pn.slice(0, 14) + '」', pn]] : null)]);
}

/* ---------- 暫存狀態（每位使用者一份，10 分鐘） ---------- */

function getState_(userId) {
  var s = CacheService.getScriptCache().get('st_' + userId);
  return s ? JSON.parse(s) : null;
}
function setState_(userId, st) { CacheService.getScriptCache().put('st_' + userId, JSON.stringify(st), STATE_TTL); }
function clearState_(userId) { CacheService.getScriptCache().remove('st_' + userId); }

/* ---------- 場合（去展會前設定一次，之後存的每張都記上） ---------- */

var EVENT_DAYS = 7; // 設定後 7 天自動結束，避免忘了取消、下週的名片也被記成同一個展會

function todayStr_() { return Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd'); }

/** { v: 場合文字（可含 #標籤）, t: 設定日期, days: 已設定幾天 }；沒設定或過期回傳 null */
function eventInfo_(userId) {
  var p = PropertiesService.getScriptProperties();
  var raw = p.getProperty('EV_' + userId);
  if (!raw) return null;
  var o;
  try { o = JSON.parse(raw); } catch (e) { o = null; }
  if (!o || typeof o !== 'object') o = { v: raw, t: todayStr_() };
  var days = Math.round((new Date(todayStr_()) - new Date(o.t)) / 86400000);
  if (days >= EVENT_DAYS) { p.deleteProperty('EV_' + userId); return null; }
  o.days = days;
  return o;
}
function getEvent_(userId) { var o = eventInfo_(userId); return o ? o.v : ''; }
function setEvent_(userId, v) {
  var p = PropertiesService.getScriptProperties();
  if (!v) { p.deleteProperty('EV_' + userId); return; }
  v = clean_(v);
  p.setProperty('EV_' + userId, JSON.stringify({ v: v, t: todayStr_() }));
  // 記住最近用過的場合，下次設定時可以直接點
  var name = eventAndTags_(v).event;
  if (name) {
    var recent = [];
    try { recent = JSON.parse(p.getProperty('EVH_' + userId) || '[]'); } catch (e) {}
    recent = [name].concat(recent.filter(function (x) { return x !== name; })).slice(0, 4);
    p.setProperty('EVH_' + userId, JSON.stringify(recent));
  }
}
function recentEvents_(userId) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('EVH_' + userId) || '[]'); } catch (e) { return []; }
}

/** 給人看的目前場合，例如「BIO 2026（#投資人）」 */
function eventLabel_(v) {
  var et = eventAndTags_(v);
  return (et.event || '（未命名）') + (et.tags.length ? '（' + et.tags.map(function (t) { return '#' + t; }).join(' ') + '）' : '');
}

/** 開始設定場合：問名稱，提供最近用過的場合按鈕 */
function askEvent_(ev, userId, head) {
  GUIDE.menu = false;
  CacheService.getScriptCache().put('ae_' + userId, '1', 1800);
  var cur = eventInfo_(userId);
  var q = recentEvents_(userId).map(function (e) { return ['📍 ' + e.slice(0, 17), e]; });
  if (cur) q.push(['⏹ 結束場合', '結束場合']);
  q.push(['不用設定', '不用設定']);
  reply_(ev, [txt_((head || '') + (cur ? '目前場合：' + eventLabel_(cur.v) + '（' + (cur.days ? cur.days + ' 天前' : '今天') + '設定）\n\n' : '') +
    '這次的場合是？直接輸入名稱，例如：\nBIO 2026\n某醫院拜訪\n\n設定後，接下來存的每張名片都會自動記上，' + EVENT_DAYS + ' 天後自動結束。\n（想順便分類可以加標籤，例如：BIO 2026 #投資人）', q)]);
}

/** 設定完成：告訴使用者接下來怎麼做，並可一鍵加這場的標籤 */
function eventSetMsg_(userId) {
  var v = getEvent_(userId);
  var et = eventAndTags_(v);
  var q = [{ type: 'camera', label: '📷 開始拍名片' }, { type: 'cameraRoll', label: '🖼 相簿選多張' }];
  tagList_().forEach(function (t) { if (q.length < 11) q.push([(et.tags.indexOf(t) >= 0 ? '✓#' : '＋#') + t, '場合標籤 ' + t]); });
  q.push(['⏹ 結束場合', '結束場合']);
  return txt_('📍 場合：' + eventLabel_(v) + '\n\n接下來存的每張名片都會自動記上這個場合' + (et.tags.length ? '和標籤' : '') + '。\n\n建議做法：\n• 現場拿到就拍，一次拍一張或一張照片拍好幾張都可以\n• 或回去後從相簿一次選全部，按「全部存」\n\n要幫這場的所有名片加標籤，點下方「＋#」。結束時按「⏹ 結束場合」，或 ' + EVENT_DAYS + ' 天後自動結束。', q);
}

function setEventFromText_(ev, userId, val) {
  var et = eventAndTags_(val);
  if (!et.event && !et.tags.length) { askEvent_(ev, userId); return; }
  setEvent_(userId, val);
  var msgs = [];
  if (et.unknown.length) msgs.push(txt_('不認得的標籤已略過：' + et.unknown.join('、') + '\n可用：' + tagList_().join('、')));
  msgs.push(eventSetMsg_(userId));
  reply_(ev, msgs);
}

/* ---------- 文字訊息 ---------- */

function onText_(ev, userId, text) {
  if (!lineReady_(ev)) return;
  var code = prop_('ACCESS_CODE', '');

  var v = text.match(/^驗證\s*(.+)$/);
  if (v) {
    if (v[1].trim() !== code) { reply_(ev, [txt_('通行碼錯誤')]); return; }
    if (!isAuthorized_(userId)) authorize_(userId, '');
    if (!storedName_(userId)) { askName_(ev, userId, '驗證成功。\n'); return; }
    reply_(ev, [txt_('驗證成功（' + storedName_(userId) + '）。'), tutorialMsg_(true)]);
    return;
  }
  if (!isAuthorized_(userId)) {
    if (/^(新手教學|教學)$/.test(text)) { reply_(ev, [tutorialMsg_(false), needAuthMsg_()]); return; }
    if (text === '什麼是通行碼') { reply_(ev, [txt_('通行碼是公司給同事的一組密語，用來確認你是公司的人，避免外人看到名片資料。\n請向管理者（或邀請你的同事）詢問，拿到後輸入：驗證 通行碼', [['❓ 什麼是通行碼', '什麼是通行碼']])]); return; }
    reply_(ev, [needAuthMsg_()]);
    return;
  }

  // 剛按過「📝 備註」：這則文字就是備註（Notes.gs）
  if (handleNoteText_(ev, userId, text)) return;

  // 改名字：我是 王小明
  if (text === '我是誰') { reply_(ev, [txt_('你的名字：' + (storedName_(userId) || '（還沒設定）') + '\n存名片時會記上這個名字，同事查詢時就知道該找誰。', [['✏️ 改名字', '改名字']].concat(menuQuick_()))]); return; }
  if (text === '改名字') { askName_(ev, userId, ''); return; }
  var me = text.match(/^我是\s*(.+)$/);
  if (me) {
    var nm = setUserName_(userId, me[1]);
    CacheService.getScriptCache().remove('an_' + userId);
    reply_(ev, [txt_('好的，' + nm + '。之後存的名片會記上是你上傳的。')]);
    return;
  }
  // 正在等使用者回答名字：這則文字就是名字（太長或像指令的不算）
  // （手上有待確認的名片時不攔截，避免把「有背面」「存」之類當成名字）
  // 問完「這次的場合是？」的下一則文字就是場合名稱
  var askedEvent = CacheService.getScriptCache().get('ae_' + userId) === '1';
  if (askedEvent) {
    CacheService.getScriptCache().remove('ae_' + userId);
    if (!END_EVENT_RE.test(text) && QUESTION_RE.test(text)) {
      askEvent_(ev, userId, '看起來你是在問問題，不是場合名稱，所以還沒設定。\n要結束目前的場合，點「⏹ 結束場合」。\n\n');
      return;
    }
    if (!END_EVENT_RE.test(text) && text.length <= 60 && !/\n/.test(text) && !/^(說明|help|\?|？|新手教學|教學|最近|統計|我是|版本|電腦版|網頁版|全部存|一張張確認|下一張|取消全部|以後都直接存|存|取消|完成|有背面|另存新筆|更新舊資料|標籤|批次|結束場合|清除場合|取消場合|不用設定|設定場合|場合標籤)/i.test(text)) {
      setEventFromText_(ev, userId, text);
      return;
    }
  }

  // 只攔截「問完名字後的下一則文字」，之後就不再攔，避免日後的搜尋被當成名字
  var askedName = CacheService.getScriptCache().get('an_' + userId) === '1';
  if (askedName) CacheService.getScriptCache().remove('an_' + userId);
  if (askedName && !getState_(userId) && !getQueue_(userId).items.length) {
    if (text.length <= 30 && !/\n/.test(text) && !/^(說明|help|統計|最近|批次|標籤|備註|存|儲存|取消|全部存|一張張確認|下一張|取消全部|以後都直接存|有背面|完成|另存新筆|更新舊資料|新手教學|教學|版本|電腦版|網頁版|設定場合|結束場合)/i.test(text)) {
      var nm2 = setUserName_(userId, text);
      CacheService.getScriptCache().remove('an_' + userId);
      reply_(ev, [txt_('好的，' + nm2 + '！之後存的名片會記上是你上傳的。（要改名字：我是 新名字）'), tutorialMsg_(true)]);
      return;
    }
  }

  if (/^(說明|help|\?|？|幫助|怎麼用|選單|menu|功能)$/i.test(text)) { reply_(ev, [helpMsg_()]); return; }
  if (/^(新手教學|教學)$/.test(text)) { reply_(ev, [tutorialMsg_(true)]); return; }
  if (text === '完整說明') { reply_(ev, [txt_(HELP_TEXT, menuQuick_())]); return; }
  if (text === '怎麼找人') { reply_(ev, [txt_(SEARCH_TIPS, menuQuick_())]); return; }
  if (/^(電腦版|網頁版)$/.test(text)) { reply_(ev, [webLinkMsg_()]); return; }
  if (/^(設定場合|場合|怎麼設定|怎麼設定場合|設定備註|改場合)$/.test(text)) { askEvent_(ev, userId); return; }
  if (END_EVENT_RE.test(text)) {
    var had = getEvent_(userId);
    setEvent_(userId, '');
    CacheService.getScriptCache().remove('ae_' + userId);
    reply_(ev, [txt_(had ? '已結束場合「' + eventLabel_(had) + '」。之後存的名片不會再記上它。' : '目前沒有設定場合。')]);
    return;
  }
  if (text === '不用設定') { CacheService.getScriptCache().remove('ae_' + userId); reply_(ev, [txt_('好的，不設定場合。直接拍照或從相簿選名片就可以。')]); return; }
  var stg = text.match(/^場合標籤\s*(.+)$/);
  if (stg) {
    var cur = getEvent_(userId);
    if (!cur) { askEvent_(ev, userId); return; }
    var tg0 = normTags_([stg[1]]).tags[0];
    if (!tg0) { reply_(ev, [txt_('不認得這個標籤。可用：' + tagList_().join('、'))]); return; }
    var et0 = eventAndTags_(cur);
    var tags0 = et0.tags.indexOf(tg0) >= 0 ? et0.tags.filter(function (x) { return x !== tg0; }) : et0.tags.concat([tg0]);
    var pv = PropertiesService.getScriptProperties();
    var keepT = (eventInfo_(userId) || {}).t || todayStr_();
    pv.setProperty('EV_' + userId, JSON.stringify({ v: clean_([et0.event].concat(tags0.map(function (x) { return '#' + x; })).join(' ')), t: keepT }));
    reply_(ev, [eventSetMsg_(userId)]);
    return;
  }
  var sm = text.match(/^場合[\s：:]+(.+)$/);
  if (sm) { setEventFromText_(ev, userId, sm[1].trim()); return; }
  if (text === '版本') { reply_(ev, [txt_('目前版本：' + APP_VERSION)]); return; }

  if (text === '統計') {
    var n = Math.max(0, sheet_().getLastRow() - 1);
    reply_(ev, [txt_('資料庫目前共有 ' + n + ' 張名片。')]);
    return;
  }
  var rc = text.match(/^最近\s*(\d{1,2})?$/);
  if (rc) {
    var cnt = Math.min(20, Math.max(1, Number(rc[1] || 5)));
    reply_(ev, [resultsMessage_(searchCore_('', cnt), '資料庫還沒有名片。', '最近 ' + cnt + ' 筆')]);
    return;
  }

  var bm = text.match(/^批次\s*(開|關|on|off)?$/i);
  if (bm) {
    var sw = (bm[1] || '').toLowerCase();
    if (sw === '開' || sw === 'on') {
      setBatch_(userId, true);
      reply_(ev, [txt_('已開啟批次模式：之後傳的每張照片都會自動辨識並存檔。\n要恢復逐張確認，輸入：批次 關')]);
    } else if (sw === '關' || sw === 'off') {
      setBatch_(userId, false);
      reply_(ev, [txt_('已關閉批次模式：一次傳多張時會先問你要全部存還是一張張確認。')]);
    } else {
      reply_(ev, [txt_('批次模式目前：' + (getBatch_(userId) ? '開' : '關') +
        '\n• 批次 開 → 多張直接存，不再詢問\n• 批次 關 → 傳多張時先問你')]);
    }
    return;
  }

  var tg = text.match(/^標籤\s*(.*)$/);
  if (tg) {
    var arg = tg[1].trim();
    var lastId = getLast_(userId);
    if (!arg) {
      reply_(ev, [txt_('可用的標籤：' + tagList_().join('、') +
        '\n• 存檔後點按鈕加標籤\n• 整批套用：備註 展會名稱 #投資人\n• 搜尋標籤：直接輸入標籤名，例如「投資人」',
        lastId ? tagButtons_(currentTags_(lastId)) : null)]);
      return;
    }
    var t = normTags_([arg]).tags[0];
    if (!t) { reply_(ev, [txt_('不認得「' + clean_(arg) + '」。可用的標籤：' + tagList_().join('、'))]); return; }
    if (!lastId) { reply_(ev, [txt_('請先存一張名片，再點標籤。')]); return; }
    var now = toggleTagCore_(lastId, t);
    reply_(ev, [txt_('目前標籤：' + (now.length ? now.join('、') : '（無）') + '\n可繼續點選，好了按「完成」', tagButtons_(now))]);
    return;
  }
  if (text === '完成') { reply_(ev, [txt_('好的。下一張直接拍照或從相簿選就可以。', menuQuick_())]); return; }

  var ev2 = text.match(/^備註\s*(.*)$/);
  if (ev2) {
    var val = ev2[1].trim();
    if (!val) { askEvent_(ev, userId); return; }
    if (val === '清除') { setEvent_(userId, ''); reply_(ev, [txt_('已結束場合。')]); return; }
    setEventFromText_(ev, userId, val);
    return;
  }

  if (text === '全部存' || text === '以後都直接存') { saveAllQueued_(ev, userId, text === '以後都直接存'); return; }
  if (text === '一張張確認' || text === '下一張') { showNext_(ev, userId, text === '一張張確認', []); return; }
  if (text === '取消全部') {
    var nq = getQueue_(userId).items.length;
    clearQueue_(userId); clearState_(userId);
    reply_(ev, [txt_(nq ? '已取消這 ' + nq + ' 張，都沒有存檔。' : '目前沒有待處理的名片。')]);
    return;
  }

  var st = getState_(userId);

  if (text === '取消') { doCancel_(ev, userId, st); return; }
  if (text === '有背面') { doBack_(ev, userId, st); return; }

  // 有待確認的名片時，「公司 正確名稱」或「改 公司 正確名稱」都可以直接修改
  var ed = text.match(/^(改\s*)?(\S+?)[\s：:]+([\s\S]+)$/);
  if (ed && st) {
    var field = LABEL_TO_FIELD[ed[2].toLowerCase()] || LABEL_TO_FIELD[ed[2]];
    if (field) {
      st.card[field] = clean_(ed[3]);
      st.matches = findMatches_(st.card);
      st.awaitingBack = false;
      var m2 = summaryMessage_(st, userId, '已修改' + ed[2] + '。\n');
      setState_(userId, st);
      reply_(ev, [m2]);
      return;
    }
    if (ed[1]) { reply_(ev, [txt_('不認得欄位「' + ed[2] + '」。可改：姓名 英文名 公司 部門 職稱 Email 電話 手機 地址 網站')]); return; }
  }

  if (st && (text === '存' || text === '儲存' || text === '另存新筆' || text === '更新舊資料')) {
    saveFromState_(ev, userId, st, text);
    return;
  }

  if (!st && /^(存|儲存|另存新筆|更新舊資料)$/.test(text)) {
    if (getQueue_(userId).items.length) { showNext_(ev, userId, false, [txt_('這張已經處理過了，接著看下一張：')]); return; }
    reply_(ev, [txt_('目前沒有待處理的名片，請先傳名片照片。')]);
    return;
  }

  // 其他文字一律當搜尋
  if (text.length > 60) { reply_(ev, [txt_('搜尋文字太長，請輸入姓名、公司、電話或 Email。不確定怎麼用，點下方按鈕看看。', menuQuick_())]); return; }
  var q = clean_(text);
  var byWho = text === '我存的' ? uploaderName_(userId) : ((text.match(/^(.+?)\s*(存的|上傳的)$/) || [])[1] || '');
  if (byWho) {
    var ur = searchByUploader_(byWho, 10);
    if (!ur.total) { reply_(ev, [txt_('找不到 ' + clean_(byWho) + ' 存的名片。')]); return; }
    reply_(ev, [txt_(clean_(byWho) + ' 存的（或後來又遇到的）名片共 ' + ur.total + ' 張' + (ur.total > 10 ? '，先列出最新的 10 張' : '') + '。'), resultsMessage_(ur.rows, '', byWho + ' 存的')]);
    return;
  }
  var sr = searchEx_(text, 10);
  if (!sr.total) {
    reply_(ev, [txt_('找不到「' + q + '」，可能還沒見過這個人。\n可以試試：姓名的一部分、公司簡稱、Email 網域（例如 example）、電話、場合或標籤。\n\n如果你是想存名片，直接拍照或從相簿選照片就好。', menuQuick_())]);
    return;
  }
  var head = '「' + q + '」找到 ' + sr.total + ' 位名片上的人' +
    (sr.byCompany ? '（其中 ' + sr.byCompany + ' 位是公司或單位符合）' : '') + '，左右滑動看每一位。' +
    (sr.total > 10 ? '\n先列出最相關的 10 位，可以再加關鍵字縮小範圍，例如「' + q + ' 經理」。' : '');
  reply_(ev, [txt_(head), resultsMessage_(sr.rows, '', q)]);
}

function doCancel_(ev, userId, st) {
  clearState_(userId);
  if (st) markDone_(st.cid, '「' + cardLabel_(st.card) + '」已經取消，沒有存。');
  var cm = txt_(st ? '已取消這張名片。' : '目前沒有待處理的名片。');
  if (inOneByOne_(userId)) showNext_(ev, userId, false, [cm]); else reply_(ev, [cm]);
}

function doBack_(ev, userId, st) {
  if (!st) { reply_(ev, [txt_('請先傳名片正面照片。')]); return; }
  st.awaitingBack = true; setState_(userId, st);
  reply_(ev, [txt_('請傳背面照片。', [['取消', '取消']])]);
}

/* ---------- 引導：選單、新手教學、說明 ---------- */

var SEARCH_TIPS =
  '🔍 怎麼找人\n直接輸入關鍵字就會搜尋，不用加任何指令：\n' +
  '• 姓名的一部分：王、David\n' +
  '• 公司或簡稱：範例公司、示範科技\n' +
  '• Email 網域：example、demo\n' +
  '• 電話：0912345678（有沒有破折號都行）\n' +
  '• 場合或標籤：BIO 2026、投資人\n' +
  '• 多個關鍵字用空白：範例 經理\n' +
  '• 誰存的：我存的、小明 存的\n\n' +
  '結果是一張張卡片：點電話直接撥號、點 Email 複製、按「寄 Email」開郵件 App、存到手機通訊錄。\n電腦上查詢更方便：點「💻 電腦版」。';

/** 常用功能按鈕（會出現在輸入框上方）；拍照、相簿是 LINE 內建動作，點了直接開相機或相簿 */
function menuQuick_() {
  return [
    { type: 'camera', label: '📷 拍名片' },
    { type: 'cameraRoll', label: '🖼 相簿選多張' }
  ].concat(eventMenu_()).concat([
    ['❓ 說明', '說明'],
    ['📖 新手教學', '新手教學'],
    ['🔍 怎麼找人', '怎麼找人'],
    ['🕘 最近存的', '最近'],
    ['💻 電腦版', '電腦版'],
    ['👤 我的名字', '我是誰'],
    ['ℹ️ 版本', '版本']
  ]);
}

/** 沒設定場合時給「🏷 設定場合」；有設定時給「📍 場合：XX」（提醒目前場合，點了可改）和「⏹ 結束場合」 */
function eventMenu_() {
  var v = GUIDE.userId ? getEvent_(GUIDE.userId) : '';
  if (!v) return [['🏷 設定場合', '設定場合']];
  var name = eventAndTags_(v).event || '未命名';
  var label = '📍 場合：' + name;
  if (label.length > 20) label = label.slice(0, 19) + '…';
  // 第一顆提醒目前場合（點了可以改），第二顆固定寫「結束場合」
  return [[label, '設定場合'], ['⏹ 結束場合', '結束場合']];
}

function helpMsg_() {
  return txt_('需要什麼？點下方按鈕：\n\n' +
    '📷 拍名片／🖼 相簿選多張：存名片\n' +
    '🔍 怎麼找人：搜尋的方法\n' +
    '🕘 最近存的：看最近 5 筆\n' +
    '💻 電腦版：用電腦查詢、批次上傳\n' +
    '🏷 設定場合：展會前先設定，存檔自動記上\n' +
    '📖 新手教學：四步驟看懂怎麼用\n' +
    '👤 我的名字：存檔時記上的上傳者\n\n' +
    '全部指令：輸入「完整說明」', menuQuick_());
}

/** 新手教學：四張可左右滑的卡片 */
function tutorialMsg_(withMenu) {
  var steps = [
    ['① 存名片', '點下方「📷 拍名片」或「🖼 相簿選多張」。\n\n辨識完會出現一張卡片，資料沒錯就按「存」。\n\n有錯按「修改」，會開出已填好的表單；或直接輸入「公司 正確名稱」。\n\n名片有背面：按「有背面」再拍背面。'],
    ['② 一次很多張', '在相簿一次選多張照片傳送（一張照片拍好幾張名片也可以）。\n\n辨識完會列出清單問你：\n• 全部存\n• 一張張確認\n• 以後都直接存\n\n已見過的人會自動更新，不會重複建檔。\n\n雙面名片（中文＋英文）：正反面一起選就好，會自動合併成一筆。'],
    ['③ 找人', '直接輸入姓名、公司、Email 網域或電話，例如「範例公司」。\n\n結果卡片可以：\n• 點電話直接撥號\n• 點 Email 複製；按「寄 Email」直接寫信\n• 複製全部資料\n• 存到手機通訊錄\n\n會顯示是誰、何時、在哪認識的。'],
    ['④ 小技巧', '• 去展會前點「🏷 設定場合」輸入展會名稱，之後存的每張都會記上，7 天後自動結束\n• 存完可點標籤分類\n• 我是 名字：改上傳者名字\n• 💻 電腦版：用電腦查詢、批次上傳\n• 不知道怎麼做：輸入「說明」']
  ];
  var bubbles = steps.map(function (st) {
    return { type: 'bubble', size: 'kilo', body: { type: 'box', layout: 'vertical', spacing: 'md', contents: [
      fText(st[0], { weight: 'bold', size: 'lg', color: '#2F6FED' }),
      fText(st[1], { size: 'sm', wrap: true })
    ] } };
  });
  var m = { type: 'flex', altText: '新手教學：存名片、一次很多張、找人、小技巧', contents: { type: 'carousel', contents: bubbles } };
  if (withMenu) m.quickReply = txt_('x', menuQuick_()).quickReply;
  return m;
}

/** 電腦版網址；管理者可用指令碼屬性 WEB_URL 指定 */
function webLinkMsg_() {
  var url = webUrl_();
  if (!url) return txt_('電腦版網址還沒設定，請管理者在指令碼屬性 WEB_URL 填入網頁版網址。', menuQuick_());
  var m = {
    type: 'flex', altText: '電腦版：' + url,
    contents: { type: 'bubble', body: { type: 'box', layout: 'vertical', spacing: 'md', contents: [
      fText('💻 電腦版', { weight: 'bold', size: 'lg' }),
      fText('用電腦或平板開這個網址，就能：\n• 搜尋全公司名片，點標籤篩選\n• 一次上傳很多張照片，逐張核對後儲存\n• 撥號、寄信、複製、下載 .vcf\n\n第一次開啟要輸入通行碼（和 LINE 驗證用的同一組）。', { size: 'sm', wrap: true }),
      fText(url, { size: 'xxs', color: '#888888', wrap: true })
    ] }, footer: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
      { type: 'button', style: 'primary', height: 'sm', action: { type: 'uri', label: '開啟網頁版', uri: url } },
      { type: 'button', style: 'secondary', height: 'sm', action: { type: 'clipboard', label: '複製網址（貼到電腦）', clipboardText: url } }
    ] } }
  };
  m.quickReply = txt_('x', menuQuick_()).quickReply;
  return m;
}

function needAuthMsg_() {
  return txt_('第一次使用要先驗證：\n\n輸入「驗證 通行碼」\n例如：驗證 abc123\n\n通行碼請向管理者詢問，驗證只要一次。驗證後就能開始拍名片。\n\n之後忘記怎麼用，隨時輸入「說明」或「新手教學」。', [['❓ 什麼是通行碼', '什麼是通行碼'], ['📖 新手教學', '新手教學']]);
}

function onFollow_(ev) {
  var userId = ev.source && ev.source.userId;
  if (!userId) return;
  if (isAuthorized_(userId)) {
    reply_(ev, [txt_('歡迎回來' + (storedName_(userId) ? '，' + storedName_(userId) : '') + '！'), tutorialMsg_(true)]);
    return;
  }
  reply_(ev, [
    txt_('歡迎使用名片小幫手 👋\n\n拍名片就會自動辨識、存進全公司共用的資料庫，還會告訴你「這個人同事是不是已經見過」。\n\n先左右滑看看下面的新手教學 👇'),
    tutorialMsg_(false),
    needAuthMsg_()
  ]);
}

/* ---------- 卡片按鈕（postback，帶著是哪一張卡片） ---------- */

/** 記住某張卡片已處理，之後有人點到舊卡片上的按鈕時，可以清楚告知 */
function markDone_(cid, msg) { if (cid) CacheService.getScriptCache().put('dn_' + cid, msg, 21600); }

function handlePostback_(ev) {
  var userId = ev.source && ev.source.userId;
  if (!userId) return;
  var cache = CacheService.getScriptCache();
  var key = 'pb_' + (ev.webhookEventId || ev.replyToken);
  if (cache.get(key)) return;
  cache.put(key, '1', 600);
  try {
    if (!lineReady_(ev)) return;
    if (!isAuthorized_(userId)) { reply_(ev, [needAuthMsg_()]); return; }
    var data = {};
    String(ev.postback.data || '').split('&').forEach(function (kv) {
      var i = kv.indexOf('='); if (i > 0) data[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
    });
    if (data.a === 'edit') { startEditExisting_(ev, userId, data.id); return; }   // 卡片上的「✏️ 修改資料」（Notes.gs）
    if (data.a === 'note') { askNote_(ev, userId, data.k, data.n); return; }   // 卡片上的「📝 備註」（Notes.gs）
    var st = getState_(userId);
    if (!st || !data.c || st.cid !== data.c) { staleCard_(ev, userId, data.c, st); return; }
    if (data.a === 'save') saveFromState_(ev, userId, st, '存');
    else if (data.a === 'new') saveFromState_(ev, userId, st, '另存新筆');
    else if (data.a === 'upd') saveFromState_(ev, userId, st, '更新舊資料');
    else if (data.a === 'back') doBack_(ev, userId, st);
    else if (data.a === 'cancel') doCancel_(ev, userId, st);
  } catch (err) {
    console.error(err);
    reply_(ev, [txt_('處理失敗：' + (err && err.message ? err.message : '未知錯誤') + '\n可以再試一次，或點下方按鈕。', menuQuick_())]);
  }
}

/** 點到已處理過的舊卡片：說明那張的狀況，並接著顯示目前該處理的那張 */
function staleCard_(ev, userId, cid, st) {
  var done = (cid && CacheService.getScriptCache().get('dn_' + cid)) || '這張已經處理過了，或已超過 10 分鐘。';
  if (st) {
    var m = summaryMessage_(st, userId, '目前待確認的是這張：');
    setState_(userId, st);
    reply_(ev, [txt_(done), m]);
    return;
  }
  if (getQueue_(userId).items.length) { showNext_(ev, userId, false, [txt_(done + '\n接著看下一張：')]); return; }
  reply_(ev, [txt_(done)]);
}

function saveFromState_(ev, userId, st, action) {
  var meta = { uploader: uploaderName_(userId), event: getEvent_(userId) };
  var res;
  if (action === '更新舊資料') {
    var hit = (st.matches || []).filter(function (m) { return m.level === 'high'; })[0];
    if (!hit) { reply_(ev, [txt_('沒有可更新的舊資料，請改按「存」。')]); return; }
    res = saveCore_(st.card, meta, 'update', hit.id);
  } else {
    // 「存」：存檔當下再比對；「另存新筆」才是明確要新增
    res = saveCore_(st.card, meta, action === '另存新筆' ? 'new' : 'auto', '');
  }
  clearState_(userId);
  setLast_(userId, res.id);
  markDone_(st.cid, '「' + cardLabel_(st.card) + '」已經存好了。');
  var head = res.autoMerged
    ? '這個人已經在資料庫裡（' + (res.autoMerged.uploader || '') + ' ' + String(res.autoMerged.createdAt || '').slice(0, 10) + ' 存的），已更新那筆並記上這次場合，沒有重複新增。'
    : (res.action === 'updated' ? '已更新舊資料，並記上這次場合。' : '已存入資料庫。');
  var cur = currentTags_(res.id);
  // 正在一張張確認：直接接著顯示下一張（標籤可在「修改」表單裡選）
  if (inOneByOne_(userId)) { showNext_(ev, userId, false, [txt_(head)]); return; }
  reply_(ev, [txt_(head + (cur.length ? '\n標籤：' + cur.join('、') : '') + '\n要加標籤嗎？點下方按鈕（可多選，不加也可以）', tagButtons_(cur))]);
}

/* ---------- 標籤（存檔後點按鈕） ---------- */

function setLast_(userId, id) { CacheService.getScriptCache().put('ls_' + userId, String(id), 1800); }
function getLast_(userId) { return CacheService.getScriptCache().get('ls_' + userId) || ''; }

/** 快速回覆按鈕：已選的前面打勾，點一下切換 */
function tagButtons_(cur) {
  var b = tagList_().map(function (t) {
    return [(cur.indexOf(t) >= 0 ? '✓' : '') + t, '標籤 ' + t];
  });
  b.push(['完成', '完成']);
  return b;
}

function currentTags_(id) {
  var sh = sheet_();
  var last = sh.getLastRow();
  if (last < 2) return [];
  var rows = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][COL['id']]) === String(id)) return splitTags_(rows[i][COL['標籤']]);
  }
  return [];
}

/* ---------- 圖片訊息（名片） ---------- */

function onImage_(ev, userId) {
  var st = getState_(userId);
  var set = ev.message.imageSet && Number(ev.message.imageSet.total) > 1 ? ev.message.imageSet : null;

  // 等背面：這張當背面合併
  if (!set && st && st.awaitingBack) {
    var img = fetchLineImage_(ev.message.id);
    var back = extractCardCore_(img.base64, img.mime, true).card;
    st.card = mergeCards_(st.card, back);
    st.awaitingBack = false;
    st.merged = true;
    st.matches = findMatches_(st.card);
    var mb = summaryMessage_(st, userId, '已合併正反面。');
    setState_(userId, st);
    reply_(ev, [mb]);
    return;
  }

  var entries = recognizeEntries_(ev);
  var msgId = String(ev.message.id);

  // 判斷是不是「多張」：一次選多張（imageSet），或上一張還沒處理又傳來新的一張
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var ask = false, q;
  try {
    q = getQueue_(userId);
    st = getState_(userId);
    var multi = !!set || !!st || q.items.length > 0 || entries.length > 1;
    if (multi) {
      if (st && !st.awaitingBack) { q.items.unshift({ card: st.card }); clearState_(userId); }
      var setId = set ? String(set.id || 'set') : '';
      entries.forEach(function (en) { en.msg = msgId; if (setId) en.set = setId; q.items.push(en); });
      q.mode = '';
      saveQueue_(userId, q);
      if (set) {
        // 以「照片」計數（一張照片可能有好幾張名片），同一組最後一張辨識完才問一次
        var photos = {};
        q.items.forEach(function (i) { if (i.set === setId) photos[i.msg] = 1; });
        ask = Object.keys(photos).length >= Number(set.total);
      } else {
        ask = true;
      }
      if (!ask) return; // 同一組還有照片在辨識，先不回覆
    }
  } finally {
    lock.releaseLock();
  }

  if (ask) { askQueue_(ev, userId, q); return; }

  // 單張：顯示卡片等確認
  var entry = entries[0];
  if (entry.err) { reply_(ev, [txt_(entry.err)]); return; }
  st = { card: entry.card, awaitingBack: false, merged: !!entry.merged };
  st.matches = findMatches_(st.card);
  var msg = summaryMessage_(st, userId, entry.merged ? '同一張照片裡的正反面已自動合併。' : '');
  setState_(userId, st);
  reply_(ev, [msg]);
}

/** 辨識一張照片（可能有好幾張名片）；失敗不丟例外，改回傳 [{ err }] */
function recognizeEntries_(ev) {
  try {
    var img = fetchLineImage_(ev.message.id);
    var r = extractCardCore_(img.base64, img.mime, true);
    var cards = (r.cards || []).map(function (x) { return x.card; }).filter(hasContent_);
    if (!cards.length) return [{ err: '看不清楚這張名片，請在光線充足處重拍，讓名片填滿畫面。' }];
    return pairCards_(cards).map(function (g) { return g.merged > 1 ? { card: g.card, merged: true } : { card: g.card }; });
  } catch (e) {
    console.error(e);
    return [{ err: '辨識失敗：' + (e && e.message ? e.message : '未知錯誤') }];
  }
}

/* ---------- 多張待處理（佇列） ---------- */

var QUEUE_TTL = 1800; // 30 分鐘

function getQueue_(userId) {
  var s = CacheService.getScriptCache().get('q_' + userId);
  var q = s ? JSON.parse(s) : null;
  return q && q.items ? q : { items: [], mode: '' };
}
function saveQueue_(userId, q) {
  if (!q.items.length) { clearQueue_(userId); return; }
  CacheService.getScriptCache().put('q_' + userId, fitCache_(q, 'items'), QUEUE_TTL);
}
function clearQueue_(userId) { CacheService.getScriptCache().remove('q_' + userId); }

/**
 * 暫存（CacheService）單筆上限 100KB。一次傳太多張時，超過的部分先不收，
 * 並記在 overflow，詢問時提醒使用者分批再傳，避免整批因為存不進去而失敗。
 */
var CACHE_MAX = 90000;
function fitCache_(obj, listField) {
  var s = JSON.stringify(obj);
  while (s.length > CACHE_MAX && obj[listField] && obj[listField].length) {
    obj[listField].pop();
    obj.overflow = (obj.overflow || 0) + 1;
    s = JSON.stringify(obj);
  }
  return s;
}
function inOneByOne_(userId) { var q = getQueue_(userId); return q.mode === 'one' && q.items.length > 0; }

/** 主動詢問：收到幾張、各是誰，要全部存還是一張張確認 */
/** 佇列裡同一人的正反面合併成一筆（錯誤項目保留原位） */
function pairQueue_(items) {
  var ok = items.filter(function (it) { return !it.err; });
  var bad = items.filter(function (it) { return it.err; });
  var groups = pairCards_(ok.map(function (it) { return it.card; }));
  var out = groups.map(function (g) {
    var base = ok[g.idx[0]];
    var it = { card: g.card };
    if (base.set) it.set = base.set;
    if (base.msg) it.msg = base.msg;
    if (g.merged > 1 || g.idx.some(function (k) { return ok[k].merged; })) it.merged = true;
    return it;
  });
  return out.concat(bad);
}

function askQueue_(ev, userId, q) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var cur = getQueue_(userId);
    var photos = cur.items.length;
    cur.items = pairQueue_(cur.items);
    saveQueue_(userId, cur);
    q = cur;
    q.photoCount = photos;
  } finally {
    lock.releaseLock();
  }
  var mergedN = q.items.filter(function (it) { return it.merged; }).length;
  var lines = ['收到 ' + q.items.length + ' 張名片' + (mergedN ? '（已自動把 ' + mergedN + ' 位的正反面合併成一筆）' : '') + '，要怎麼處理？', ''];
  q.items.forEach(function (it, i) {
    if (it.err) { lines.push((i + 1) + '. ⚠️ ' + (/看不清楚/.test(it.err) ? '看不清楚' : it.err)); return; }
    var seen = findMatches_(it.card).some(function (m) { return m.level === 'high'; });
    lines.push((i + 1) + '. ' + cardLabel_(it.card) + (it.merged ? '（正反面已合併）' : '') + (seen ? '（已見過，存檔會更新原資料）' : ''));
  });
  lines.push('');
  var evq = getEvent_(userId);
  lines.push(evq ? '📍 存檔會記上場合：' + eventLabel_(evq) : '📍 還沒設定場合。如果這些都是同一個場合拿到的，先按「🏷 設定場合」再存，每張都會記上。');
  lines.push('');
  lines.push('• 全部存：直接存進資料庫');
  lines.push('• 以後都直接存：這次全部存，之後多張也不再問（輸入「批次 關」可恢復）');
  lines.push('• 一張張確認：逐張看、可修改');
  var bad = q.items.filter(function (it) { return it.err; }).length;
  if (bad) lines.push('\n⚠️ 的 ' + bad + ' 張不會存，請重拍後再傳。');
  if (q.overflow) lines.push('\n⚠️ 一次太多張，有 ' + q.overflow + ' 張沒收到，處理完這批後請再傳一次剩下的。');
  var qb = [['全部存', '全部存'], ['以後都直接存', '以後都直接存'], ['一張張確認', '一張張確認']];
  qb.push(evq ? ['📍 改場合', '設定場合'] : ['🏷 設定場合', '設定場合']);
  qb.push(['取消全部', '取消全部']);
  replyOrPush_(ev, userId, [txt_(lines.join('\n'), qb)]);
}

function saveAllQueued_(ev, userId, remember) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var q;
  try { q = getQueue_(userId); clearQueue_(userId); } finally { lock.releaseLock(); }
  var st = getState_(userId);
  if (st && !st.awaitingBack) { q.items.unshift({ card: st.card }); clearState_(userId); }
  if (remember) setBatch_(userId, true);
  if (!q.items.length) {
    reply_(ev, [txt_((remember ? '已開啟批次模式：之後多張照片會直接存（輸入「批次 關」可恢復）。\n' : '') + '目前沒有待處理的名片。')]);
    return;
  }
  var meta = { uploader: uploaderName_(userId), event: getEvent_(userId) };
  var created = 0, updated = 0, skipped = 0, lines = [];
  q.items.forEach(function (it, i) {
    if (it.err) { skipped++; lines.push((i + 1) + '. ⚠️ 沒存（' + (/看不清楚/.test(it.err) ? '看不清楚' : it.err) + '）'); return; }
    try {
      var r = autoSaveCore_(it.card, meta);
      setLast_(userId, r.id);
      if (r.action === 'updated') { updated++; lines.push((i + 1) + '. 🔁 ' + cardLabel_(it.card) + '（已見過，已更新）'); }
      else { created++; lines.push((i + 1) + '. ✅ ' + cardLabel_(it.card)); }
    } catch (e) {
      skipped++; lines.push((i + 1) + '. ❌ ' + cardLabel_(it.card) + '：' + e.message);
    }
  });
  var head = '完成：新增 ' + created + ' 筆' + (updated ? '、更新 ' + updated + ' 筆' : '') + (skipped ? '、沒存 ' + skipped + ' 張' : '') + '。';
  var tail = remember ? '\n\n已開啟批次模式：之後多張照片會直接存（輸入「批次 關」可恢復）。' : '';
  reply_(ev, [txt_(head + '\n' + lines.join('\n') + tail + '\n\n輸入「最近 20」可檢查這批。', menuQuick_())]);
}

/** 取出下一張可用的名片顯示成卡片；prefix 是要先送的訊息（例如「已存入」） */
function showNext_(ev, userId, start, prefix) {
  var cur = getState_(userId);
  if (cur && !start) {
    // 已有一張在確認中（例如按了「下一張」），就再顯示它
    if (!prefix.length) { reply_(ev, [summaryMessage_(cur, userId, '這張還沒處理：')]); setState_(userId, cur); return; }
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var next = null, skipped = [], remaining = 0;
  try {
    var q = getQueue_(userId);
    if (start) q.mode = 'one';
    while (q.items.length && !next) {
      var it = q.items.shift();
      if (it.err) skipped.push(it.err); else next = it;
    }
    remaining = q.items.length;
    saveQueue_(userId, q);
  } finally {
    lock.releaseLock();
  }
  var msgs = prefix.slice();
  if (skipped.length) msgs.push(txt_('略過 ' + skipped.length + ' 張辨識不出來的，請重拍後再傳。'));
  if (!next) {
    if (!msgs.length || start) msgs.push(txt_('都處理完了。', menuQuick_()));
    reply_(ev, msgs.slice(0, 5));
    return;
  }
  var st = { card: next.card, awaitingBack: false, merged: !!next.merged };
  st.matches = findMatches_(st.card);
  msgs.push(summaryMessage_(st, userId, (next.merged ? '正反面已合併。' : '') + (remaining ? '還有 ' + remaining + ' 張待確認' : '最後一張')));
  setState_(userId, st);
  reply_(ev, msgs.slice(-5));
}

/* ---------- 批次（一次多張） ---------- */

function getBatch_(userId) { return PropertiesService.getScriptProperties().getProperty('BM_' + userId) === '1'; }
function setBatch_(userId, on) {
  var p = PropertiesService.getScriptProperties();
  if (on) p.setProperty('BM_' + userId, '1'); else p.deleteProperty('BM_' + userId);
}

/**
 * 批次模式（已選「以後都直接存」或 批次 開）：直接存，不詢問。
 * 一次選多張時，等同一組全部處理完才回一則總結（照片多時回覆代碼可能過期，所以失敗會改用推播）。
 */
function onImageBatch_(ev, userId) {
  var set = ev.message.imageSet && Number(ev.message.imageSet.total) > 1 ? ev.message.imageSet : null;
  var entries = recognizeEntries_(ev);

  if (!set) { replyOrPush_(ev, userId, [quote_(txt_(saveEntries_(userId, entries).join('\n')), ev)]); return; }

  // 一次多張：先收集同一組全部的辨識結果，最後一張到齊時配對正反面再一起存
  var key = 'bs_' + userId + '_' + String(set.id || 'set');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var done = null;
  try {
    var cache = CacheService.getScriptCache();
    var acc = JSON.parse(cache.get(key) || '{"photos":{},"items":[]}');
    acc.photos[String(ev.message.id)] = Number(set.index) || 0;
    entries.forEach(function (en) { en.i = Number(set.index) || 0; acc.items.push(en); });
    if (Object.keys(acc.photos).length >= Number(set.total)) { done = acc; cache.remove(key); }
    else cache.put(key, fitCache_(acc, 'items'), QUEUE_TTL);
  } finally {
    lock.releaseLock();
  }
  if (!done) return;
  done.items.sort(function (a, b) { return a.i - b.i; });
  var paired = pairQueue_(done.items);
  var lines = saveEntries_(userId, paired);
  var ok = lines.filter(function (l) { return /^✅/.test(l); }).length;
  var up = lines.filter(function (l) { return /^🔁/.test(l); }).length;
  var bad = lines.length - ok - up;
  var mergedN = paired.filter(function (it) { return it.merged; }).length;
  var head = set.total + ' 張照片處理完：新增 ' + ok + ' 筆' + (up ? '、更新 ' + up + ' 筆' : '') + (bad ? '、沒存 ' + bad + ' 張' : '') + '。' +
    (mergedN ? '（' + mergedN + ' 位的正反面已自動合併）' : '');
  replyOrPush_(ev, userId, [txt_(head + '\n' + lines.join('\n'), menuQuick_())]);
}

/** 存一張照片辨識出的名片，回傳每張一行的結果 */
function saveEntries_(userId, entries) {
  var meta = { uploader: uploaderName_(userId), event: getEvent_(userId) };
  return entries.map(function (en) {
    if (en.err) return '⚠️ 這張沒存：' + (/看不清楚/.test(en.err) ? '看不清楚，請重拍' : en.err);
    try {
      var r = autoSaveCore_(en.card, meta);
      setLast_(userId, r.id);
      if (r.action === 'updated') {
        var old = (r.matches || []).filter(function (m) { return m.level === 'high'; })[0] || {};
        return '🔁 已見過，已更新：' + cardLabel_(en.card) + '（最早由 ' + (old.uploader || '同事') + ' 於 ' + String(old.createdAt || '').slice(0, 10) + ' 存入）';
      }
      var low = (r.matches || []).filter(function (m) { return m.level === 'low'; })[0];
      return '✅ 已存：' + cardLabel_(en.card) + (en.merged ? '（正反面已合併）' : '') + (low ? '（提醒：資料庫有同名的人，' + (low.company || '公司不明') + '）' : '');
    } catch (e) {
      return '❌ 沒存：' + cardLabel_(en.card) + '，' + e.message;
    }
  });
}

function cardLabel_(c) {
  var nm = [c.name, c.name_en].filter(Boolean).join(' / ') || c.email || '（無姓名）';
  return nm + (c.company ? '｜' + c.company : '') + (c.title ? '｜' + c.title : '');
}

/** 回覆時引用使用者的那張照片，一次多張時才分得出哪個結果是哪張 */
function quote_(msg, ev) {
  var q = ev.message && ev.message.quoteToken;
  if (q) msg.quoteToken = q;
  return msg;
}

function hasContent_(c) {
  return !!(c.name || c.name_en || c.email || c.phone || c.mobile || c.company);
}

function fetchLineImage_(messageId) {
  var res = UrlFetchApp.fetch('https://api-data.line.me/v2/bot/message/' + encodeURIComponent(messageId) + '/content', {
    headers: { Authorization: 'Bearer ' + prop_('LINE_CHANNEL_TOKEN', '') }, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('無法取得圖片，請再傳一次');
  var blob = res.getBlob();
  return { base64: Utilities.base64Encode(blob.getBytes()), mime: blob.getContentType() || 'image/jpeg' };
}

/** 正反面合併：同欄位以正面為主；中英對照的欄位用「 / 」串起來，方便雙語搜尋 */
function mergeCards_(a, b) {
  var joinFields = { company: 1, title: 1, department: 1, address: 1 };
  var out = {};
  FIELDS.forEach(function (f) {
    var x = a[f] || '', y = b[f] || '';
    if (joinFields[f] && x && y && normName_(x).indexOf(normName_(y)) < 0 && normName_(y).indexOf(normName_(x)) < 0) out[f] = x + ' / ' + y;
    else out[f] = x || y;
  });
  return cleanCard_(out);
}

/* ---------- 訊息格式 ---------- */

/**
 * 辨識結果卡片（Flex Message）：欄位對齊、按鈕直接點。
 * 「修改」會在 LINE 裡開網頁表單，欄位已填好，改完按存即可。
 * 呼叫後要 setState_(userId, st)，因為修改連結的代碼存在 st 裡。
 */
function summaryMessage_(st, userId, note) {
  var c = st.card;
  var matches = st.matches || [];
  var high = matches.filter(function (m) { return m.level === 'high'; });
  var nm = [c.name, c.name_en].filter(Boolean).join(' / ');

  var body = [];
  if (note) body.push(fText(String(note).trim(), { size: 'xs', color: '#888888', wrap: true }));
  var evNow = userId ? getEvent_(userId) : '';
  if (evNow) body.push(fText('📍 會記上場合：' + eventLabel_(evNow), { size: 'xs', color: '#2F6FED', wrap: true }));
  body.push(fText(nm || '（沒有辨識到姓名）', { weight: 'bold', size: 'lg', wrap: true }));
  var rows = [['公司', c.company], ['部門', c.department], ['職稱', c.title], ['Email', c.email],
              ['電話', c.phone], ['手機', c.mobile], ['地址', c.address], ['網站', c.website]]
    .filter(function (p) { return p[1]; });
  if (rows.length) {
    body.push({ type: 'box', layout: 'vertical', spacing: 'xs', margin: 'md', contents: rows.map(function (p) {
      return { type: 'box', layout: 'baseline', spacing: 'sm', contents: [
        fText(p[0], { size: 'sm', color: '#888888', flex: 2 }),
        fText(p[1], { size: 'sm', flex: 6, wrap: true })
      ] };
    }) });
  }
  if (matches.length) {
    var warn = [fText(high.length ? '⚠️ 這個人可能已經見過' : '提醒：有同名的人，請確認', { weight: 'bold', size: 'sm', color: '#B54708', wrap: true })];
    matches.slice(0, 3).forEach(function (m) {
      warn.push(fText('• ' + (m.name || '') + (m.company ? '｜' + m.company : '') + '\n  ' + (m.uploader || '') + '，' +
        String(m.createdAt || '').slice(0, 10) + (m.event ? '，' + m.event : ''), { size: 'xs', color: '#B54708', wrap: true }));
    });
    body.push({ type: 'box', layout: 'vertical', spacing: 'xs', margin: 'lg', paddingAll: '10px',
      backgroundColor: '#FFFAEB', cornerRadius: '8px', contents: warn });
  }
  body.push(fText('有錯：按「修改」，或直接輸入「公司 正確名稱」｜不會用：輸入「說明」', { size: 'xxs', color: '#999999', margin: 'lg', wrap: true }));

  if (!st.cid) st.cid = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  var footer = [];
  if (high.length) {
    footer.push(pBtn('更新舊資料', 'upd', st.cid, 'primary'));
    footer.push(pBtn('另存新筆', 'new', st.cid, 'secondary'));
  } else {
    footer.push(pBtn('存', 'save', st.cid, 'primary'));
  }
  var url = editUrl_(st, userId);
  var row = [];
  if (url) row.push({ type: 'button', style: 'secondary', height: 'sm', action: { type: 'uri', label: '修改', uri: url } });
  if (!st.merged) row.push(pBtn('有背面', 'back', st.cid, 'secondary'));
  row.push(pBtn('取消', 'cancel', st.cid, 'secondary'));
  footer.push({ type: 'box', layout: 'horizontal', spacing: 'sm', contents: row });

  return {
    type: 'flex',
    altText: ('已辨識：' + (nm || c.email || '名片') + (high.length ? '（可能已經見過）' : '')).slice(0, 380),
    contents: {
      type: 'bubble',
      body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: body },
      footer: { type: 'box', layout: 'vertical', spacing: 'sm', contents: footer }
    }
  };
}

function fText(t, o) {
  var m = { type: 'text', text: String(t || ' ').slice(0, 2000) };
  Object.keys(o || {}).forEach(function (k) { m[k] = o[k]; });
  return m;
}
/** 卡片按鈕：送出 postback（帶卡片代碼），聊天室仍顯示按鈕文字 */
function pBtn(label, act, cid, style) {
  return { type: 'button', style: style, height: 'sm',
    action: { type: 'postback', label: label, data: 'a=' + act + '&c=' + cid, displayText: label } };
}

function fBtn(label, text, style) {
  return { type: 'button', style: style, height: 'sm', action: { type: 'message', label: label, text: text } };
}

/* ---------- 在 LINE 裡開網頁修改 ---------- */

function webUrl_() {
  var u = prop_('WEB_URL', '');
  if (u) return u;
  try { u = ScriptApp.getService().getUrl() || ''; } catch (e) { u = ''; }
  return /\/exec$/.test(u) ? u : '';
}

/** 產生（或沿用）這張名片的修改代碼，10 分鐘有效；代碼本身就是通行證，所以要夠長、不可猜 */
function editUrl_(st, userId) {
  var base = webUrl_();
  if (!base || !userId) return '';
  if (!st.editToken) st.editToken = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('pe_' + st.editToken, userId, STATE_TTL);
  return base + '?edit=' + st.editToken;
}

function pendingByToken_(token) {
  if (!/^[0-9a-f]{40,}$/i.test(String(token || ''))) throw new Error('連結無效');
  var userId = CacheService.getScriptCache().get('pe_' + token);
  var st = userId && getState_(userId);
  if (!st || st.editToken !== token) throw new Error('這張名片已經存檔或已逾時（10 分鐘），請回到 LINE 重新傳照片。');
  return { userId: userId, st: st };
}

/** 網頁：讀取待確認的名片（給修改表單用） */
function getPending(token) {
  var p = pendingByToken_(token);
  var et = eventAndTags_(getEvent_(p.userId));
  return {
    card: p.st.card,
    matches: findMatches_(p.st.card),
    uploader: uploaderName_(p.userId),
    event: et.event,
    tags: tagList_(),
    presetTags: p.st.existingId ? currentTags_(p.st.existingId) : et.tags,
    existing: !!p.st.existingId
  };
}

/** 網頁：取消這張（不存），回傳還剩幾張待確認 */
function cancelPending(token) {
  var p = pendingByToken_(token);
  clearState_(p.userId);
  markDone_(p.st.cid, '「' + cardLabel_(p.st.card) + '」已經在表單取消，沒有存。');
  CacheService.getScriptCache().remove('pe_' + token);
  return { remaining: getQueue_(p.userId).items.length };
}

/** 網頁：存檔（mode 'auto' / 'new' / 'update'） */
function savePending(token, card, tags, mode, updateId) {
  var p = pendingByToken_(token);
  // 從搜尋結果按「✏️ 修改資料」進來的：一律更新那一筆，不記上目前場合（Notes.gs）
  if (p.st.existingId) { mode = 'update'; updateId = p.st.existingId; }
  var res = saveCore_(card, { uploader: uploaderName_(p.userId), event: p.st.existingId ? '' : getEvent_(p.userId), tags: tags }, mode, updateId);
  clearState_(p.userId);
  markDone_(p.st.cid, '「' + cardLabel_(card) + '」已經在表單存好了。');
  CacheService.getScriptCache().remove('pe_' + token);
  setLast_(p.userId, res.id);
  res.remaining = getQueue_(p.userId).items.length;
  return res;
}

/**
 * 搜尋結果：每人一張卡片（可左右滑），手機可直接撥、Email 與整筆資料一鍵複製、存到手機通訊錄。
 * 超過 10 筆（卡片上限）時改用文字清單。
 */
function resultsMessage_(rows, emptyText, what) {
  if (!rows.length) return txt_(emptyText);
  if (rows.length > 10) return txt_(formatResults_(rows, emptyText));
  var bubbles = rows.map(contactBubble_);
  return {
    type: 'flex',
    altText: ('找到 ' + rows.length + ' 筆' + (what ? '（' + what + '）' : '') + '：' +
      rows.map(function (r) { return [r.name, r.name_en].filter(Boolean).join(' '); }).join('、')).slice(0, 380),
    contents: { type: 'carousel', contents: bubbles }
  };
}

/** 地址 → Google 地圖導航網址（中英並列時只取前面那段，避免網址太長） */
function navUri_(addr, company) {
  var a = addrMain_(addr);
  if (!a) return '';
  // Google 地圖會丟掉樓層和房號，乾脆不送，找地點比較準（2026-12-05）
  var cut = a.search(ADDR_FLOOR_RE);
  if (cut < 0) cut = a.search(ADDR_ROOM_RE);
  if (cut > 5) a = a.slice(0, cut);
  // 去掉郵遞區號和縣市前面的地標名稱（例如「100 某某大樓 台北市…」→「台北市…」），Google 才不會亂配（2026-12-05）
  var city = a.search(/(?:台北|臺北|新北|桃園|台中|臺中|台南|臺南|高雄|基隆|新竹|苗栗|彰化|南投|雲林|嘉義|屏東|宜蘭|花蓮|台東|臺東|澎湖|金門|連江)[市縣]/);
  if (city > 0) a = a.slice(city);
  a = a.replace(/^\s*\d{3,6}(?:-\d{1,3})?\s*/, '');
  a = a.replace(/[\s,，、(（]+$/, '').slice(0, 120);
  // 前面加公司中文名：同一棟有好幾家時，Google 才會配到這家公司，而不是隔壁樓層的別家（實測 OK）
  var co = String(company || '').split(/\s*\/\s*|\n/)[0].replace(/[（(].*?[)）]/g, '').trim().slice(0, 40);
  if (co && a.indexOf(co) < 0) a = co + ' ' + a;
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(a);
}

var ADDR_BLDG_RE = /[A-Za-z0-9一二三四五六七八九十]+\s*[棟座館]/;
var ADDR_FLOOR_RE = /(?:B\d+|\d+|[一二三四五六七八九十]+)\s*(?:樓|F(?![a-z]))(?:\s*之\s*[A-Za-z0-9]+)?/i;
var ADDR_ROOM_RE = /(?:[A-Za-z]?\d+[A-Za-z]?|[A-Za-z]{1,2}|[一二三四五六七八九十]+)\s*室/;

/** 中英並列的地址只取前面（中文）那段 */
function addrMain_(addr) {
  return String(addr || '').trim().split(/\s+\/\s+|\n/)[0].trim();
}

/** 從地址抓出「E棟 5樓 502室」這一小段；導航會丟掉，所以另外顯示在卡片上 */
function floorOf_(addr) {
  var a = addrMain_(addr), out = [];
  [ADDR_BLDG_RE, ADDR_FLOOR_RE, ADDR_ROOM_RE].forEach(function (re) {
    var m = a.match(re); if (m) out.push(m[0].replace(/\s+/g, ''));
  });
  return out.join(' ');
}

function contactBubble_(r) {
  var nm = [r.name, r.name_en].filter(Boolean).join(' / ') || r.email || '（無姓名）';
  var body = [nameWithNote_(nm, r)];   // 名字旁顯示備註（Notes.gs）
  // 公司一行、部門職稱一行，比較好掃讀（2026-12-05）
  if (r.company) body.push(fText(r.company, { size: 'sm', color: '#333333', weight: 'bold', wrap: true }));
  var sub = [r.department, r.title].filter(Boolean).join('｜');
  if (sub) body.push(fText(sub, { size: 'sm', color: '#555555', wrap: true }));

  var rows = [];
  // 點電話直接撥號；點 Email 複製（LINE 的按鈕不支援直接開郵件）
  [['手機', r.mobile], ['電話', r.phone]].forEach(function (p) {
    if (!p[1]) return;
    var t = fText(p[1], { size: 'sm', color: '#2F6FED', flex: 6, wrap: true, decoration: 'underline' });
    var uri = telUri_(p[1]);
    if (uri) t.action = { type: 'uri', label: '撥打', uri: uri };
    rows.push({ type: 'box', layout: 'baseline', spacing: 'sm', contents: [fText(p[0], { size: 'sm', color: '#666666', flex: 2 }), t] });
  });
  if (r.email) {
    var te = fText(r.email, { size: 'sm', color: '#2F6FED', flex: 6, wrap: true, decoration: 'underline' });
    te.action = { type: 'clipboard', label: '複製', clipboardText: String(r.email).slice(0, 1000) };
    rows.push({ type: 'box', layout: 'baseline', spacing: 'sm', contents: [fText('Email', { size: 'sm', color: '#666666', flex: 2 }), te] });
  }
  var fl = floorOf_(r.address);   // 導航不會帶到幾樓幾室，所以列在這裡
  if (fl) rows.push({ type: 'box', layout: 'baseline', spacing: 'sm', contents: [fText('樓層', { size: 'sm', color: '#666666', flex: 2 }), fText('📍 ' + fl, { size: 'sm', color: '#333333', flex: 6, wrap: true })] });
  if (rows.length) body.push({ type: 'box', layout: 'vertical', spacing: 'xs', margin: 'md', contents: rows });
  if (rows.length) body.push(fText('點電話直接撥號・點 Email 直接複製', { size: 'xs', color: '#888888', wrap: true }));

  body.push({ type: 'separator', margin: 'md' });
  body.push(fText((r.uploader || '同事') + ' 存入 · ' + String(r.createdAt || '').slice(0, 10), { size: 'xs', color: '#777777', margin: 'md', wrap: true }));
  if (r.eventShow) body.push(fText(r.eventShow, { size: 'xs', color: '#777777', wrap: true }));
  if (r.tags) body.push(fText('🏷 ' + r.tags, { size: 'xs', color: '#2F6FED', wrap: true }));
  noteLines_(r).forEach(function (x) { body.push(x); });

  // 按鈕兩兩一排，卡片才不會長到一個畫面放不下（2026-12-05）
  var btns = [];
  var call = telUri_(r.mobile) || telUri_(r.phone);
  if (call) btns.push({ type: 'button', style: 'primary', height: 'sm', action: { type: 'uri', label: '📞 打電話', uri: call } });
  var nav = navUri_(r.address, r.company);
  if (nav) btns.push({ type: 'button', style: 'primary', color: '#2F6FED', height: 'sm', action: { type: 'uri', label: '📍 導航', uri: nav } });
  // 寄 Email：LINE 不支援 mailto，改開小頁面再打開郵件 App；Email 文字本身點一下就是複製
  var mu = r.email ? mailUrl_(r.email) : '';
  if (mu) btns.push({ type: 'button', style: 'secondary', height: 'sm', action: { type: 'uri', label: '✉️ 寄信', uri: mu } });
  else if (r.email) btns.push({ type: 'button', style: 'secondary', height: 'sm', action: { type: 'clipboard', label: '複製 Email', clipboardText: String(r.email).slice(0, 1000) } });
  btns.push({ type: 'button', style: 'secondary', height: 'sm', action: { type: 'clipboard', label: '複製資料', clipboardText: contactText_(r).slice(0, 1000) || nm } });
  if (r.vcf) btns.push({ type: 'button', style: 'secondary', height: 'sm', action: { type: 'uri', label: '存通訊錄', uri: r.vcf } });
  var eb = editBtn_(r); if (eb) { eb.action.label = '✏️ 修改'; btns.push(eb); }
  var nb = noteBtn_(r, nm); if (nb) { nb.action.label = '📝 備註'; btns.push(nb); }
  var foot = [];
  for (var i = 0; i < btns.length; i += 2) {
    var pair = btns.slice(i, i + 2);
    pair.forEach(function (x) { x.flex = 1; });
    foot.push({ type: 'box', layout: 'horizontal', spacing: 'sm', contents: pair });
  }

  return {
    type: 'bubble', size: 'kilo',
    body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: body },
    footer: { type: 'box', layout: 'vertical', spacing: 'sm', contents: foot }
  };
}

function formatResults_(rows, emptyText) {
  if (!rows.length) return emptyText;
  return rows.map(function (r) {
    var nm = [r.name, r.name_en].filter(Boolean).join(' / ');
    var l = [nm + noteTag_(r) + (r.title ? '｜' + r.title : '')];
    if (r.company) l.push(r.company);
    var contact = [r.email, r.mobile, r.phone].filter(Boolean).join('｜');
    if (contact) l.push(contact);
    l.push((r.uploader || '同事') + ' 存入，' + String(r.createdAt || '').slice(0, 10) + (r.eventShow ? '\n' + r.eventShow : ''));
    if (r.tags) l.push('🏷 ' + r.tags);
    return l.join('\n');
  }).join('\n\n');
}

/** quick: [[label, text], ...] */
function txt_(text, quick) {
  var m = { type: 'text', text: String(text).slice(0, 4900) };
  if (quick && quick.length) {
    m.quickReply = { items: quick.slice(0, 13).map(function (q) {
      if (!Array.isArray(q)) return { type: 'action', action: q };
      return { type: 'action', action: { type: 'message', label: q[0].slice(0, 20), text: q[1] } };
    }) };
  }
  return m;
}

function reply_(ev, messages) {
  try {
    messages = decorate_(messages);
    var res = sendReply_(ev.replyToken, messages);
    // 引用失效時（例如照片已被收回）改成不引用再送一次
    if (res.getResponseCode() === 400 && messages.some(function (m) { return m.quoteToken; })) {
      messages.forEach(function (m) { delete m.quoteToken; });
      res = sendReply_(ev.replyToken, messages);
    }
    if (res.getResponseCode() !== 200) { console.error('LINE reply failed', res.getResponseCode(), res.getContentText()); return false; }
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

/** 加上引導：久沒用的提醒、以及沒有按鈕時補上功能按鈕列 */
function decorate_(messages) {
  messages = messages.filter(Boolean);
  if (GUIDE.tip && messages.length < 5) { messages.unshift(txt_(GUIDE.tip)); GUIDE.tip = ''; }
  var last = messages[messages.length - 1];
  if (!last) return messages;
  if (!last.quickReply) {
    last.quickReply = txt_('x', GUIDE.menu ? menuQuick_() : [TUTORIAL_BTN]).quickReply;
  } else {
    // 訊息本身已有按鈕（例如選標籤、全部存）：也補上「新手教學」，讓它永遠看得到
    var items = last.quickReply.items;
    var has = items.some(function (i) { return i.action && i.action.text === '新手教學'; });
    if (!has && items.length < 13) items.push({ type: 'action', action: { type: 'message', label: TUTORIAL_BTN[0], text: TUTORIAL_BTN[1] } });
  }
  return messages;
}

/** 回覆失敗（例如一次很多張、處理太久，回覆代碼過期）時改用推播送出，避免使用者等不到詢問 */
function replyOrPush_(ev, userId, messages) {
  if (reply_(ev, messages)) return true;
  try {
    var res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + prop_('LINE_CHANNEL_TOKEN', '') },
      payload: JSON.stringify({ to: userId, messages: messages.map(function (m) { delete m.quoteToken; return m; }) }),
      muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) console.error('LINE push failed', res.getResponseCode(), res.getContentText());
    return res.getResponseCode() === 200;
  } catch (e) {
    console.error(e);
    return false;
  }
}

function sendReply_(replyToken, messages) {
  return UrlFetchApp.fetch(LINE_REPLY_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + prop_('LINE_CHANNEL_TOKEN', '') },
    payload: JSON.stringify({ replyToken: replyToken, messages: messages }),
    muteHttpExceptions: true
  });
}

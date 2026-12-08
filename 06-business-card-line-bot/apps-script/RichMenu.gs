/**
 * LINE 圖文選單（Rich Menu）— 聊天室下方「選單 ▲」點開會往上展開 6 格按鈕
 *
 * 不用改原本的程式：6 個按鈕送出的都是機器人本來就認得的指令
 *   拍名片 → 開相機　　選照片 → 開相簿多選
 *   找人 → 「怎麼找人」　我存的 → 「我存的」　標籤 → 「標籤」　怎麼用 → 「說明」
 *
 * 一次性設定：
 *   1. Apps Script 新增指令碼檔，取名 RichMenu，整份貼上
 *   2. 把 richmenu_2500x1686.png 上傳到 Google Drive，複製檔案 ID
 *      （網址 https://drive.google.com/file/d/【這一段】/view）
 *   3. 指令碼屬性新增 RICHMENU_IMAGE_ID ＝ 上面那段 ID
 *   4. appsscript.json 的 oauthScopes 加一行（讀 Drive 上的選單圖要用）：
 *        "https://www.googleapis.com/auth/drive.readonly"
 *   5. 上方函式選單選 setupRichMenu → 執行（會要求重新授權，按允許）
 *   6. 手機關掉 LINE 聊天室再打開，下方就會出現「選單 ▲」
 * 選單設定在 LINE 那邊，不用重新部署網頁應用程式。
 */

/**
 * 安全：setupRichMenu／removeRichMenu 要留在編輯器「執行」選單給架設的人用，所以名稱不加底線；
 * 但沒有底線的函式網頁上的人也能用 google.script.run 呼叫，因此開頭先檢查「是不是部署者本人」。
 * 依據 Google 官方說明（Session）：網頁應用程式設「以我的身分執行」時，網頁訪客取不到 email
 * （同網域的人則是他自己的 email），不會等於部署者；部署者自己在編輯器執行時兩者相同。
 */
function requireOwner_() {
  var active = '', effective = '';
  try { active = Session.getActiveUser().getEmail() || ''; } catch (e) {}
  try { effective = Session.getEffectiveUser().getEmail() || ''; } catch (e) {}
  if (!active || active !== effective) throw new Error('這個功能只能由架設的人在 Apps Script 編輯器執行');
}

function lineApi_(method, url, payload, contentType) {
  var token = prop_('LINE_CHANNEL_TOKEN', '');
  if (!token) throw new Error('找不到指令碼屬性 LINE_CHANNEL_TOKEN');
  var opt = { method: method, headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
  if (payload !== undefined) {
    opt.contentType = contentType || 'application/json';
    opt.payload = contentType ? payload : JSON.stringify(payload);
  }
  var res = UrlFetchApp.fetch(url, opt);
  var code = res.getResponseCode();
  if (code >= 300) throw new Error('LINE API ' + code + '：' + res.getContentText());
  var t = res.getContentText();
  return t ? JSON.parse(t) : {};
}

/** 建立選單、上傳圖片、設為所有人的預設選單；舊的選單會一併移除，可以重複執行 */
function setupRichMenu() {
  requireOwner_();
  var imgId = prop_('RICHMENU_IMAGE_ID', '');
  if (!imgId) throw new Error('請先在指令碼屬性填 RICHMENU_IMAGE_ID（Drive 上選單圖片的檔案 ID）');
  var blob = DriveApp.getFileById(imgId).getBlob();
  if (blob.getBytes().length > 1000000) throw new Error('圖片超過 1MB，LINE 不接受');

  var W = [0, 833, 1667, 2500], H = [0, 843, 1686];
  function box(c, r) { return { x: W[c], y: H[r], width: W[c + 1] - W[c], height: H[r + 1] - H[r] }; }
  function msg(label, text) { return { type: 'message', label: label, text: text }; }

  var menu = {
    size: { width: 2500, height: 1686 },
    selected: true,               // 一進聊天室就展開；改 false 則預設收合，只看到下方「選單 ▲」
    name: 'card-menu-' + APP_VERSION,
    chatBarText: '選單 ▲',
    areas: [
      { bounds: box(0, 0), action: { type: 'uri', label: '拍名片', uri: 'https://line.me/R/nv/camera/' } },
      { bounds: box(1, 0), action: { type: 'uri', label: '選照片', uri: 'https://line.me/R/nv/cameraRoll/multi' } },
      { bounds: box(2, 0), action: msg('找人', '怎麼找人') },
      { bounds: box(0, 1), action: msg('我存的', '我存的') },
      { bounds: box(1, 1), action: msg('標籤', '標籤') },
      { bounds: box(2, 1), action: msg('怎麼用', '說明') }
    ]
  };

  var old = lineApi_('get', 'https://api.line.me/v2/bot/richmenu/list').richmenus || [];
  var id = lineApi_('post', 'https://api.line.me/v2/bot/richmenu', menu).richMenuId;
  lineApi_('post', 'https://api-data.line.me/v2/bot/richmenu/' + id + '/content', blob.getBytes(), blob.getContentType() || 'image/png');
  lineApi_('post', 'https://api.line.me/v2/bot/user/all/richmenu/' + id);
  old.forEach(function (m) { lineApi_('delete', 'https://api.line.me/v2/bot/richmenu/' + m.richMenuId); });
  Logger.log('完成：選單 ' + id + ' 已設為預設，移除舊選單 ' + old.length + ' 個');
  return id;
}

/** 不想要選單時執行：取消預設選單 */
function removeRichMenu() {
  requireOwner_();
  lineApi_('delete', 'https://api.line.me/v2/bot/user/all/richmenu');
  Logger.log('已取消預設選單');
}

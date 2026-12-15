/**
 * 말로 만드는 운동장 - 출석 기록 저장소 (구글 시트 + Apps Script)
 * 설치 방법은 README.md의 "반 전체 출석을 한곳에 모으기"를 보세요.
 */
const SHEET = '출석';
const ZONE = 'Asia/Seoul';
const DAILY_LIMIT = 200; // 하루에 받을 수 있는 출석 수

function doGet() {
  return reply_({ ok: true, members: members_(rows_()) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const q = JSON.parse(e.postData.contents);
    const nick = String(q.nick || '').normalize('NFC').trim();
    const sport = Number(q.sport);
    if (q.action !== 'checkin') return reply_({ ok: false, error: 'action' });
    if (!/^[가-힣a-zA-Z0-9]{2,8}$/.test(nick) || /^[0-9]+$/.test(nick)) return reply_({ ok: false, error: 'nick' });
    if (!(sport >= 0 && sport <= 7 && sport % 1 === 0)) return reply_({ ok: false, error: 'sport' });

    const now = new Date();
    const day = Utilities.formatDate(now, ZONE, 'yyyy-MM-dd');
    const rows = rows_();
    const today = rows.filter(function (r) { return r[0] === day; });
    const dup = today.some(function (r) { return r[2] === nick; });
    if (!dup) {
      if (today.length >= DAILY_LIMIT) return reply_({ ok: false, error: 'limit' });
      const row = [day, Utilities.formatDate(now, ZONE, 'HH:mm:ss'), nick, String(sport)];
      const sh = sheet_();
      sh.getRange(sh.getLastRow() + 1, 1, 1, 4).setNumberFormat('@').setValues([row]);
      rows.push(row);
    }
    return reply_({ ok: true, dup: dup, members: members_(rows) });
  } catch (err) {
    return reply_({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.getRange(1, 1, 1, 4).setValues([['날짜', '시각', '닉네임', '종목 번호']]);
  }
  return sh;
}

function rows_() {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, 4).getDisplayValues().filter(function (r) { return r[0] && r[2]; }) : [];
}

function members_(rows) {
  const map = new Map();
  rows.forEach(function (r) {
    const m = map.get(r[2]) || { n: r[2], s: 0, days: new Set(), last: '' };
    m.days.add(r[0]);
    m.s = Number(r[3]) || 0;
    if (r[0] > m.last) m.last = r[0];
    map.set(r[2], m);
  });
  return Array.from(map.values()).map(function (m) { return { n: m.n, s: m.s, c: m.days.size, last: m.last }; });
}

function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

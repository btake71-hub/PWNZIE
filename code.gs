/**
 * Pwnzie — global leaderboard backend (Google Apps Script)
 * Pairs with pwnzie.org. Bind this script to a Google Sheet.
 *
 * ── Setup ────────────────────────────────────────────────────────────────
 *  1. Create a Google Sheet.  Extensions → Apps Script.  Paste this whole file.
 *  2. Deploy → New deployment → type "Web app".
 *       Execute as:      Me
 *       Who has access:  Anyone
 *     Copy the /exec URL it gives you.
 *  3. Paste that URL into  LEADERBOARD_URL  near the top of index.html,
 *     then redeploy the site.
 *
 *  Reads use JSONP (GET ?callback=fn) so the browser can fetch cross-origin.
 *  Writes are a plain-text POST (no CORS preflight); the response is opaque
 *  to the page, so the site just re-reads the board after submitting.
 * ─────────────────────────────────────────────────────────────────────────
 */

// The canonical flags. A submission only counts a flag if it matches one of
// these EXACTLY — so a score has to come from flags actually captured in the
// range, not a number someone typed. (Note: the flags also live in the site's
// client JS, so this raises the bar rather than making it uncheatable — it's a
// social wall of fame, not a hardened competition.)
const FLAGS = {
  c1: 'FLAG{t4utology_walked_right_in}',
  c2: 'FLAG{f0rged_my_own_admin_badge}',
  c3: 'FLAG{2003_was_never_mine_to_read}',
  c4: 'FLAG{reflected_str41ght_to_exec}',
  c5: 'FLAG{fetched_the_forbidden_host}',
  c6: 'FLAG{broke_out_of_the_p1ng}',
  c7: 'FLAG{climbed_out_to_etc_passwd}',
  c8: 'FLAG{seven_times_seven_is_rce}',
  c9: 'FLAG{external_entity_spilled_it}',
  c10: 'FLAG{alg_none_walked_right_in}'
};
const TOTAL = Object.keys(FLAGS).length;
const SHEET_NAME = 'leaderboard';
const MAX_HANDLE = 24;

function sheet_() {
  // Prefer an explicit Sheet ID from Script Properties (SS_ID) — the standalone
  // pattern. Fall back to the bound spreadsheet if the script was created from
  // inside a Sheet. Works either way.
  const ssid = PropertiesService.getScriptProperties().getProperty('SS_ID');
  const ss = ssid ? SpreadsheetApp.openById(ssid) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('No spreadsheet found: set an SS_ID script property, or bind this script to a Sheet.');
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['handle', 'flags', 'lastCount', 'firstSeen', 'bestAt']);
  }
  return sh;
}

// Trim, cap length, strip control characters, and neutralize spreadsheet
// formula injection (a handle starting with = + - @ would run as a formula).
function cleanHandle_(raw) {
  let h = String(raw == null ? '' : raw).replace(/[\u0000-\u001F\u007F]/g, '').trim();
  h = h.slice(0, MAX_HANDLE);
  if (!h) h = 'anon';
  if (/^[=+\-@]/.test(h)) h = "'" + h;
  return h;
}

// Count how many submitted strings are genuine flags (deduped by which flag).
function verifyFlags_(submitted) {
  const valid = {};
  Object.keys(FLAGS).forEach(function (k) { valid[FLAGS[k]] = true; });
  const hit = {};
  (Array.isArray(submitted) ? submitted : []).forEach(function (s) {
    const t = String(s || '').trim();
    if (valid[t]) hit[t] = true;
  });
  return Object.keys(hit).length;
}

function readBoard_() {
  const sh = sheet_();
  const rows = sh.getDataRange().getValues();
  rows.shift(); // drop header
  const board = rows
    .filter(function (r) { return r[0] !== '' && r[0] != null; })
    .map(function (r) {
      return {
        handle: String(r[0]),
        flags: Number(r[1]) || 0,
        when: r[4] ? new Date(r[4]).getTime() : 0
      };
    });
  // most flags first, then whoever reached that count earliest
  board.sort(function (a, b) {
    if (b.flags !== a.flags) return b.flags - a.flags;
    return a.when - b.when;
  });
  return board.slice(0, 100).map(function (r, i) {
    return { rank: i + 1, handle: r.handle, flags: r.flags, total: TOTAL };
  });
}

// JSONP read:  GET ...?callback=fn   →   fn({ ok, total, board:[...] })
function doGet(e) {
  const cb = (e && e.parameter && e.parameter.callback) ? e.parameter.callback : '';
  const payload = { ok: true, total: TOTAL, board: readBoard_() };
  const json = JSON.stringify(payload);
  if (cb && /^[\w.$]{1,64}$/.test(cb)) {
    return ContentService
      .createTextOutput(cb + '(' + json + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

// Submit:  POST (text/plain) body = { handle, flags:[ "FLAG{...}", ... ] }
// Upserts the verified count for that handle; a score only ever moves up.
function doPost(e) {
  let data = {};
  try { data = JSON.parse(e.postData.contents); } catch (err) { data = {}; }
  const handle = cleanHandle_(data.handle);
  const count = verifyFlags_(data.flags);

  const sh = sheet_();
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const rows = sh.getDataRange().getValues();
    const now = new Date();
    let found = -1;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).toLowerCase() === handle.toLowerCase()) { found = i; break; }
    }
    if (found === -1) {
      sh.appendRow([handle, count, count, now, now]);
    } else {
      const prev = Number(rows[found][1]) || 0;
      const best = Math.max(prev, count);
      const bestAt = (count > prev) ? now : (rows[found][4] || now);
      sh.getRange(found + 1, 2).setValue(best);      // flags (best)
      sh.getRange(found + 1, 3).setValue(count);     // lastCount
      sh.getRange(found + 1, 5).setValue(bestAt);    // bestAt
    }
  } finally {
    lock.releaseLock();
  }

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, handle: handle, flags: count, total: TOTAL }))
    .setMimeType(ContentService.MimeType.JSON);
}

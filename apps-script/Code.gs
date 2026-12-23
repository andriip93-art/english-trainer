/**
 * Business English Trainer: progress sync backend.
 * Lives inside the vocabulary_v2 spreadsheet (Extensions > Apps Script) and keeps one tab, "Progress".
 *
 * Tab layout (created automatically): key | json | u | sv
 *   c|<deck>|<id>   one spaced-repetition card        (last write wins, by u = card update time)
 *   l|<YYYY-MM-DD>  one day of the activity log        (merged field by field, highest number wins)
 *   g               synced settings                    (last write wins)
 *   sv = server time of the last change, used so each device only downloads what is new.
 *
 * Setup: Project Settings > Script Properties, add:
 *          TOKEN       a long random string (the app asks for it once per device)
 *          GEMINI_KEY       your Gemini API key (paid project: no training on your data)   optional
 *          GEMINI_FREE_KEY  key from a free-tier project; the app tries it first, then GEMINI_KEY   optional
 *          GROQ_KEY    your Groq API key (backup for text analysis)                    optional
 *        Then Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 *        Copy the /exec URL into the app (Settings > Sync). After editing this file later use
 *        Deploy > Manage deployments > Edit > Version: New version, so the URL stays the same.
 *
 * Errors tab (created automatically): one row per mistake from Speak (Mode 3) and Drills (Mode 4), used by
 * Fix My Errors (Mode 5). Action "errors" appends new rows (deduplicated by key) and updates status;
 * action "errorsGet" returns them. Columns: key | date | mode | task | code | type | wrong | fix | why_ru |
 * context | target | level | status | updated. status: open, drilled, fixed. Safe to filter, sort and pivot.
 *
 * Private storage (optional, recommended when the spreadsheet is shared by link): the app reads the dictionaries from a sheet that
 * anyone with the link can open, so the learner's own data (Errors, Progress) should not live there. Steps, in this order:
 *   1. Paste this file, save, then Deploy > Manage deployments > Edit > Version: New version. The URL stays the same.
 *   2. Choose the function moveToPrivate and press Run (Google asks for permission once). It creates the private spreadsheet
 *      "English Trainer private data", copies both tabs, compares every cell and only then switches the app to the copy.
 *   3. Open the app and let it sync once.
 *   4. Run removePublicCopy. It refuses to delete anything until it has seen the app write to the private file and has
 *      brought over whatever is newer in the public tabs.
 * To go back, delete the script property PRIVATE_ID: the script uses the tabs of this spreadsheet again.
 *
 * Key vault: action "keys" hands the AI keys to a device that knows the TOKEN, so each phone or laptop
 * gets them automatically and nobody types a key twice. Keys never live in the repo or in the sheet.
 */
const TOKEN_FALLBACK = 'CHANGE_ME_TO_A_LONG_RANDOM_STRING';   // used only if the TOKEN script property is not set
function token_() { return PropertiesService.getScriptProperties().getProperty('TOKEN') || TOKEN_FALLBACK; }
const TAB = 'Progress';
const ERR_TAB = 'Errors';
const ERR_COLS = ['key', 'date', 'mode', 'task', 'code', 'type', 'wrong', 'fix', 'why_ru', 'context', 'target', 'level', 'status', 'updated'];

// Where Errors and Progress live: the private spreadsheet after moveToPrivate(), otherwise this one
const PRIVATE_NAME = 'English Trainer private data';
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function store_() { const id = prop_('PRIVATE_ID'); return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive(); }

function moveToPrivate() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('PRIVATE_ID')) { console.log('Already private: ' + store_().getUrl()); return; }
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const src = SpreadsheetApp.getActive(), dst = SpreadsheetApp.create(PRIVATE_NAME), first = dst.getSheets()[0];
    // Dates are read in the time zone of the file: a new file with another zone would shift every date by a day
    dst.setSpreadsheetTimeZone(src.getSpreadsheetTimeZone());
    dst.setSpreadsheetLocale(src.getSpreadsheetLocale());
    SpreadsheetApp.flush();
    [ERR_TAB, TAB].forEach(function (name) {
      const s = src.getSheetByName(name); if (!s) return;
      const c = s.copyTo(dst).setName(name);
      SpreadsheetApp.flush();
      const a = s.getDataRange().getValues(), b = c.getDataRange().getValues();
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if (JSON.stringify(a[i]) === JSON.stringify(b[i])) continue;
        const x = a[i] || [], y = b[i] || [], j = Math.max(0, x.findIndex(function (v, k) { return JSON.stringify(v) !== JSON.stringify(y[k]); }));
        dst.rename('FAILED COPY, delete me');   // the real name must belong only to a finished copy
        throw new Error('The copy of ' + name + ' differs at row ' + (i + 1) + ', column ' + (j + 1) + ' (types: ' + typeof x[j] + ' / ' + typeof y[j] + '; sizes: ' + a.length + 'x' + x.length + ' / ' + b.length + 'x' + y.length + '). Nothing was switched. Delete the file "FAILED COPY, delete me".');
      }
    });
    if (dst.getSheets().length > 1) dst.deleteSheet(first);
    SpreadsheetApp.flush();
    props.deleteProperty('PRIVATE_SEEN');
    props.setProperty('PRIVATE_ID', dst.getId());
    console.log('Done. The app now writes to ' + dst.getUrl() + '. Sync the app once, then run removePublicCopy.');
  } finally { lock.releaseLock(); }
}

function removePublicCopy() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PRIVATE_ID')) throw new Error('Run moveToPrivate first.');
  if (!props.getProperty('PRIVATE_SEEN')) throw new Error('The app has not written to the private file yet. Deploy a New version, sync the app once, then run this again.');
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const src = SpreadsheetApp.getActive(), pub = {}, moved = {};
    [ERR_TAB, TAB].forEach(function (n) { pub[n] = src.getSheetByName(n); });
    if (pub[ERR_TAB]) moved.errors = mergeRows_(pub[ERR_TAB], errTab_(), ERR_COLS.length, function (o, n) {
      const u = ERR_COLS.length - 1, d = function (v) { return v instanceof Date ? v.toISOString().slice(0, 10) : String(v); }; return d(o[u]) > d(n[u]) ? o : null; });
    if (pub[TAB]) moved.progress = mergeRows_(pub[TAB], tab_(), 4, function (o, n) {
      if (String(o[0]).indexOf('l|') === 0) { const m = maxMerge_(n[1], o[1]); return m !== n[1] ? [n[0], m, Math.max(Number(o[2]) || 0, Number(n[2]) || 0), Date.now()] : null; }
      return (Number(o[2]) || 0) > (Number(n[2]) || 0) ? [o[0], o[1], o[2], Date.now()] : null; });
    SpreadsheetApp.flush();
    [ERR_TAB, TAB].forEach(function (n) { if (pub[n]) src.deleteSheet(pub[n]); });
    console.log('Removed from the shared spreadsheet. Rows brought over first: ' + JSON.stringify(moved));
  } finally { lock.releaseLock(); }
}
// Rows of "from" that are missing in "to" are appended; pick(old, new) returns the row to keep when the public one is newer
function mergeRows_(from, to, cols, pick) {
  const read = function (s) { const n = s.getLastRow() - 1; return n > 0 ? s.getRange(2, 1, n, cols).getValues() : []; };
  const a = read(from), b = read(to), idx = {}, add = []; let ch = 0;
  b.forEach(function (r, i) { idx[r[0]] = i; });
  a.forEach(function (r) { if (r[0] === '') return; const i = idx[r[0]]; if (i === undefined) { add.push(r); return; } const k = pick(r, b[i]); if (k) { b[i] = k; ch++; } });
  if (ch) to.getRange(2, 1, b.length, cols).setValues(b);
  if (add.length) to.getRange(to.getLastRow() + 1, 1, add.length, cols).setValues(add);
  return add.length + ch;
}

function errTab_() {
  const ss = store_();
  let s = ss.getSheetByName(ERR_TAB);
  if (!s) {
    s = ss.insertSheet(ERR_TAB);
    s.getRange(1, 1, 1, ERR_COLS.length).setValues([ERR_COLS]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
  return s;
}

// Text from the learner or the model must never be read as a formula
function safe_(v) { const t = String(v == null ? '' : v).slice(0, 500); return /^[=+\-@]/.test(t) ? "'" + t : t; }

function errors_(req) {
  const s = errTab_();
  const n = s.getLastRow() - 1;
  const data = n > 0 ? s.getRange(2, 1, n, ERR_COLS.length).getValues() : [];
  const idx = {};
  data.forEach(function (r, i) { idx[r[0]] = i; });
  const stamp = new Date().toISOString().slice(0, 10);
  const add = [];
  (req.rows || []).forEach(function (o) {
    if (!o || !o.key || idx[o.key] !== undefined) return;
    idx[o.key] = -1;
    add.push(ERR_COLS.map(function (c) { return c === 'status' ? (o.status || 'open') : c === 'updated' ? stamp : safe_(o[c]); }));
  });
  if (add.length) s.getRange(s.getLastRow() + 1, 1, add.length, ERR_COLS.length).setValues(add);
  const st = ERR_COLS.indexOf('status');
  (req.updates || []).forEach(function (u) {
    const i = idx[u && u.key];
    if (i === undefined || i < 0) return;
    s.getRange(i + 2, st + 1, 1, 2).setValues([[u.status, stamp]]);
  });
  return { ok: true, added: add.length };
}

function errorsGet_() {
  const s = errTab_();
  const n = s.getLastRow() - 1;
  const data = n > 0 ? s.getRange(2, 1, n, ERR_COLS.length).getValues() : [];
  const rows = data.slice(-3000).map(function (r) {
    const o = {};
    ERR_COLS.forEach(function (c, j) { o[c] = r[j] instanceof Date ? r[j].toISOString().slice(0, 10) : String(r[j]); });
    return o;
  });
  return { ok: true, rows: rows };
}

function tab_() {
  const ss = store_();
  let s = ss.getSheetByName(TAB);
  if (!s) {
    s = ss.insertSheet(TAB);
    s.appendRow(['key', 'json', 'u', 'sv']);
    s.setFrozenRows(1);
  }
  return s;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function maxMerge_(a, b) {
  let x = {}, y = {};
  try { x = JSON.parse(a) || {}; } catch (e) {}
  try { y = JSON.parse(b) || {}; } catch (e) {}
  Object.keys(y).forEach(function (f) { x[f] = Math.max(Number(x[f]) || 0, Number(y[f]) || 0); });
  return JSON.stringify(x);
}

function doGet() {
  return json_({ ok: true, service: 'english-trainer-progress' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: 'bad request' }); }
  if (!req || req.token !== token_() || token_() === 'CHANGE_ME_TO_A_LONG_RANDOM_STRING') { Utilities.sleep(800); return json_({ error: 'bad token' }); }

  if (req.action === 'keys') {
    const p = PropertiesService.getScriptProperties();
    return json_({ ok: true, gemini: p.getProperty('GEMINI_KEY') || '', geminiFree: p.getProperty('GEMINI_FREE_KEY') || '', groq: p.getProperty('GROQ_KEY') || '' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    if (prop_('PRIVATE_ID') && !prop_('PRIVATE_SEEN')) PropertiesService.getScriptProperties().setProperty('PRIVATE_SEEN', new Date().toISOString());
    if (req.action === 'errors') return json_(errors_(req));
    if (req.action === 'errorsGet') return json_(errorsGet_());
    const s = tab_();
    const now = Date.now();

    if (req.action === 'wipe') {
      const n = s.getLastRow() - 1;
      if (n > 0) s.getRange(2, 1, n, 4).clearContent();
      return json_({ ok: true, now: now, rows: [] });
    }

    const last = s.getLastRow();
    const data = last > 1 ? s.getRange(2, 1, last - 1, 4).getValues() : [];
    const idx = {};
    data.forEach(function (r, i) { idx[r[0]] = i; });
    let dirty = false;

    (req.items || []).forEach(function (it) {
      if (!it || typeof it.k !== 'string' || typeof it.j !== 'string') return;
      const i = idx[it.k];
      if (i === undefined) {
        idx[it.k] = data.length;
        data.push([it.k, it.j, Number(it.u) || 0, now]);
        dirty = true;
        return;
      }
      const row = data[i];
      if (it.k.indexOf('l|') === 0) {
        const merged = maxMerge_(row[1], it.j);
        if (merged !== row[1]) { row[1] = merged; row[2] = Math.max(Number(row[2]) || 0, Number(it.u) || 0); row[3] = now; dirty = true; }
      } else if ((Number(it.u) || 0) > (Number(row[2]) || 0)) {
        row[1] = it.j; row[2] = Number(it.u); row[3] = now; dirty = true;
      }
    });

    if (dirty) s.getRange(2, 1, data.length, 4).setValues(data);

    const since = Number(req.since) || 0;
    const rows = data
      .filter(function (r) { return r[0] && Number(r[3]) >= since; })
      .map(function (r) { return { k: r[0], j: String(r[1]), u: Number(r[2]) }; });
    return json_({ ok: true, now: now, rows: rows });
  } catch (err) {
    return json_({ error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

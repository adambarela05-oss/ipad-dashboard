/* ==========================================================================
   Store: keeps board state in the Google Sheet "Wall Board Data" (owner's Drive).
   The owner can open the Sheet any time to see or fix things.
   ========================================================================== */

var SHEET_NAME = 'Wall Board Data';
var TASK_COLS = ['id', 'text', 'done', 'created', 'completed', 'due', 'group', 'emoji', 'sprite',
                 'eventId', 'source', 'order', 'routineId', 'routineDate',
                 'day', 'stack', 'step', 'auto'];

function props_() { return PropertiesService.getScriptProperties(); }

/* Opens the Sheet, creating it (with its tabs) on first use. */
function spreadsheet_() {
  var id = props_().getProperty('SHEET_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* deleted? recreate below */ }
  }
  var ss = SpreadsheetApp.create(SHEET_NAME);
  props_().setProperty('SHEET_ID', ss.getId());
  var tasks = ss.getSheets()[0];
  tasks.setName('Tasks');
  tasks.getRange(1, 1, 1, TASK_COLS.length).setValues([TASK_COLS]).setFontWeight('bold');
  tasks.setFrozenRows(1);
  var board = ss.insertSheet('Board');
  board.getRange(1, 1, 1, 2).setValues([['key', 'value']]).setFontWeight('bold');
  board.setFrozenRows(1);
  return ss;
}

function tab_(name) {
  var ss = spreadsheet_();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function cell_(v) {
  if (v === '' || v === undefined) { return null; }
  return v;
}

/* -> State */
function loadState() {
  var s = emptyState();
  var board = tab_('Board').getDataRange().getValues();
  for (var r = 1; r < board.length; r++) {
    var key = board[r][0], val = board[r][1];
    if (key === 'rev') { s.rev = Number(val) || 0; }
    else if (key === 'focusDone') { s.board.focusDone = val === true || val === 'true'; }
    else if (BOARD_KEYS.indexOf(key) > -1) { s.board[key] = String(val === null ? '' : val); }
  }
  var rows = tab_('Tasks').getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (!rows[i][0]) { continue; }
    var t = {};
    for (var c = 0; c < TASK_COLS.length; c++) { t[TASK_COLS[c]] = cell_(rows[i][c]); }
    t.id = String(t.id);
    t.text = String(t.text || '');
    t.done = t.done === true || t.done === 'true';
    t.order = Number(t.order) || 0;
    t.emoji = t.emoji || '';
    t.sprite = t.sprite || '';
    t.group = t.group || 'normal';
    t.day = t.day ? String(t.day) : null;
    t.step = Number(t.step) || null;
    s.tasks.push(t);
  }
  s.tasks.sort(function (a, b) { return a.order - b.order; });
  return s;
}

/* Rewrites both tabs (the data is small). All cells stored as plain text
   so Sheets never turns ISO times into its own date format. */
function saveState(s) {
  var board = tab_('Board');
  var brows = [['key', 'value'], ['rev', String(s.rev)]];
  for (var k = 0; k < BOARD_KEYS.length; k++) { brows.push([BOARD_KEYS[k], String(s.board[BOARD_KEYS[k]])]); }
  board.clearContents();
  board.getRange(1, 1, brows.length, 2).setNumberFormat('@').setValues(brows);

  var sheet = tab_('Tasks');
  var rows = [TASK_COLS];
  for (var i = 0; i < s.tasks.length; i++) {
    var row = [];
    for (var c = 0; c < TASK_COLS.length; c++) {
      var v = s.tasks[i][TASK_COLS[c]];
      row.push(v === null || v === undefined ? '' : String(v));
    }
    rows.push(row);
  }
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, TASK_COLS.length).setNumberFormat('@').setValues(rows);
}

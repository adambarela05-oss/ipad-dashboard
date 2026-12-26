/* ==========================================================================
   TALK — tell the buddy what you need, in plain words. No internet, no AI
   service, no keys: everything here runs on the device itself.
     talkParse(text, nowMs)  -> one action, e.g.
       { action: 'add_event', title: 'Dentist', date: '2026-12-27', time: '14:00' }
       { action: 'add_todo', title: 'Buy top loaders' }
       { action: 'complete_task', title: 'pack orders' }
       { action: 'move_event', title: 'Tucson trip', new_date: '2026-12-28', new_time: '' }
       { action: 'delete_task', title: 'gym' }   { action: 'list_day', date: '2026-12-26' }
       { action: 'list_todo' }  { action: 'next' }  { action: 'undo' }  { action: 'yes' }  { action: 'no' }
       { action: 'help' }       { action: 'unknown', title: 'what was said' }
   Changes go through Sync.apply, like every other change on the board, so
   they are saved here first and sent when there is a connection. Strict ES5.
   Tests: tests/talk.test.js
   ========================================================================== */
var TALK_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, a: 1, an: 1 };
var TALK_DAY_RE = 'sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?';
var TALK_MONTH_RE = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
var TALK_FILLER = ['the', 'my', 'a', 'an', 'to', 'for', 'of', 'at', 'on', 'in', 'and', 'with', 'task', 'event', 'reminder', 'appointment'];

function talkPlusDays_(nowMs, n) { var d = new Date(nowMs); return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }
function talkIndex_(list, word) {
  for (var i = 0; i < list.length; i++) { if (list[i].toLowerCase().substr(0, 3) === word.toLowerCase().substr(0, 3)) { return i; } }
  return -1;
}
/* "Friday" is the next one coming; "next Friday" skips the one left in this Sunday-to-Saturday week. */
function talkWeekday_(word, next, nowMs) {
  var today = new Date(nowMs).getDay(), n = (talkIndex_(DAYS, word) - today + 7) % 7 || 7;
  if (next && today + n <= 6) { n += 7; }
  return talkPlusDays_(nowMs, n);
}
/* A day and month with no year: this year, or next year once it has passed. '' if there is no such day. */
function talkMonthDay_(month, day, nowMs, year) {
  var now = new Date(nowMs), d = new Date(year || now.getFullYear(), month, day);
  if (!year && dateKey(d) < dateKey(now)) { d = new Date(now.getFullYear() + 1, month, day); }
  return d.getMonth() === month && d.getDate() === day ? dateKey(d) : '';
}

/* Finds the day and time inside a sentence. -> { rest: the words left over, date, time } ('' when not said) */
function talkWhen(text, nowMs) {
  var s = ' ' + text + ' ', out = { rest: '', date: '', time: '' }, part = '', now = new Date(nowMs);
  function take(re, fn) {
    var m = re.exec(s), got;
    if (!m) { return false; }
    got = fn(m);
    if (got === false) { return false; }
    s = s.substr(0, m.index) + ' ' + s.substr(m.index + m[0].length);
    return true;
  }
  function num(w) { return TALK_NUM[w.toLowerCase()] || Number(w); }
  function clock(h, min, ap) {
    h = Number(h); min = Number(min || 0);
    if (h > 23 || min > 59 || (ap && (h > 12 || h < 1))) { return false; }
    if (ap) { h = h % 12 + (/^p/i.test(ap) ? 12 : 0); }
    else if (h >= 1 && h <= 12) {                       // no AM or PM said: the likely one
      if (part === 'morning') { h = h % 12; }
      else if (part) { h = h % 12 + 12; }
      else if (h < 8) { h += 12; }
    }
    out.time = pad2(h) + ':' + pad2(min);
    return true;
  }

  // "from 2 to 3pm": the board keeps the start
  s = s.replace(/\sfrom (\d{1,2}(?::\d{2})?)\s?([ap]\.?m\.?)? (?:to|until|till|-) \d{1,2}(?::\d{2})?\s?([ap]\.?m\.?)?(?=[\s,.])/i, function (all, a, x, y) { return ' at ' + a + (x || y ? ' ' + (x || y) : ''); });
  // "in 20 minutes", "in 2 hours"
  take(/\s(?:in|after)\s+(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|half an)\s+(minutes?|mins?|hours?|hrs?)(?=[\s,.])/i, function (m) {
    var n = /half/i.test(m[1]) ? 0.5 : num(m[1]), d = new Date(nowMs + n * (/^h/i.test(m[2]) ? 60 : 1) * 60000);
    out.date = dateKey(d); out.time = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  });
  // part of the day
  take(/\s(?:tonight|tonite)(?=[\s,.])/i, function () { out.date = out.date || dateKey(now); part = 'night'; });
  if (!part) { take(/\s(?:in the |this |at )?(morning|afternoon|evening|night)(?=[\s,.])(?!\s+(?:meds|routine|stack|pills))/i, function (m) {
    if (!/\b(?:today|tomorrow|this|in the|at night|day|mon|tue|wed|thu|fri|sat|sun)/i.test(s)) { return false; }
    part = m[1].toLowerCase(); if (/this/i.test(m[0])) { out.date = dateKey(now); } }); }
  // the day
  if (!out.date || part === 'night') {
    take(/\s(?:on |for |by |due )?(?:the )?day after tomorrow(?=[\s,.])/i, function () { out.date = talkPlusDays_(nowMs, 2); }) ||
    take(/\s(?:on |for |by |due |until )?(today|tomorrow|tmrw|tommorow|tomorow)(?=[\s,.])/i, function (m) { out.date = talkPlusDays_(nowMs, /^today/i.test(m[1]) ? 0 : 1); }) ||
    take(/\sin\s+(\d+|a|one|two|three|four|five|six|seven)\s+(days?|weeks?)(?=[\s,.])/i, function (m) { out.date = talkPlusDays_(nowMs, num(m[1]) * (/^w/i.test(m[2]) ? 7 : 1)); }) ||
    take(/\snext week(?=[\s,.])/i, function () { out.date = talkPlusDays_(nowMs, 7); }) ||
    take(new RegExp('\\s(?:on |for |by |due )?(?:(?:' + TALK_DAY_RE + '),? )?(' + TALK_MONTH_RE + ')\\.? (\\d{1,2})(?:st|nd|rd|th)?(?:,? (20\\d\\d))?(?=[\\s,.])', 'i'), function (m) {
      var k = talkMonthDay_(talkIndex_(MONTHS, m[1]), Number(m[2]), nowMs, Number(m[3])); if (!k) { return false; } out.date = k; }) ||
    take(/\s(?:on |for |by |due )?(\d{1,2})\/(\d{1,2})(?=[\s,.])/, function (m) {
      var k = talkMonthDay_(Number(m[1]) - 1, Number(m[2]), nowMs); if (!k) { return false; } out.date = k; }) ||
    take(/\s(?:on |for |by )the (\d{1,2})(?:st|nd|rd|th)(?=[\s,.])/i, function (m) {
      var d = new Date(now.getFullYear(), now.getMonth() + (Number(m[1]) < now.getDate() ? 1 : 0), Number(m[1]));
      if (d.getDate() !== Number(m[1])) { return false; } out.date = dateKey(d); }) ||
    take(new RegExp('\\s(?:(?:on|for|by|due|until) )?(?:(this|next) )?(' + TALK_DAY_RE + ')(?=[\\s,.])', 'i'), function (m) {
      if (m[2].length < 5 && !/^\s(?:on|for|by|due|until|this|next)\s/i.test(m[0])) { return false; }   // "sat" and "sun" are also plain words
      out.date = talkWeekday_(m[2], /next/i.test(m[1] || ''), nowMs); });
  }
  // the time
  if (!out.time) {
    take(/\s(?:at |by |for |@ ?)?(noon|midday|midnight)(?=[\s,.])/i, function (m) { out.time = /midnight/i.test(m[1]) ? '00:00' : '12:00'; }) ||
    take(/\s(?:at |by |for |from |@ ?)?(\d{1,2})(?::(\d{2}))?\s?([ap])\.?m\b\.?(?=[\s,.])/i, function (m) { return clock(m[1], m[2], m[3]); }) ||
    take(/\s(?:at |by |for |from |@ ?)?(\d{1,2}):(\d{2})(?=[\s,.])/, function (m) { return clock(m[1], m[2], ''); }) ||
    take(/\s(?:at |@ ?)(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: o'?clock)?(?=[\s,.])/i, function (m) { return clock(num(m[1]), 0, ''); });
  }
  if (!out.time && part) { out.time = { morning: '09:00', afternoon: '15:00', evening: '18:00', night: '19:00' }[part]; }
  out.rest = talkTidy_(s);
  return out;
}

function talkTidy_(s) {
  s = String(s).replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/^[\s,.:;\-]+|[\s,.!?:;\-]+$/g, '');
  return s.replace(/\s+(?:on|at|by|for|due|from|until)$/i, '').replace(/^(?:on|at|by|due|that)\s+/i, '');
}
function talkTitle_(s) {
  s = talkTidy_(s).replace(/^(?:an? |the )?(?:new )?(?:reminder|event|task|to-?do|appointment)\s+(?:to |for |about |called |named )/i, '').replace(/^(?:an? )?(?:event|task|reminder)\s+(?=\S)/i, '').replace(/^an? (?=\S+)/i, '').replace(/^(?:to|about)\s+/i, '');
  return s.charAt(0).toUpperCase() + s.substr(1);
}

function talkParse(text, nowMs) {
  var s = talkTidy_(String(text || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D"]/g, '').replace(/\bto do list\b/ig, 'to-do list')), m, w;
  s = s.replace(/^(?:hey |hi |ok |okay |yo )?(?:ben|buddy|cactus)[,\s]+/i, '').replace(/^(?:(?:can|could|would|will) you (?:please )?|please |i want to |i'd like to |let's )/i, '').replace(/,? (?:please|for me|thanks|thank you)$/i, '');
  if (!s) { return { action: 'unknown', title: '' }; }

  if (/^(?:yes|yep|yeah|yup|sure|ok|okay|do it|go ahead|confirm)$/i.test(s)) { return { action: 'yes' }; }
  if (/^(?:no|nope|nah|cancel|stop|don't|never ?mind)$/i.test(s)) { return { action: 'no' }; }
  if (/^(?:undo|undo that|take that back|oops)$/i.test(s)) { return { action: 'undo' }; }
  if (/^(?:help|what can (?:you|i) (?:do|say))$/i.test(s)) { return { action: 'help' }; }

  // questions
  if (/^(?:what(?:'s|s| is| do| are|)|do i have|show|list|read|tell me|anything|am i|how'?s)\b/i.test(s)) {
    if (/\b(?:to-?do(?:s|'s)?|list)\b/i.test(s) && !talkWhen(s, nowMs).date) { return { action: 'list_todo' }; }
    if (/\bnext\b/i.test(s) && !talkWhen(s, nowMs).date) { return { action: 'next' }; }
    w = talkWhen(s, nowMs);
    return { action: 'list_day', date: w.date || dateKey(new Date(nowMs)) };
  }
  // done
  m = /^(?:mark|check|set|cross|tick)(?: off)? (.+?)(?: (?:as|is))? (?:done|complete|completed|finished|off)$/i.exec(s) ||
      /^(?:check off|cross off|tick off|complete|completed|finish|finished|i finished|i did|i've done|i completed|done with|i'm done with|i just did|i just finished) (.+)$/i.exec(s) ||
      /^(.+?) (?:is|are) (?:done|finished|complete)$/i.exec(s);
  if (m) { return { action: 'complete_task', title: talkTidy_(m[1]) }; }
  // move
  m = /^(?:move|reschedule|change|push|bump|switch|shift) (.+)$/i.exec(s);
  if (m) {
    w = talkWhen(m[1].replace(/\s+to\s+(?=\S)(?!.*\sto\s)/i, ' \u0001 '), nowMs);          // the last "to" splits what from when
    var bits = m[1].replace(/\s+from\s+\S+(?: [ap]\.?m\.?)?(?=\s+to\s)/i, '').split(/\s+to\s+/i), last = bits.length > 1 ? bits.pop() : '';
    var when = last ? talkWhen(/^\d{1,2}$/.test(last) ? 'at ' + last : last, nowMs) : w;
    if (when.date || when.time) { return { action: 'move_event', title: talkTidy_(bits.length > 1 || m[1].match(/\s+to\s+/i) ? talkWhen(bits.join(' to '), nowMs).rest || bits.join(' to ') : w.rest), new_date: when.date, new_time: when.time }; }
    return { action: 'move_event', title: talkTidy_(m[1]), new_date: '', new_time: '' };
  }
  // delete
  m = /^(?:delete|remove|cancel|erase|get rid of|take off) (.+?)(?: (?:from|off) (?:my |the )?(?:to-?do(?: list)?|list|calendar|board))?$/i.exec(s);
  if (m) { w = talkWhen(m[1], nowMs); return { action: 'delete_task', title: w.rest || talkTidy_(m[1]) }; }
  // to-do list
  m = /^(?:add|put|write|stick) (.+?) (?:to|on|onto|in) (?:my |the )?(?:to-?do(?:s| list)?|list)(.*)$/i.exec(s) || /^(?:add )?(?:a )?(?:new )?to-?do:? (?:to )?(.+)$/i.exec(s);
  if (m) {
    w = talkWhen(m[1] + (m[2] || ''), nowMs);
    if (w.date || w.time) { return talkAdd_(w, nowMs); }
    return { action: 'add_todo', title: talkTitle_(w.rest) };
  }
  // add
  m = /^(?:add|remind me|schedule|create|make|book|put|set(?: up)?|new|plan|i need to|i have to|i gotta|i've got|i have|don't let me forget(?: to)?|don't forget(?: to)?|remember(?: to)?)\b:?\s*(.+)$/i.exec(s);
  if (m) {
    if (/\b(?:every|each) (?:day|week|month|year|morning|night|weekday|other|sun|mon|tue|wed|thu|fri|sat)|\b(?:daily|weekly|monthly)\b/i.test(m[1])) { return { action: 'cant', why: 'repeat' }; }
    if (/^(?:an? )?(?:alarm|timer)\b/i.test(m[1])) { return { action: 'cant', why: 'alarm' }; }
    w = talkWhen(m[1].replace(/ (?:to|on|in) (?:my |the )?(?:calendar|board|schedule)\b/i, ''), nowMs);
    if (!w.rest) { return { action: 'unknown', title: s }; }
    if (w.date || w.time) { return talkAdd_(w, nowMs); }
    return { action: 'add_todo', title: talkTitle_(w.rest) };
  }
  // just "dentist tomorrow at 2"
  w = talkWhen(s, nowMs);
  if (w.rest && w.date) { return talkAdd_(w, nowMs); }
  return { action: 'unknown', title: talkTitle_(s) };
}
/* A time with no day means today, or tomorrow once that time has passed. */
function talkAdd_(w, nowMs) {
  var date = w.date || dateKey(new Date(nowMs)), t = w.time.split(':'), d = calParse_(date);
  if (!w.date && new Date(d.getFullYear(), d.getMonth(), d.getDate(), +t[0], +t[1]).getTime() < nowMs - 60000) { date = talkPlusDays_(nowMs, 1); }
  return { action: 'add_event', title: talkTitle_(w.rest), date: date, time: w.time };
}

function talkWords_(s) {
  var a = String(s || '').toLowerCase().replace(/'s\b/g, '').split(/[^a-z0-9]+/), out = [], i;
  for (i = 0; i < a.length; i++) { if (a[i] && TALK_FILLER.indexOf(a[i]) < 0) { out.push(a[i].length > 3 ? a[i].replace(/s$/, '') : a[i]); } }
  return out;
}
/* The things whose name fits best; more than one means "ask which". Every word said must be in the name. */
function talkFind(items, title) {
  var want = talkWords_(title), out = [], exact = [], i, j, have, hit;
  if (!want.length) { return []; }
  for (i = 0; i < items.length; i++) {
    have = talkWords_(items[i].text); hit = 0;
    for (j = 0; j < want.length; j++) { if (have.indexOf(want[j]) > -1) { hit++; } }
    if (hit === want.length) { out.push(items[i]); if (have.length === want.length) { exact.push(items[i]); } }
  }
  return exact.length ? exact : out;
}

/* "today", "tomorrow", "Saturday" or "Saturday, Jan 16" */
function talkDayName(key, nowMs) {
  if (key === talkPlusDays_(nowMs, 0)) { return 'today'; }
  if (key === talkPlusDays_(nowMs, 1)) { return 'tomorrow'; }
  return formatShortDate(calParse_(key));
}
function talkTaskWhen_(t, nowMs) {
  var k = taskDay(t);
  if (!k) { return 'on your to-do list'; }
  return talkDayName(k, nowMs) + (t.due ? ' at ' + formatTimeShort(new Date(t.due)) : '');
}

/* ---------- the panel ---------- */
var Talk = {
  open: false, ask: null, last: null, mood: 'calm', moodTimer: null,

  init: function () {
    $('talkBtn').addEventListener('click', Talk.show, false);
    $('talkClose').addEventListener('click', Talk.hide, false);
    $('talkSheet').addEventListener('click', function (e) { if (e.target === $('talkSheet')) { Talk.hide(); } }, false);
    $('talkSend').addEventListener('click', Talk.send, false);
    $('talkText').addEventListener('keydown', function (e) { if (e.keyCode === 13) { e.preventDefault(); Talk.send(); } }, false);
    $('talkText').addEventListener('input', function () { if (Talk.mood !== 'listen') { Talk.setMood_('listen'); } }, false);
  },
  show: function () {
    Talk.open = true; Talk.ask = null;
    Board.openSheet_('talkSheet');
    $('talkText').value = '';
    Talk.say_('Hi! What do you need?', 'listen', Talk.starters_());
    $('talkText').focus();
  },
  hide: function () {
    Talk.open = false; Talk.ask = null;
    $('talkText').blur();
    Board.closeSheet_('talkSheet');
    Buddy.sig = ''; Buddy.update(new Date());
    if (!PHONE) { resetIdle(); }
  },
  starters_: function () {
    return [{ label: 'What\u2019s today?', say: 'what do I have today' }, { label: 'What\u2019s next?', say: 'what\'s next' }, { label: 'My to-do list', say: 'show my to-do list' }];
  },
  send: function () {
    var t = $('talkText').value;
    if (!talkTidy_(t)) { return; }
    $('talkText').value = '';
    Talk.hear(t);
  },

  setMood_: function (mood) {
    Talk.mood = mood;
    var pic = { listen: 'calm', happy: 'happy', calm: 'calm' }[mood];
    $('talkPic').className = 't-' + mood + ' ' + Buddy.who;
    $('talkPic').style.backgroundImage = 'url(img/' + Buddy.who + '-' + pic + '.png)';
  },
  /* What the buddy answers. lines: extra list rows; buttons: [{ label, say } or { label, fn }] */
  say_: function (text, mood, buttons, lines) {
    var box = $('talkBtns'), list = $('talkList'), i, row;
    $('talkSay').textContent = text;
    list.innerHTML = ''; box.innerHTML = '';
    for (i = 0; i < (lines || []).length; i++) { row = document.createElement('div'); row.textContent = lines[i]; list.appendChild(row); }
    for (i = 0; i < (buttons || []).length; i++) {
      (function (b) {
        var el = document.createElement('button');
        el.type = 'button'; el.className = b.main ? 'btnMain' : 'btnSoft'; el.textContent = b.label;
        el.addEventListener('click', function () { if (b.fn) { b.fn(); } else { Talk.hear(b.say); } }, false);
        box.appendChild(el);
      })(buttons[i]);
    }
    if ((lines || []).length > 2) { $('talkText').blur(); }   // the keyboard would cover a long answer
    Talk.setMood_(mood || 'calm');
    clearTimeout(Talk.moodTimer);
    if (mood === 'happy') { Talk.moodTimer = setTimeout(function () { Talk.setMood_('calm'); }, 4000); }
  },
  undoBtn_: function () { return [{ label: 'Undo', fn: Talk.undo_ }]; },

  /* Makes a change, remembers how to take it back, and cheers. */
  change_: function (op, undo, text) {
    var r = Sync.apply(op);
    if (!r.changed) { Talk.say_('Hmm, that didn\u2019t change anything.', 'calm'); return r; }
    Talk.last = undo;
    Buddy.cheer_(op.action === 'completeTask' ? 'Nice. One less thing.' : 'Got it!');
    Buddy.sig = ''; Buddy.update(new Date());
    Talk.say_(typeof text === 'function' ? text(r.task) : text, 'happy', undo ? Talk.undoBtn_() : []);
    return r;
  },
  undo_: function () {
    var ops = Talk.last, i;
    if (!ops) { Talk.say_('Nothing to undo.', 'calm'); return; }
    for (i = 0; i < ops.length; i++) { Sync.apply(ops[i]); }
    Talk.last = null;
    Talk.say_('Okay, I put it back.', 'calm');
  },
  /* One match: go. Several: let him tap the right one. None: say why. */
  pick_: function (items, title, go) {
    var found = talkFind(items, title), now = Date.now(), btns = [], i, ev;
    if (found.length === 1) { go(found[0]); return; }
    if (found.length > 1) {
      for (i = 0; i < found.length && i < 5; i++) {
        (function (t) { btns.push({ label: t.text + ' (' + talkTaskWhen_(t, now) + ')', fn: function () { go(t); } }); })(found[i]);
      }
      Talk.say_('Which one?', 'listen', btns);
      return;
    }
    ev = talkFind((Board.events || []).map(function (e) { return { text: eventTitle(e) }; }), title);
    Talk.say_(ev.length ? '\u201C' + ev[0].text + '\u201D was made in Google Calendar, so I can\u2019t change it from here.' : 'I couldn\u2019t find \u201C' + title + '\u201D.', 'calm');
  },
  confirm_: function (question, yes) {
    Talk.ask = yes;
    Talk.say_(question, 'listen', [{ label: 'Yes', main: true, say: 'yes' }, { label: 'No', say: 'no' }]);
  },

  hear: function (text) {
    var now = Date.now(), a = talkParse(text, now), waiting = Talk.ask, tasks = Sync.state.tasks, i, id, op, open = [], mine = [];
    Talk.ask = null;
    for (i = 0; i < tasks.length; i++) {
      if (tasks[i].done || tasks[i].stack === 'screen') { continue; }
      open.push(tasks[i]);
      if (tasks[i].source !== 'routine') { mine.push(tasks[i]); }
    }

    if (a.action === 'yes') { if (waiting) { waiting(); } else { Talk.say_('Yes to what? Tell me what you need.', 'listen'); } return; }
    if (a.action === 'no') { Talk.say_(waiting ? 'Okay, I left it alone.' : 'No problem.', 'calm'); return; }
    if (a.action === 'undo') { Talk.undo_(); return; }
    if (a.action === 'cant') {
      Talk.say_(a.why === 'repeat' ? 'I can\u2019t set up repeating things yet. Tell me one day and I\u2019ll add that.' : 'I can\u2019t ring an alarm. Try \u201CRemind me to\u2026 at 7\u201D and it goes on your calendar.', 'calm');
      return;
    }
    if (a.action === 'help') {
      Talk.say_('You can say things like:', 'listen', [], ['Add dentist tomorrow at 2pm', 'Remind me to ship cards tonight at 7', 'Add buy top loaders to my to-do list', 'Mark pack orders as done', 'Move dentist to Saturday', 'What do I have today?']);
      return;
    }
    if (a.action === 'add_event' || a.action === 'add_todo') {
      if (!a.title) { Talk.say_('What should I call it?', 'listen'); return; }
      id = 'talk-' + now.toString(36) + '-' + randInt(1000, 9999);
      op = addTaskOp(a.title, a.date || '', a.time || '', id, now);
      Talk.change_(op, [{ action: 'deleteTask', id: id }], function (t) { return 'Added \u201C' + t.text + '\u201D ' + (taskDay(t) ? 'for ' + talkTaskWhen_(t, now) : 'to your to-do list') + '.'; });
      return;
    }
    if (a.action === 'complete_task') {
      Talk.pick_(open, a.title, function (t) {
        Talk.change_({ action: 'completeTask', id: t.id, done: true }, [{ action: 'completeTask', id: t.id, done: false }], 'Done: \u201C' + t.text + '\u201D. Nice work!');
      });
      return;
    }
    if (a.action === 'move_event') {
      if (!a.new_date && !a.new_time) { Talk.say_('Move it to when? Try \u201CMove ' + a.title + ' to Saturday\u201D.', 'listen'); return; }
      Talk.pick_(mine, a.title, function (t) {
        var old = t.due ? new Date(t.due) : null, day = a.new_date || taskDay(t) || dateKey(new Date(now));
        var time = a.new_time || (old ? pad2(old.getHours()) + ':' + pad2(old.getMinutes()) : '');
        var to = addTaskOp(t.text, day, time, t.id, now), show = { due: to.due, day: to.day };
        if (to.due && new Date(to.due).getTime() < now - 60000) { Talk.say_('That time has already passed. When should it be?', 'listen'); return; }
        Talk.confirm_('Move \u201C' + t.text + '\u201D to ' + talkTaskWhen_(show, now) + '?', function () {
          Talk.change_({ action: 'updateTask', id: t.id, fields: { day: to.day, due: to.due } }, [{ action: 'updateTask', id: t.id, fields: { day: t.day || null, due: t.due || null } }],
            'Moved \u201C' + t.text + '\u201D to ' + talkTaskWhen_(show, now) + '.');
        });
      });
      return;
    }
    if (a.action === 'delete_task') {
      Talk.pick_(mine, a.title, function (t) {
        Talk.confirm_('Delete \u201C' + t.text + '\u201D (' + talkTaskWhen_(t, now) + ')?', function () {
          Talk.change_({ action: 'deleteTask', id: t.id }, [{ action: 'addTask', id: t.id + '-back', text: t.text, day: t.day || null, due: t.due || null, group: t.group, source: 'ipad' }], 'Deleted \u201C' + t.text + '\u201D.');
        });
      });
      return;
    }
    if (a.action === 'list_todo') {
      var todo = todoTasks(open).map(function (t) { return t.text; });
      Talk.list_(todo, 'On your to-do list:', 'Your to-do list is empty.');
      return;
    }
    if (a.action === 'next') {
      var n = nextUp(Board.events, tasks, now);
      Talk.say_(n ? 'Next is \u201C' + n.title + '\u201D, ' + formatCountdown(n.startMs, now) + '.' : 'Nothing else with a time today.', 'calm');
      return;
    }
    if (a.action === 'list_day') { Talk.day_(a.date, now); return; }
    // not sure: never guess, offer the safe thing
    Talk.say_('I\u2019m not sure what to do with that.', 'calm', a.title ? [{ label: 'Add it to my to-do list', say: 'to-do: ' + a.title }, { label: 'What can I say?', say: 'help' }] : [{ label: 'What can I say?', say: 'help' }]);
  },
  list_: function (rows, title, none) {
    var cap = capItems(rows, 7), out = cap.shown.slice();
    if (cap.more) { out.push('+' + cap.more + ' more'); }
    Talk.say_(rows.length ? title : none, 'calm', [], out);
  },
  day_: function (key, now) {
    var name = talkDayName(key, now), start = calParse_(key), today = dateKey(new Date(now)), col, rows = [], i, it;
    // calendar events are only on hand for the coming week
    var far = Math.round((start.getTime() - calParse_(today).getTime()) / 86400000) >= CAL_DAYS;
    col = dayColumns_(Board.events, Sync.state.tasks, now, start, 1, key === today)[0];
    for (i = 0; i < col.items.length; i++) {
      it = col.items[i];
      if (!it.done && !it.past) { rows.push((it.time ? it.time + '  ' : '') + it.title + (it.note ? ' (' + it.note + ')' : '')); }
    }
    name = name.charAt(0).toUpperCase() + name.substr(1);
    Talk.list_(rows, name + ':', 'Nothing left for ' + talkDayName(key, now) + '. Enjoy it!');
    if (far) { $('talkSay').textContent = (rows.length ? name + ', from the board' : 'Nothing on the board for ' + talkDayName(key, now)) + '. For Google events that far out, open Calendar.'; }
  }
};

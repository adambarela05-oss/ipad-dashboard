/* ==========================================================================
   PHONE — what makes the phone view feel like an app: one bar at the bottom
   (Today, Calendar, +, Notes, Focus), quick day and time chips in the add
   sheet, and the "put me on your Home Screen" card. The iPad never runs any
   of this. Strict ES5.
   ========================================================================== */
/* The time chips. '' = no time, null = show the clock to pick one. */
var PHONE_TIMES = [{ v: '', label: 'No time' }, { v: '09:00', label: '9 AM' }, { v: '18:00', label: '6 PM' }, { v: null, label: 'Pick' }];

/* Day chips to show: Today, Tomorrow and one that opens the rest. */
function phoneDayChips(chips, day, all) {
  var out, i, extra = false;
  if (all) { return chips; }
  out = [];
  for (i = 0; i < chips.length; i++) { if (chips[i].label === 'Today' || chips[i].label === 'Tomorrow') { out.push(chips[i]); } }
  for (i = 0; i < chips.length; i++) { if (chips[i].key === day && out.indexOf(chips[i]) < 0) { out.push(chips[i]); extra = true; } }
  out.push({ key: 'more', label: extra ? 'More' : 'Pick day' });
  return out;
}
/* Today's list without what the Top 3 already shows. */
function withoutTop(items, top) {
  var ids = {}, out = [], i;
  for (i = 0; i < top.length; i++) { ids[top[i].id] = 1; }
  for (i = 0; i < items.length; i++) { if (items[i].done || !ids[items[i].id]) { out.push(items[i]); } }
  return out;
}

var Phone = {
  allDays: false, pickTime: false,

  init: function () {
    $('tab-today').addEventListener('click', function () { Phone.go('today'); }, false);
    $('tab-cal').addEventListener('click', function () { Phone.go('cal'); }, false);
    $('tab-notes').addEventListener('click', function () { Phone.go('notes'); }, false);
    $('tab-focus').addEventListener('click', function () { Phone.go('focus'); }, false);
    $('tab-add').addEventListener('click', function () {
      if (MonthView.isOpen) { $('calAdd').click(); return; }   // the calendar fills in its own day
      Phone.go('today'); Board.openAdd_();
    }, false);
    document.addEventListener('click', function () { setTimeout(Phone.mark_, 0); }, false);   // sheets can also close themselves
    $('addSheet').addEventListener('click', function (e) { if (e.target === $('addSheet')) { $('addCancel').click(); } }, false);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', Phone.fit_, false);
      window.visualViewport.addEventListener('scroll', Phone.fit_, false);
    }
    Phone.initInstall_();
    Phone.mark_();
  },

  where_: function () {
    if (Buddy.open) { return 'focus'; }
    if (MonthView.isOpen) { return 'cal'; }
    return /show/.test($('notesSheet').className) ? 'notes' : 'today';
  },
  go: function (to) {
    var at = Phone.where_();
    if (at === to) { if (to === 'today') { window.scrollTo(0, 0); } return; }
    if (at === 'focus') { Buddy.closeStudio(); }
    if (at === 'cal') { MonthView.close(); }
    if (at === 'notes') { $('notesClose').click(); }
    if (/show/.test($('daySheet').className)) { $('dayClose').click(); }
    if (to === 'cal') { MonthView.open(); }
    if (to === 'notes') { Board.openSheet_('notesSheet'); }
    if (to === 'focus') { Buddy.openStudio(); }
    Phone.mark_();
  },
  mark_: function () {
    var at = Phone.where_(), t = ['today', 'cal', 'notes', 'focus'], i;
    for (i = 0; i < t.length; i++) { $('tab-' + t[i]).className = 'tab' + (t[i] === at ? ' on' : ''); }
    document.body.style.overflow = at === 'today' && !/show/.test($('addSheet').className) ? '' : 'hidden';
  },

  /* Keep the add sheet sitting on top of the keyboard. */
  fit_: function () {
    var v = window.visualViewport, card = $('addCard'), gap = Math.max(0, window.innerHeight - v.height - v.offsetTop);
    card.style.bottom = gap + 'px';
    card.style.maxHeight = Math.round(v.height - 12) + 'px';
    card.className = 'sheetCard' + (gap > 80 ? ' typing' : '');
  },

  openAdd: function () { Phone.allDays = false; Phone.pickTime = !!$('addTime').value; Phone.times_(); },
  dayChips: function (chips) { return phoneDayChips(chips, Board.addDay, Phone.allDays); },
  times_: function () {
    var box = $('addTimes'), i;
    box.innerHTML = '';
    for (i = 0; i < PHONE_TIMES.length; i++) {
      (function (t) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = t.label;
        b.className = 'dayChip' + ((t.v === null ? Phone.pickTime : !Phone.pickTime && $('addTime').value === t.v) ? ' on' : '');
        b.addEventListener('click', function () { Phone.pickTime = t.v === null; if (t.v !== null) { $('addTime').value = t.v; } Phone.times_(); }, false);
        box.appendChild(b);
      })(PHONE_TIMES[i]);
    }
    $('addTimeRow').className = 'row center-y' + (Phone.pickTime ? ' pick' : '');
  },

  /* A Home Screen app keeps its own storage, so it would ask for the key again.
     Only while the steps are open, the address is the setup link: the icon saved
     from it connects by itself. Closing the steps cleans the address. */
  initInstall_: function () {
    var standalone = window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (standalone || store.get('installHide', false)) { return; }
    $('install').className = 'show';
    $('installGo').addEventListener('click', function () {
      if (Api.isConfigured()) { window.history.replaceState(null, '', '#setup&u=' + encodeURIComponent(Api.url) + '&k=' + encodeURIComponent(Api.key)); }
      Board.openSheet_('installSheet');
    }, false);
    $('installNo').addEventListener('click', function () { store.set('installHide', true); $('install').className = ''; }, false);
    $('installClose').addEventListener('click', function () {
      window.history.replaceState(null, '', window.location.pathname);
      Board.closeSheet_('installSheet');
    }, false);
  }
};

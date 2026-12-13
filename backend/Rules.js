/* ==========================================================================
   Rules: color groups, emoji and pixel sprites for tasks.
   Shared by the Google Apps Script backend AND the iPad (strict ES5).
   EDIT HERE to change which words pick which color or icon.
   ========================================================================== */

/* Color groups, in priority order (first match wins).
   colorId = Google Calendar event color; hex = shade used on the wall. */
var RULE_GROUPS = [
  { id: 'urgent',    label: 'Urgent',    colorId: '11', hex: '#D9776B',
    keywords: ['urgent', 'asap'] },
  { id: 'important', label: 'Important', colorId: '6',  hex: '#E39B5B',
    keywords: ['important', 'appointment', 'appt', 'bill', 'pay', 'due', 'rent'] },
  { id: 'health',    label: 'Health',    colorId: '2',  hex: '#7FB8A4',
    keywords: ['meds', 'med', 'pill', 'pills', 'doctor', 'dr', 'dentist', 'workout', 'gym', 'exercise', 'therapy'] },
  { id: 'routine',   label: 'Routine',   colorId: '5',  hex: '#D9C26A',
    keywords: [] },          // set by routines (e.g. trash night), not by words
  { id: 'normal',    label: 'Normal',    colorId: '7',  hex: '#6FA3C7',
    keywords: [] }           // everything else
];

/* Icons, in priority order (first match wins). sprite = 8-bit wall icon name
   ('' = no sprite, emoji only). Only emoji that iOS 12 can display. */
var RULE_ICONS = [
  { emoji: '💊', sprite: 'pill',     keywords: ['meds', 'med', 'pill', 'pills', 'vitamin', 'vitamins'] },
  { emoji: '🗑️', sprite: 'trash',    keywords: ['trash', 'garbage', 'bins', 'bin', 'recycling'] },
  { emoji: '🦷', sprite: 'tooth',    keywords: ['dentist', 'teeth', 'tooth', 'floss'] },
  { emoji: '📞', sprite: 'phone',    keywords: ['call', 'phone'] },
  { emoji: '💸', sprite: 'coin',     keywords: ['bill', 'bills', 'pay', 'rent', 'bank'] },
  { emoji: '💪', sprite: 'dumbbell', keywords: ['workout', 'gym', 'exercise'] },
  { emoji: '🛒', sprite: 'cart',     keywords: ['groceries', 'grocery', 'shop', 'shopping', 'store'] },
  { emoji: '🧺', sprite: 'basket',   keywords: ['laundry'] },
  { emoji: '🐕', sprite: 'dog',      keywords: ['dog', 'walk', 'ben'] },        // Ben!
  { emoji: '❤️', sprite: 'heart',    keywords: ['doctor', 'dr', 'therapy', 'health'] },
  { emoji: '🎂', sprite: '',         keywords: ['birthday', 'bday'] },
  { emoji: '💧', sprite: '',         keywords: ['water'] }
];

/* Words that can start a Siri sentence just to set urgency; removed from the title. */
var RULE_PREFIX_WORDS = ['urgent', 'important'];

function rulesWords_(text) {
  return String(text || '').toLowerCase().split(/[^a-z0-9']+/);
}

function rulesHasAny_(words, keywords) {
  for (var i = 0; i < keywords.length; i++) {
    if (words.indexOf(keywords[i]) > -1) { return true; }
  }
  return false;
}

/* Strip a leading "urgent" / "important" (with optional : , - after it). */
function rulesCleanText_(text) {
  var t = String(text || '').replace(/^\s+|\s+$/g, '');
  for (var i = 0; i < RULE_PREFIX_WORDS.length; i++) {
    var re = new RegExp('^' + RULE_PREFIX_WORDS[i] + '\\s*[:,\\-]?\\s+', 'i');
    if (re.test(t)) {
      var rest = t.replace(re, '');
      return rest ? rest : t;
    }
  }
  return t;
}

/* -> { group, emoji, sprite, cleanText } */
function classifyTask(text) {
  var words = rulesWords_(text);
  var group = 'normal', emoji = '', sprite = '', i;
  for (i = 0; i < RULE_GROUPS.length; i++) {
    if (rulesHasAny_(words, RULE_GROUPS[i].keywords)) { group = RULE_GROUPS[i].id; break; }
  }
  for (i = 0; i < RULE_ICONS.length; i++) {
    if (rulesHasAny_(words, RULE_ICONS[i].keywords)) { emoji = RULE_ICONS[i].emoji; sprite = RULE_ICONS[i].sprite; break; }
  }
  return { group: group, emoji: emoji, sprite: sprite, cleanText: rulesCleanText_(text) };
}

/* Title for calendar events / notifications: "💊 Take meds". Never doubles the emoji. */
function decorateTitle(text, emoji) {
  text = String(text || '');
  if (!emoji || text.indexOf(emoji) === 0) { return text; }
  return emoji + ' ' + text;
}

/* Lookup helper: group id -> group record (falls back to normal). */
function groupById(id) {
  for (var i = 0; i < RULE_GROUPS.length; i++) { if (RULE_GROUPS[i].id === id) { return RULE_GROUPS[i]; } }
  return RULE_GROUPS[RULE_GROUPS.length - 1];
}

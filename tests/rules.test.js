/* Color groups, emoji and sprite rules (backend/Rules.js) */

test('urgent call the pharmacy -> urgent, phone, prefix stripped', function () {
  var c = classifyTask('urgent call the pharmacy');
  eq(c.group, 'urgent'); eq(c.emoji, '📞'); eq(c.sprite, 'phone');
  eq(c.cleanText, 'call the pharmacy');
});

test('take meds -> health, pill', function () {
  var c = classifyTask('take meds');
  eq(c.group, 'health'); eq(c.emoji, '💊'); eq(c.sprite, 'pill');
});

test('pay electric bill -> important, coin', function () {
  var c = classifyTask('pay electric bill');
  eq(c.group, 'important'); eq(c.emoji, '💸'); eq(c.sprite, 'coin');
});

test('walk Ben -> normal group, dog sprite (Ben)', function () {
  var c = classifyTask('walk Ben');
  eq(c.group, 'normal'); eq(c.emoji, '🐕'); eq(c.sprite, 'dog');
});

test('take out the trash -> normal unless routine-sourced, trash icon', function () {
  var c = classifyTask('take out the trash');
  eq(c.group, 'normal'); eq(c.emoji, '🗑️'); eq(c.sprite, 'trash');
});

test('dentist appointment -> important beats health, tooth icon', function () {
  var c = classifyTask('Dentist appointment');
  eq(c.group, 'important'); eq(c.emoji, '🦷'); eq(c.sprite, 'tooth');
});

test('whole words only: medal ceremony does not match med', function () {
  var c = classifyTask('medal ceremony');
  eq(c.group, 'normal'); eq(c.emoji, ''); eq(c.sprite, '');
});

test('no match -> normal, no icon', function () {
  var c = classifyTask('buy milk');
  eq(c, { group: 'normal', emoji: '', sprite: '', cleanText: 'buy milk' });
});

test('Important: prefix with punctuation is stripped', function () {
  eq(classifyTask('Important: renew license').cleanText, 'renew license');
  eq(classifyTask('Important: renew license').group, 'important');
});

test('a task that is only the word urgent keeps its text', function () {
  eq(classifyTask('urgent').cleanText, 'urgent');
});

test('decorateTitle prefixes once and never doubles', function () {
  eq(decorateTitle('take meds', '💊'), '💊 take meds');
  eq(decorateTitle('💊 take meds', '💊'), '💊 take meds');
  eq(decorateTitle('buy milk', ''), 'buy milk');
});

test('every icon emoji is one iOS 12 can show (Emoji 11 or older)', function () {
  var IOS12_EMOJI = ['💊', '🗑️', '🦷', '📞', '💸', '💪', '🛒', '🧺', '🐕', '❤️', '🎂', '💧'];
  for (var i = 0; i < RULE_ICONS.length; i++) {
    ok(IOS12_EMOJI.indexOf(RULE_ICONS[i].emoji) > -1, 'not allowed on iOS 12: ' + RULE_ICONS[i].emoji);
  }
});

test('group colors match the approved palette', function () {
  var want = { urgent: ['11', '#D9776B'], important: ['6', '#E39B5B'], routine: ['5', '#D9C26A'],
               health: ['2', '#7FB8A4'], normal: ['7', '#6FA3C7'] };
  for (var i = 0; i < RULE_GROUPS.length; i++) {
    var g = RULE_GROUPS[i];
    eq([g.colorId, g.hex], want[g.id], g.id);
  }
  eq(RULE_GROUPS.length, 5);
});

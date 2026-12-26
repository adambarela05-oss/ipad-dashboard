/* What the buddy understands (js/talk.js). Now = Saturday, Dec 26, 2026, 10:00 AM. */
var TALK_NOW = new Date(2026, 11, 26, 10, 0).getTime();
function said(t) { return talkParse(t, TALK_NOW); }
function ev(title, date, time) { return { action: 'add_event', title: title, date: date, time: time || '' }; }
test('talk: the six example sentences', function () {
  eq(said('Add dentist tomorrow at 2pm'), ev('Dentist', '2026-12-27', '14:00'));
  eq(said('Remind me to ship cards tonight at 7'), ev('Ship cards', '2026-12-26', '19:00'));
  eq(said('Move my Tucson trip to Saturday'), { action: 'move_event', title: 'my Tucson trip', new_date: '2027-01-02', new_time: '' });
  eq(said('Mark pack orders as done'), { action: 'complete_task', title: 'pack orders' });
  eq(said('What do I have today?'), { action: 'list_day', date: '2026-12-26' });
  eq(said('Add buy top loaders to my to-do list'), { action: 'add_todo', title: 'Buy top loaders' });
});
test('talk: the way dictation writes it', function () {
  eq(said('Add dentist tomorrow at 2 PM.'), ev('Dentist', '2026-12-27', '14:00'));
  eq(said('Add dentist tomorrow at 2:30 p.m.'), ev('Dentist', '2026-12-27', '14:30'));
  eq(said('Hey Ben, can you add milk to my to do list please'), { action: 'add_todo', title: 'Milk' });
  eq(said('Remind me tonight at seven to ship cards'), ev('Ship cards', '2026-12-26', '19:00'));
  eq(said('What\u2019s on my calendar tomorrow'), { action: 'list_day', date: '2026-12-27' });
});
test('talk: days', function () {
  eq(said('add haircut on friday'), ev('Haircut', '2027-01-01'));
  eq(said('add haircut next friday'), ev('Haircut', '2027-01-01'));
  eq(talkParse('add haircut next friday', new Date(2026, 11, 28, 9).getTime()), ev('Haircut', '2027-01-08'));
  eq(said('add card show jan 16 at 11am'), ev('Card show', '2027-01-16', '11:00'));
  eq(said('add rent on 1/1'), ev('Rent', '2027-01-01'));
  eq(said('add call mom day after tomorrow'), ev('Call mom', '2026-12-28'));
  eq(said('add oil change in 2 weeks'), ev('Oil change', '2027-01-09'));
  eq(said('add party feb 30').date, undefined);
});
test('talk: times', function () {
  eq(said('remind me to stretch in 20 minutes'), ev('Stretch', '2026-12-26', '10:20'));
  eq(said('remind me to call the bank at 9'), ev('Call the bank', '2026-12-27', '09:00'));
  eq(said('remind me to walk Ben at 4'), ev('Walk Ben', '2026-12-26', '16:00'));
  eq(said('add gym tomorrow morning'), ev('Gym', '2026-12-27', '09:00'));
  eq(said('add lunch with Sam at noon'), ev('Lunch with Sam', '2026-12-26', '12:00'));
  eq(said('add breakfast tomorrow morning at 8'), ev('Breakfast', '2026-12-27', '08:00'));
});
test('talk: numbers and day words inside a name are left alone', function () {
  eq(said('add buy 3 top loaders'), { action: 'add_todo', title: 'Buy 3 top loaders' });
  eq(said('add order 25 sleeves to my list'), { action: 'add_todo', title: 'Order 25 sleeves' });
  eq(said('add sun hat'), { action: 'add_todo', title: 'Sun hat' });
  eq(said('add morning meds'), { action: 'add_todo', title: 'Morning meds' });
});
test('talk: done, move, delete, undo', function () {
  eq(said('I finished pack orders').title, 'pack orders');
  eq(said('check off walk ben'), { action: 'complete_task', title: 'walk ben' });
  eq(said('pack orders is done').action, 'complete_task');
  eq(said('move dentist to monday at 3pm'), { action: 'move_event', title: 'dentist', new_date: '2026-12-28', new_time: '15:00' });
  eq(said('move trip to tucson to saturday').title, 'trip to tucson');
  eq(said('reschedule gym'), { action: 'move_event', title: 'gym', new_date: '', new_time: '' });
  eq(said('delete gym'), { action: 'delete_task', title: 'gym' });
  eq(said('remove milk from my list'), { action: 'delete_task', title: 'milk' });
  eq([said('undo').action, said('yes').action, said('never mind').action], ['undo', 'yes', 'no']);
});
test('talk: never guesses', function () {
  eq(said('blue elephants').action, 'unknown');
  eq(said('').action, 'unknown');
  eq(said('add').action, 'unknown');
});
test('talk: finds the right task, or all that fit', function () {
  var t = [{ id: 1, text: 'Pack orders' }, { id: 2, text: 'Pack gym bag' }, { id: 3, text: 'Pack' }, { id: 4, text: 'Tucson trip' }];
  function ids(q) { return talkFind(t, q).map(function (x) { return x.id; }); }
  eq(ids('my pack order'), [1]); eq(ids('pack'), [3]); eq(ids('the Tucson trip'), [4]); eq(ids('taxes'), []); eq(ids('the'), []);
  eq(talkFind(t.slice(0, 2), 'pack').length, 2);
});
test('talk: ranges, years, repeats and alarms', function () {
  eq(said('add a meeting from 2 to 3pm tomorrow'), ev('Meeting', '2026-12-27', '14:00'));
  eq(said('add event card show january 16th 2027 at 11 am'), ev('Card show', '2027-01-16', '11:00'));
  eq(said('change dentist from 2 to 3'), { action: 'move_event', title: 'dentist', new_date: '', new_time: '15:00' });
  eq(said('add take out trash every thursday'), { action: 'cant', why: 'repeat' });
  eq(said('set an alarm for 7'), { action: 'cant', why: 'alarm' });
});

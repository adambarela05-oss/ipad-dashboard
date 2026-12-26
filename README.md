# iPad wall board

A calendar, task and to-do board for an old iPad (iPad mini 2, iOS 12), with Ben
the desk buddy. It also works on a phone. No PC needs to be on, and there is
nothing to pay for.

## Use it

1. Open the board on the iPad from its Home Screen icon.
2. Tap **Talk to me**.
3. Type what you need, or tap the **microphone on the iPad keyboard** and say it.
4. Tap **Send**.

Things to say:

- Add dentist tomorrow at 2pm
- Remind me to ship cards tonight at 7
- Add buy top loaders to my to-do list
- Mark pack orders as done
- Move dentist to Saturday (asks first)
- Delete print stickers (asks first)
- What do I have today? / What's next? / Show my to-do list
- Undo

If the microphone is missing: iPad Settings > General > Keyboard > Enable Dictation.

## Good to know

- **It is not a chatbot.** Ben knows a fixed set of requests. When he is not sure, he says so and changes nothing.
- **Internet.** Once the board is open, Ben understands you with no internet. Changes wait on the iPad and are sent when
  the connection is back. The keyboard microphone is Apple's, and usually needs internet.
- **Your data.** Ben sends what you say to nobody. The task or event he makes is saved like any other on the board:
  on the iPad, and in your own Google Sheet and Google Calendar.
- **Google events.** Events made in Google Calendar show on the board, but Ben can't move or delete them.
- **Not yet:** repeating events and alarms that ring.

## For whoever works on the code

- Plain ES5, no build step: it has to run on Safari 12. `js/talk.js` holds Ben's words and panel.
- `node tests/run-unit.js` runs the unit tests. `node tests/shot-talk.js` talks to Ben in a real browser with a pretend Google.
- `serve.ps1` serves the folder on a Windows PC to try changes.
- Change `version.json` with every release (UTC time, `yyyymmddHHMM`) so open boards reload themselves.

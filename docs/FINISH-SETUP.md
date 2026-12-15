# Finish setting up the wall board

The code is done. These last steps need your computer, iPad and iPhone.
Do them in order. Each one takes a few minutes.

## 1. Send the new Google script live (on your Windows PC)

The Google script got new things: Siri's "add" action and spoken summary,
and events for any month (for the Month page). Send it to Google and update
the existing link, so nothing else has to change:

```powershell
cd ipad-dashboard\backend
clasp push
clasp deploy -i AKfycbwyySYpl1cEva0JYQnCocy48vmjgGnKInRymT7zyWU4JEgcn7c2GQW3-X7T0UZnUBlK -d "Month view"
cd ..
powershell -File tests\smoke-backend.ps1
```

Every line of the smoke test should start with `OK`. The smoke test also
runs the routines setup once, which:

- adds your **morning stack** to the Sheet's Routines tab
  (workdays 8:30 AM: meds & vitamins → review the board → overdraft
  reports; weekends 10:00 AM: meds & vitamins → review the board), and
- updates the phone alerts so you get a buzz **5 minutes early** and on time.

To change the stack later, edit those rows in the Routines tab (or ask
Claude), then run the setup again by opening this in a browser:
`<your board link>?action=setupRoutines&key=<your private key>`

## What's on the screen

- **The week:** today (wider) plus the next six days. Up to 3 cards a day;
  "+N more" opens the whole day.
- **Tap a task** to check it off; tap again to undo. **Press and hold** a
  task for a Delete button.
- **+** adds a task: what it is, which day (or no day), and an optional time.
  Tasks with no day sit in the **To do** strip at the bottom.
- **5 minutes before** anything with a time, an orange band says "Start
  wrapping up". Tap **OK** to dismiss it.
- **Mornings**, your stack shows at the top. Tap the green step when it's
  done; "Review the board" checks itself once you touch the board.
- **Month** (bottom) opens the whole month: arrows or a swipe for other
  months, **Today** to come back, tap a day to see everything on it (an
  empty day says you're free). Other months need the updated Google script
  from step 1; until then it shows only the next few weeks.
- **Notes** (bottom) holds the Morning/Afternoon/Evening plan and the brain
  dump. Your name for the greeting is `NAME` in `js/config.js`.

## 2. Put the board on the web (GitHub Pages)

1. Open https://github.com/adambarela05-oss/ipad-dashboard/settings/pages
2. Under **Build and deployment**, Source: **Deploy from a branch**,
   Branch: **main**, folder **/ (root)**, then **Save**.
3. After a minute the page shows the address:
   `https://adambarela05-oss.github.io/ipad-dashboard/`

GitHub Pages is only free for **public** repositories on a free account.
The private key is never in the code (it lives in `.board-key`, which git
ignores), so making the repository public is safe.

## 3. iPad

1. In Safari, open the address from step 2. The **Connect your board** screen
   appears: paste the board link and the private key (Claude can give you
   both as a single setup link instead).
2. Share button → **Add to Home Screen** → name it "Board".
3. Delete the old home-screen icon.
4. Settings → Display & Brightness → Auto-Lock: **Never**. Brightness
   30–40%. Guided Access (Settings → Accessibility) is optional.

New versions now load by themselves: the board checks `version.json` every
30 minutes and reloads when it changes.

## 4. iPhone: phone view

Open the same address in Safari on the iPhone. It shows the phone view
automatically: Next up, the one thing, tasks (add and check off) and the
brain dump. No weather, art or night dimming. Connect it the same way, then
Share → **Add to Home Screen**.

Also install the **Google Calendar** app, sign in, and turn its
notifications on. That is what makes timed tasks buzz your phone.

## 5. Siri: "Add to my board"

In the Shortcuts app, tap **+**, name the shortcut **Add to my board**, and
add these actions:

1. **Dictate Text** (Stop Listening: After Pause).
2. **Get Dates from Input** (input: Dictated Text).
3. **Format Date**: Date = Dates, Date Format **ISO 8601**, Include ISO
   8601 Time: on. (If you said no time, this comes out empty, which is fine.)
4. **Get Contents of URL**
   - URL: your board link (the `.../exec` address)
   - Method: **POST**, Request Body: **JSON**, with these Text fields:
     - `action` = `add`
     - `key` = your private key
     - `text` = *Dictated Text*
     - `due` = *Formatted Date*
5. **Get Dictionary Value**: Value for `message` in Contents of URL.
6. **Speak Text**: Dictionary Value.

Try it: "Hey Siri, add to my board" … "urgent call the pharmacy at 3 PM".
Siri answers something like "Added. Future you says thanks. I'll remind you
at 3:00 PM." The task shows on the wall within about a minute, in red with
the phone icon, and the phone buzzes at 3.

## 6. Siri: "What's on my board"

New shortcut, named **What's on my board**:

1. **Get Contents of URL**: your board link, Method **POST**, Request Body
   **JSON**: `action` = `summary`, `key` = your private key.
2. **Get Dictionary Value**: Value for `spoken`.
3. **Speak Text**: Dictionary Value.

Siri reads your one thing, how many tasks are left and the first three.

## 7. Check that it all works together

- [ ] Siri add with a time → row on the wall, event in Google Calendar, phone buzzes on time
- [ ] Check it off on the iPad → confetti; shows done on the phone too
- [ ] Claude adds "walk Ben" → Ben's sprite appears
- [ ] Tuesday trash routine is on the board
- [ ] Night dimming and Art Mode still work on the iPad

Jokes can be switched off: `JOKES: false` in `js/config.js` (board), and a
Script Property `JOKES` = `0` in the Google script (Siri).

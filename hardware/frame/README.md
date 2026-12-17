# iPad mini 2 frame

A 3D-printed frame for the wall dashboard. It hangs on IKEA Skådis, on one wall screw, or stands on a desk.
Made for a **Bambu Lab P2S** (every part fits the 256 mm plate). All parts are PLA, no supports.

![front](renders/front.png)

## Parts (in `stl/`)

| File | What it is | Where it goes |
|---|---|---|
| `fittest.stl` | Button end of the frame only | Print this first |
| `frame.stl` | Front frame | Front |
| `button.stl` | Push-button over the Home button | In the frame's round hole |
| `notch_plug.stl` | Fills the charging-cable notch | Only if no cable |
| `cover.stl` | Snap-on back | Back |
| `mount_skadis.stl` | Skådis hooks | Top slot on the back |
| `mount_keyhole.stl` | One-screw wall hanger | Top slot on the back |
| `mount_stand.stl` | Desk stand | Bottom slot on the back |

## Get the files

1. On your PC, open your web browser and go to github.com/adambarela05-oss/ipad-dashboard.
2. Click **hardware**, then **frame**, then **stl**.
3. Click a file name, then click the **Download** button (the down-arrow, top right of the file view).

## 1. Print the fit test (about an hour)

1. Open **Bambu Studio**.
2. Click **File → Import → Import 3MF/STL/STEP/SVG/OBJ…** and pick `fittest.stl` and `button.stl`.
   It lands face-down, ready to print. Don't click **Auto orient**.
3. Top left, under **Printer**, pick **Bambu Lab P2S 0.4 nozzle**. Under **Filament**, pick your PLA.
4. On the left, click the **Process** tab:
   - **Quality → Layer height:** 0.2 mm
   - **Strength → Wall loops:** 3
   - **Strength → Sparse infill density:** 15 %
   - **Support → Enable support:** off
5. Top right, click **Slice plate**, then **Print plate**.

## 2. Check it on the real iPad

Lay the fit test face-down and drop the iPad's button end into it. Check:

- The iPad's corner fits snugly without forcing.
- The window edge doesn't cover any of the screen.
- The round hole sits over the Home button.
- Put the button in the hole (rim toward the iPad) and press it: the iPad should react. If it doesn't, tell Claude.
- The notch lines up with the charging port.

Too tight, too loose, or off? Tell Claude what you see. Every size and position is one number in `params.scad`.

## 3. Print the rest

Same settings as the fit test, and don't rotate anything: each file is already in its print position.

- **Plate 1:** `frame.stl`, plus `notch_plug.stl` beside it (same color as the frame). Reuse the button from the fit test.
- **Plate 2:** `cover.stl`.

**Optional textured outside:** before slicing the frame, on the left click the **Process** tab, then **Others → Fuzzy skin**, and pick **Contour**. That roughens only the outside edge; the inside and the clip grooves stay smooth. The front face already gets a texture from the textured plate.
- **Plate 3:** the mount(s) you want. The Skådis mount prints standing up and the desk stand prints on its side; that's on purpose.

Test the Skådis mount on your board before you rely on it. The hole sizes came from other Skådis owners, not from IKEA.

## 4. Put it together

1. Lay the frame face-down on a towel.
2. Drop the button into its round hole, rim side up (the ring texture faces out).
3. Lay the iPad in face-down, Home button over the button.
4. If you won't charge it, push the plug into the notch.
5. Put the cover on, notch at the bottom. Press around the edge until all 6 clips click.
6. Slide a mount into its slot from the bottom edge until it stops. It wedges tight at the top.
   - Skådis or wall screw: the **top** slot.
   - Stand: the **bottom** slot.

To take the cover off, put a coin in the notch at the bottom edge and twist.

## Hang it

- **Skådis:** tilt the bottom of the frame out, put both hooks into two holes in one row, let it drop, then swing the bottom in. The small peg goes into the hole below and stops it lifting off.
- **Wall screw:** drive a pan-head screw (head up to 9 mm across) into a wall anchor. Leave a 2.5–3 mm gap under the head, with the top of the head no more than 5.5 mm from the wall. Put the head through the round hole, then let the frame drop.
- **Desk:** slide the stand into the bottom slot. The frame leans back 25°. On a slick desk, stick two small rubber feet under the stand so it doesn't slide when you tap the screen.

![on Skådis](renders/skadis.png) ![stand](renders/stand-back.png)

## For changes

The model is OpenSCAD. `./build.sh` rebuilds every STL; `python3 -m pytest -q test_parts.py` checks the fit.
`assembly.scad` shows everything in place (set `SCENE` to `front`, `back`, `skadis` or `stand`).

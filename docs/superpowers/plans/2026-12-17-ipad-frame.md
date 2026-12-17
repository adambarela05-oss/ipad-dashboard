# iPad Frame Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Printable, parametric parts for a two-piece iPad mini 2 frame:
- a flush push-button,
- a plug for the cable notch,
- three clip-on mounts (Skådis, keyhole, stand),
- a small fit-test print that comes first.

**Architecture:** One OpenSCAD file per part. All of them `include` a shared `params.scad`, so each size lives in one place. `build.sh` renders every part to `stl/`. `test_parts.py` uses trimesh to check every STL: it must be watertight, fit the P2S plate, and match the sizes pinned below.

**Tech Stack:** OpenSCAD 2021.01 (CLI); Python 3 with `trimesh` and `numpy` (pip); pytest.

**Spec:** `docs/superpowers/specs/2026-12-17-ipad-frame-design.md`

## Global Constraints
- **Printer:** Bambu Lab P2S with AMS 2. Every part's bounding box must be ≤ 256 × 256 × 256 mm.
- **iPad mini 2:** 200 × 134.7 × 7.5 mm, landscape. The Home button and Lightning port are on the **right**, centered on that short edge.
- **Display:** active area about 160.5 × 120.6 mm, centered.
- **Home button:** centered about 10 mm in from the right edge, about 11 mm across.
- **Window:** screen only, about 162 × 122 mm. The black bezels and the Home button are covered.
- **Outside size:** about 215 × 150 mm. Depth is whatever the parts need, about 14–16 mm.
- **Supports:** none. Each part has a flat print face. The front frame prints face-down.
- **Color:** one color. The button face has a ring texture for touch.
- **Material:** PLA by default. PETG only for direct sun.
- **Load:** the iPad weighs about 330 g, and frame plus mount about 200 g. Design the hanging mounts for 1 kg.

## Review Focus
1. **The real iPad differs from the numbers:** corner radius, screen offset and button position. A fit-test print checks all three before the big print (Task 1). Every one of those sizes is a parameter.
2. **The button presses the Home button with no touch, or rattles.** The gap must stay 0.2–0.4 mm in the assembled stack. Task 2 asserts this.
3. **The cover pops off when the frame hangs from the mount.** The load goes through the cover's snaps. Task 3 asserts the snap overlap and count.
4. **A mount slides out of its slot when the frame is bumped.** Each slot has a stop at the bottom and a detent. Task 4 asserts both.
5. **The stand tips backward, or the frame slides forward.** The stand's foot must reach far enough behind the center of mass. Task 4 asserts this.

---

## File Structure (all under `hardware/frame/`)
- `params.scad`: every size; no geometry.
- `lib.scad`: shared shapes: `rbox(w,h,d,r)`, `dovetail(len, wide, narrow, depth)`, `snap_hook(...)`.
- `fittest.scad`, `frame.scad`, `button.scad`, `notch_plug.scad`, `cover.scad`, `mount_skadis.scad`, `mount_keyhole.scad`, `mount_stand.scad`: one part each, laid flat in print orientation.
- `assembly.scad`: all parts in place, for preview renders only.
- `build.sh`: renders each part file to `stl/<name>.stl`. Exits non-zero on any OpenSCAD error or warning.
- `test_parts.py`: pytest checks on the STLs.
- `README.md`: print notes, in plain steps.

---

### Task 1: Parameters, tools and the fit-test print

**Files:**
- Create: `hardware/frame/params.scad`, `lib.scad`, `fittest.scad`, `build.sh`, `test_parts.py`

**Interfaces:**
- **Produces:**
  - params: `IPAD_W=200, IPAD_H=134.7, IPAD_T=7.5, IPAD_R=10`, `CLEAR=0.4`, `LIP=2`, `BORDER=7`, `WIN_W=162, WIN_H=122, WIN_R=2`, `BTN_X=10` (from the right edge of the iPad), `BTN_D=12`, `PORT_W=12, PORT_H=7`.
  - Derived: `OUT_W = IPAD_W + 2*(CLEAR+BORDER)`, `OUT_H = IPAD_H + 2*(CLEAR+BORDER)`.
  - Python helper `bbox(name) -> (x, y, z)`.
  - `build.sh [part...]`.

- [ ] **Step 1: Write the failing tests in `test_parts.py`.** For every STL in `stl/`: `mesh.is_watertight`, and every bbox axis ≤ 256. Plus:
  - `test_fittest_size`: the fit test's bbox x ≤ 60, y ≤ 160, z ≤ 12.
  - `test_outer_size`: `OUT_W` between 214 and 216.
  - Read the parameters by running `openscad -o /dev/null -D` with `echo()` in `params.scad`; parse the `ECHO:` lines.
- [ ] **Step 2: Run `cd hardware/frame && ./build.sh && pytest -q test_parts.py`.** Expected: FAIL, `fittest.stl` missing.
- [ ] **Step 3: Write `params.scad`, `lib.scad` and `fittest.scad`.** The fit test is the right-hand 55 mm strip of the front frame at full height, printed face-down. It has the window edge, the button hole and recess, the cable notch, and both right corners. That checks the corner radius, window edge, button and notch on the real iPad for about 1 hour of print time.
- [ ] **Step 4: Run the build and the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `hardware/frame/*` and the STLs. They are small; commit them so the owner can download straight from GitHub.

### Task 2: Front frame, push-button and notch plug

**Files:**
- Create: `frame.scad`, `button.scad`, `notch_plug.scad`
- Modify: `test_parts.py`, `fittest.scad` (cut from `frame.scad` so both stay identical)

**Interfaces:**
- **Consumes:** Task 1 params.
- **Produces:**
  - `module front_frame()`
  - params `SNAP_SLOT_*`: the pockets in the inner wall the cover's hooks catch on; 6 of them, 2 on each long side and 1 on each short side.
  - `BTN_CAP_D=11.4, BTN_FLANGE_D=15, BTN_FLANGE_T=0.8, BTN_RECESS=1.0, BTN_GAP=0.3`
  - `NOTCH_*`

- [ ] **Step 1: Add the failing tests.**
  - `test_frame_size`: bbox ≈ (`OUT_W`, `OUT_H`, `LIP + IPAD_T + CLEAR + ledge`) within 0.5 mm.
  - `test_button_stack`: `LIP - BTN_RECESS + BTN_FLANGE_T + BTN_GAP == BTN_CAP_LEN`, so the cap is flush. Also 0.2 ≤ `BTN_GAP` ≤ 0.4.
  - `test_button_fits_hole`: `BTN_D - BTN_CAP_D` is between 0.4 and 0.8.
  - `test_plug_fits_notch`: the plug's bbox is 0.2–0.3 mm under the notch on each side.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement the three parts.**
  - **Frame**, printed face-down:
    - window chamfered 1 mm at the front;
    - button hole plus a recess in the back of the lip;
    - notch in the right wall at the port position;
    - snap pockets.
  - **Button**, printed face-up: flange on the plate, cap on top. The cap face has 3 concentric rings 0.3 mm deep.
  - **Plug:** a block with 2 small snap ribs 0.3 mm high.
- [ ] **Step 4: Run the build and the tests.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 3: Back cover

**Files:**
- Create: `cover.scad`
- Modify: `test_parts.py`

**Interfaces:**
- **Consumes:** `SNAP_SLOT_*`.
- **Produces:**
  - `module back_cover()`
  - `module mount_slot()`: a female dovetail, open at the top, with a stop at the bottom and a detent dimple.
  - Params: `SLOT_UPPER_Z` (upper third, for hanging), `SLOT_LOWER_Z` (lower third, for the stand), `SLOT_W=60`, `DT_ANGLE=45`, `SLOT_DEPTH=3`, `DETENT_D=2`.

- [ ] **Step 1: Add the failing tests.**
  - `test_cover_snaps`: 6 hooks, overlap ≥ 0.8 mm. Read the count from the params echo.
  - `test_cover_holds_ipad`: the cover pushes the iPad's back 0.2 mm into the lip (light preload; no rattle).
  - `test_cover_vents`: open vent area ≥ 15 % of the cover, kept clear of the slots.
  - `test_total_depth`: assembled depth is between 14 and 16 mm.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement `back_cover()`.**
  - A 3 mm plate with 6 snap hooks.
  - Two dovetail slots, built up on bosses so the plate stays thin elsewhere.
  - Vent slots.
  - A notch for the cable on the right.
  - Printed with the outside face down.
- [ ] **Step 4: Run the build and the tests.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 4: The three mounts

**Files:**
- Create: `mount_skadis.scad`, `mount_keyhole.scad`, `mount_stand.scad`
- Modify: `test_parts.py`

**Interfaces:**
- **Consumes:** `SLOT_*`, `DT_ANGLE`, `DETENT_D`.
- **Produces:**
  - `module tongue()`: the male dovetail all mounts share, with a detent bump, 0.25 mm clearance per side.
  - Params `SKADIS_*`.

- [ ] **Step 1: Verify the Skådis sizes from IKEA's product page or a published drawing before modelling.** Check hole size, hole pitch, row offset and board thickness. Put them in `SKADIS_*`, with the source URL in a comment. If no source can be reached, ask the owner to measure one hole and the gap between two holes.
- [ ] **Step 2: Add the failing tests.**
  - `test_tongue_fits_slot`: per-side clearance between 0.2 and 0.3 mm.
  - `test_skadis_two_pegs`: 2 pegs, spacing equal to a valid hole pitch, each peg thinner than the hole by at least 0.4 mm, plus a lock tab.
  - `test_keyhole`: the head hole fits a 9 mm screw head; the slot is 4.5 mm wide.
  - `test_stand_stable`: the foot reaches at least 70 mm behind the front face at the 65° viewing angle.
- [ ] **Step 3: Run the tests.** Expected: FAIL.
- [ ] **Step 4: Implement the three mounts on `tongue()`.** Each prints flat with no supports. The Skådis pegs print lying on their side, so the hook isn't weak across layer lines.
- [ ] **Step 5: Run the build and the tests.** Expected: PASS.
- [ ] **Step 6: Commit.**

### Task 5: Assembly preview and print notes

**Files:**
- Create: `assembly.scad`, `README.md`, `renders/*.png`

- [ ] **Step 1: Write `assembly.scad`.** It shows every part in place, using a stand-in iPad.
- [ ] **Step 2: Render previews.** Front, back, on Skådis, on the stand. Use `xvfb-run openscad` at 1200 × 900. Check each picture by eye: no gaps or overlaps.
- [ ] **Step 3: Write `README.md`.** Keep it short and use plain steps. Each step names the app (Bambu Studio) and where to click. Order:
  1. Print the fit test (part, settings, time).
  2. What to check on the real iPad.
  3. Print the rest, with orientation, material, 0.2 mm layers and 15 % infill (frame and cover 3 walls).
  4. Assembly order: button, iPad, cover, mount.
- [ ] **Step 4: Run the full build and tests.** Expected: all pass.
- [ ] **Step 5: Commit.**

# 3D-printed frame for the wall-board iPad — design

## Why
The board runs around the clock on an iPad mini 2 in landscape. The owner
wants it to look like a framed picture rather than a bare tablet. It also
has to move between three places without reprinting anything: their IKEA
Skådis pegboard, a single screw in the wall, and a desk.

## Goals
- A frame that shows only the screen. The black bezels and the Home button
  are covered.
- A flush push-button over the Home button, so it can still be pressed.
  Its face has a light texture so it can be found by touch.
- Three mounts that clip on and off without tools: a Skådis hook, a
  keyhole plate for one wall screw, and a desk stand.
- A clip-in cover that fills the charging-cable notch when no cable is used.
- Every part prints on the owner's only printer, a **Bambu Lab P2S with
  AMS 2** (256 × 256 × 256 mm build volume), with no supports.

## Non-goals
- Other iPad models. The design is for the iPad mini 2 only, though the
  sizes are parameters so it could be adapted later.
- Hiding the cable inside a wall. The cable runs outside, down from the
  notch.

## Anti-goals (a failure even if it technically works)
- The iPad rattles in the frame, or can fall out.
- The push-button sticks, rattles loose, or presses the Home button
  without anyone touching it.
- A mount lets the frame slip or tip. The board hangs all day above
  people.
- The iPad overheats because it is sealed in while charging.

## Constraints
- **iPad mini 2:** 200 × 134.7 × 7.5 mm with rounded corners. Display
  7.9", active area about 160.5 × 120.6 mm, centered. The Home button is
  centered on one short edge, about 10 mm in from that edge, about 11 mm
  across. The Lightning port is centered on the same short edge, so it is
  on the right in landscape with the Home button on the right.
- **Printer:** a single part must fit 256 × 256 mm. The AMS 2 allows a
  second color, but the owner chose one color for everything.
- **Material:** PLA by default. PETG is an option for the frame if it sits
  in a sunny window.

## Approaches considered
1. **Two pieces: front frame plus a snap-on back cover (chosen).** The
   iPad drops in from the back, and the cover snaps on and holds it tight.
   Both pieces print flat without supports. The mounts clip into the back
   cover, which is the strongest place for them.
2. **One piece, with the iPad sliding in from the top.** This takes one
   print and the iPad comes out faster. The fit is looser, and the mounts
   hang off thin retaining lips.

The owner picked approach 1.

## The design (as decided with the owner)
- **Front frame:** about 215 × 150 mm outside, about 13 mm deep with the
  back cover on. The front face is a 2 mm lip. The window is cut to the
  screen only (about 162 × 122 mm, small corner radius). Covering the
  bezels makes the side borders wider than the top and bottom; the owner
  accepted this.
- **Push-button:** a separate printed disc, in the same color as the frame.
  - The cap sits flush in a round hole in the front lip, over the Home
    button.
  - A thin flange on its back sits in a shallow recess in the back of the
    lip. The flange stops it falling out the front.
  - The face has a ring texture so it can be found by touch.
  - It goes in from the back before the iPad.
- **Charging notch:** on the right wall, where the Lightning port is,
  sized for a right-angle Lightning plug. A clip-in cover fills it flush
  when it isn't needed.
- **Back cover:** snaps into the frame. It holds the iPad against the
  front lip with no play. It has vent slots for heat while charging, and
  it carries the slot that the mounts clip into.
- **Mount slot:** one slot in the upper half of the back cover. Each mount
  slides in and stays put.
  - **Skådis hook:** hooks into the pegboard holes, so the frame hangs flat
    against the board.
  - **Keyhole plate:** hangs on one screw and stays level.
  - **Desk stand:** holds the frame in landscape at a comfortable viewing
    angle. The mockup used about 65°.
- **Look:** one color. Edges softly rounded. The mockup images are in
  this conversation; the throwaway model is not kept.

## Calls made while writing this up (owner to check)
- **Which way the iPad faces:** landscape with the Home button and
  Lightning port on the **right**, as in the mockup. The button hole,
  cable notch and mount slot all follow from this.
- **The push-button has no spring.** It floats with a small gap (about
  0.3 mm) above the Home button, so it only presses when touched. The
  flange keeps it from falling out. Fit-test it first.
- **Weight:** the iPad is about 330 g, and the frame will probably add
  150–200 g. The Skådis hook uses **two pegs** with a small lock tab so it
  can't swing or lift out. The keyhole plate hangs on one screw, as asked,
  with a wide flat back so it stays level.
- **Depth is not fixed at 13 mm.** It becomes whatever the iPad, cover
  snaps and vents need, probably 14–16 mm. The cable notch fits a common
  right-angle Lightning plug of about 12 × 7 mm, and the cable runs out
  sideways.
- **The stand gets its own lower slot**, so the frame can't tip backward.
  The upper slot is for hanging. The stand is a fixed angle, about 65°.
- **Material:** PLA is fine for both parts. A charging iPad stays well below
  PLA's softening point (about 55 °C). Use PETG instead only if the board
  sits in direct sun.

## Left to the builder
- Exact clearances, snap-fit geometry, slot shape (a dovetail was the
  working idea), the push-button's travel and recess depth, and vent
  pattern. Test each with a small fit-test print before the full frame.
- Skådis hole pattern and board thickness. Measure or verify these; don't
  rely on memory.
- How the stand attaches (fixed angle or folding) and its exact angle.
- Fitting the screen window and button hole to the real iPad. Measure the
  owner's device, or have them check a fit-test print.
- Deliverables: an editable parametric model (OpenSCAD) with the key sizes
  at the top, STL files for each part, and short print notes: orientation,
  material, and which part to print first.

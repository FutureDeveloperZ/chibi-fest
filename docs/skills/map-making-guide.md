# Map-Making Guide for a 3D Action Game (for you and your AI assistant)

This is a working method for building game maps with an AI coding assistant. It does not depend on any engine (Unity, Godot, Unreal, three.js, etc.). Give this whole file to the AI at the start of a map job and tell it: "Follow this guide. Ask me before skipping a step."

It came out of building arena shooter maps for phones. Most of it also fits a zombie or co-op game. Where a rule is for one-vs-one arena play only, it says so.

---

## 0. Rules for the AI

- **Do only the change I named.** Before editing, restate it in one sentence. Propose any extra piece (railing, wall, prop) first. Never slip one in.
- **Never drop or simplify a shape we agreed on.** If something is hard to build, stop and ask.
- **Numbers, not drawings in text.** Write the plan as coordinates and sizes (x, z, floor height, wall top). Never use an ASCII grid of characters for a layout: the AI will build it as square blocks even where you wanted curves.
- **One source of truth.** The written spec (section 2) says what the map is meant to be. When I change my mind, update the spec at once, built or not.
- **Measure, don't guess.** Every "it fits" or "it's fine" needs a number from a script or a test.
- **Show proof.** Never say "fixed" without a screenshot or test result of that exact spot after the fix.

---

## 1. Sources

1. **One layout source**: a top-down sketch or zone map (plus a side view for heights). This is the only thing that sets the shape.
2. **Look sources** (game art, photos): set surfaces, colours and props only, never the layout.
3. Keep every picture in the map's folder, with a short line per picture saying what it shows. The AI should look at these pictures, not only read about them.
4. **One folder per map**: spec, plan picture, reference pictures, in-game screenshots, and helper scripts all live there.

---

## 2. The spec (write it before building)

A plain text file the AI and you both read. It holds:

1. **Engine facts first.** How high a player can jump, the highest ledge a jump reaches, how high a step the player walks up without jumping, the steepest walkable ramp, the player's height and width. Every other number is checked against these.
2. **A top-down plan picture** to scale (SVG or PNG).
3. **Every room and corridor as numbers**: extents, floor height, wall height.
4. **A curve list** for anything round: centre, inner/outer radius, angle range, heights.
5. **Spots**: player spawns, enemy/zombie spawns, items, ammo, weapons, jump pads, the main loop, every way up.
6. **A look section**: which look picture goes to which surface.
7. **Open questions**, each with the AI's suggested answer.
8. **A fun score** against the rules below, one line per rule: met / not met / only playtesting can tell, and why.

### Maps with more than one floor (the AI gets these wrong most)

An AI reading a picture can't tell which floor a room is on: it sees stairs, guesses, and puts a second-floor room on the ground floor. Fix it with numbers, not pictures:

- **Give every room, stair and landing its floor height in metres** in the spec (e.g. "Bar: x 10..22, z 4..12, floor 4.0, ceiling 7.5"). Never just "upstairs".
- **Every stair says where it goes**: bottom floor height, top floor height, which room or landing at each end.
- **One plan picture per floor**, each labelled with its height, not one picture with everything on top of each other. A side view (cut through the stairs) helps a lot.
- **Floor test**: a script probes the floor height at the middle of every room and at both ends of every stair, and fails if it doesn't match the spec. This catches "room built on the wrong floor" right away.
- **Plan from the code, per floor**: a script draws what was actually built, one panel per floor, to put beside the spec's plans.

### Fun rules

1. **Loops**: every room has 2 or 3 exits. No dead end that forces a walk back. (For zombies this matters even more: dead ends are where a player gets cornered.)
2. **Strong items in risky or far-apart places**, so one player can't hold two.
3. **Height**: high ground gives an edge, but has several ways up and can be shot from somewhere.
4. **Every area is recognisable at a glance** (shape, colour, a landmark). The two halves never look alike.
5. **Mixed ranges**: some long sight lines, some tight close spots, cover in steps.
6. **Size fits the player count.** Judge it by run times between places, not by area.
7. **Safe spawns**: never next to a strong item, never in a spot that can be camped, never in sight of another spawn. For zombies: enemy spawns out of the players' sight, not right behind them.
8. **Skill routes**: a jump or trick that is shorter than the normal way.
9. **No mirror** in free-for-all maps (team maps may be symmetric).
10. **Played before judged**: every number is a guess until people actually play it.

### Item placement

- Items stand on flat floor, never on a stair, ramp or edge.
- Each item is placed by hand with a written reason ("a lure at the end of the bridge", "beside the cover people fight over"). Use numbers to check placement afterwards, never to find spots.
- Check walk times: from anywhere a player can stand, the nearest health and the nearest ammo are only a few seconds' run away. Write a script that measures this.

### Room sense (indoor maps)

- Rooms connect through corridors or junctions, not straight door-to-door (one central hall can be the exception).
- Through a door, at least ~4 m of flat floor straight ahead. At the top and the foot of every stair, at least ~3 m of flat floor, never a wall.
- **Headroom follows the jump**: every ceiling is at least player height + jump height above the floor, including above stairs.
- Doorways tall enough to jump through without hitting your head.
- A room's wall is one straight line per side. No little bumps or notches for one prop.
- Fixed props (cabinets, tanks, shelves) stand square to their wall, where their job puts them. Only loose things (barrels, carts) may be slightly turned.

### Jump pads (if your game has them)

- A pad never sits on a running line (in front of a door, at a stair foot).
- One fixed throw. The landing area must be big enough that a player who steps on the pad off-centre still lands safely. Fix it by moving the pad or the landing, not by making the throw "smart".
- Colour tells the throw: e.g. yellow = long throw, blue = short hop.

---

## 3. Get the OK before building

Show the plan picture beside the layout source, list the open questions with suggested answers, and wait for the OK. Write every answer into the spec immediately.

---

## 4. Build

1. Build from the spec's numbers.
2. **One kind, one maker**: every repeated part (stairs, doors, ramps, windows, props) comes from one shared function that takes numbers. A fix to the function fixes every copy. Never hand-build the same kind of thing twice.
3. Tick off every curve and room from the spec in the build report.
4. **Natural ground** (outdoor maps): start from a landform (a valley cut by water, ridges), never one shape repeated. Vary the size and spacing of everything repeated.

### Collision (the most important technical rule)

- **Collision must follow the drawn shape.** If a player can see a rock, a shot must stop on that rock, and a player must not walk through it. If they can see empty air, a shot must not stop there.
- Most engines collide against simple shapes (boxes, capsules, height fields), not the visible mesh. For a curved or round object, build its collision from **several boxes stacked or cut to follow the outline** (for example a rock as horizontal slices about 0.3–0.5 m high, each as wide as the rock at that height), all made from the **same maths the drawing uses**, so they can't drift apart.
- Put that shape maths in a plain logic file that both the drawing code and the collision code import.
- It's fine to keep the player collision simpler than the shot collision. For example, players slide on a smooth wall around a rock so they can't climb it or get stuck under an overhang, while shots hit the real shape.
- Decide on purpose what has no collision (tall grass, sand drifts you wade through, small wall lamps) and write it down, so nobody "fixes" it later.

---

## 5. Checks before "done"

Turn as many of these as you can into scripts or tests that run with one command.

1. **Spec test**: probe floor height at points from the spec (each room, both sides of every edge) and fail on any mismatch.
2. **No shared faces**: no two surfaces on the same plane over the same area (they flicker). Anything laid on a surface sits a few millimetres above it.
3. **Clash scan**: find drawn things a player can walk or jump through with no collision behind them, and collision boxes standing in empty air. Every finding is either fixed or listed as kept on purpose.
4. **Reachability**: every spawn can walk to every item and back. No spot a player can reach but can't leave.
5. **Landing check**: dropping off any ledge never leaves a player stuck inside or under something.
6. **Look check**: no untextured faces a player can see, no holes in walls, no see-through faces.
7. **Photo sweep**: fixed camera spots per room (corners at eye height, one view from above), same names every run, so you can compare before and after. Look at every shot.
8. **Draw budget** (very important for phones): from every spawn and item spot, at 8 headings, during a real match, count draw calls and triangles. Set a hard limit for your target phone and keep every view under it. Merge static meshes; use instancing for repeated parts.
9. **Bot or playtest heat map** (if you have bots or AI enemies): run several matches, record where everyone goes. Areas nobody visits, spots where bots get stuck, spawns that get camped, and falls off the map each need a named cause.
10. **Built plan vs spec**: a script draws a top-down plan from what the code actually built (every solid, spawn, item) and you compare it with the spec's plan. Every difference is either a bug or a change you asked for (then update the spec).

After you approve the finished map, save that built plan as "the agreed build". From then on, every change to the map compares against it, and any difference you didn't ask for is a bug.

---

## 6. When reworking an existing map

1. Read the references first and draw what you understood, then get the OK.
2. Measure the current map (walk times, sight lines, heat map).
3. One review of everything against the rules above. Every proposed change lists what the player will notice.
4. Decide item by item, then build the layout in one job.
5. Do the looks after the layout is settled: shared look first, then room by room.
6. Walk the whole map yourself as a player before calling it done.

---

## Tips for working with an AI on maps

- Give it the spec file and the reference pictures in every job, not just a summary.
- One map change per job. Small jobs with a test each beat one big job.
- Ask it to write a test **before** fixing a bug, so you can see the bug fail and then pass.
- When it says "done", ask for the screenshot of the exact spot, and the test output.
- Keep a short "decisions" list in the spec (what stays as it is on purpose, and why), so a later AI session doesn't undo them.

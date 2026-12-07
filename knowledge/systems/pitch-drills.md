---
type: "System"
title: "Pitch drills (playable 3D)"
description: "Interactive three.js penalties, free kicks and dodging shots: pure rules in pitch.ts, the scene in src/pitch, one moment per career season, and player attributes and stats."
resource: "../../src/lib/pitch.ts"
tags: ["systems", "career", "3d", "pitch"]
generated:
  by: "claude-code/claude-opus-5-5"
  at: "2026-12-05T00:00:00Z"
---

# Pitch drills (playable 3D)

Branch `career-pitch` (dodging since `dodge-drill`). Three playable drills built on the [Season 3D scenes](season-3d.md) kit and merged into [Career mode](career-mode.md).

## Rules: `src/lib/pitch.ts` (pure, tested in `pitch.test.ts`)

* World units are the season scenes' units: goal mouth 4 wide and 1.35 high on z = -3.6, penalty spot 2.4 in front.
* Penalties and free kicks: 3 kicks. The player drags the aim onto the goal plane and presses Shoot; power is a 1.6 s triangle wave (`powerAt`), best in `SWEET` (0.6 to 0.88). `resolveShot` adds an aim error that grows with power and shrinks with `skill.steady`, then decides wall, over, wide, post, bar, saved or goal. The keeper picks a side before the kick or, sometimes, reads the shot (`keeperPlan`); a slow ball gives a keeper who went the wrong way time to get back; corners are hardest to reach.
* Free kicks: `freeKickSpot` (seeded) and `wallFor` (the wall 2 units along the line to the goal). `ballAt` is the one flight path used by both the rules and the animation: straight line plus a curl bulge plus an arc (lofted, lower when curled), so what you see is what was judged.
* Dodge the shots (drill id `dribble`, kept so saved careers and `career.json` scenarios still load; it replaced a lane-based dribbling run). Five `SHOOTERS` across the box fire `BALLS` (28) at the player, who moves along `RUNNER_Z` within `RANGE`. `barrage(seed, press)` builds volleys of one ball or a double (two shooters strike together; the second is aimed `offset` to the side you would escape to), about 27 s long, closer together as it goes. Three kinds in `KINDS`: a low `drive` (aimed at the strike, leads a moving player by `lead`, can be jumped), a chest-high `curl` (follows you until `lock` seconds out, then commits) and a slow `lob` (wide drop zone). A shooter never strikes twice within a second.
* The player is a `Runner` moved by `stepRunner` at up to `MOVE_SPEED` (slower in the air, not at all for `STAGGER` after a hit); `jump` and `heightAt` give the hop; a jump pressed up to `JUMP_BUFFER` (0.12 s) before it is allowed (landing, resting, getting up) is queued and happens as soon as it can, and a hit clears the queue. `judgeBall` at arrival gives close (missed by under `CLOSE`, the risky dodge, worth most), dodged, jumped or hit. `incomingAt` is the one flight path used by the scene.
* Design: every ball is telegraphed (the shooter glows for `WINDUP` before the strike, then a ring on the grass marks the arrival: red when committed, orange while a curler still follows you); a hit freezes the frame for a moment and shakes the camera; a close call slows time; a streak counter shows from three in a row.
* Tuned by simulation (training skill): firm corner penalty about 65%, soft shot down the middle about 26%, well-aimed free kick about 50%. The dodging bot (human reaction time, shorter with form) avoids about 24 of 28 balls at an average club.
* `skillOf(meters, tier, position, attr)`: form and respect make shots truer (and the dodging bot quicker), the drill's attribute adds to that, a bigger club means a better keeper and faster, cleverer shooters (`press`). `autoPlay` plays a drill for devices without WebGL.

## Career link

* A scenario with `play: 'penalty' | 'freekick' | 'dribble'` is a moment on the pitch. Its three options are the outcomes, best first; `outcomeIndex` maps the drill result (2 of 3 goals, or 83% of balls avoided; 58% is the middle) to an option, so `playSeason` is unchanged.
* `seasonScenarios` puts exactly one pitch moment in every season. `storyTarget` counts the middle outcome for pitch moments (they depend on skill), and is cached.
* The drill record (`drills` in the career state) feeds the attributes.

## Attributes, bio and stats: `src/lib/career-attrs.ts` (tested in `career-attrs.test.ts`)

* Six attributes 20 to 99 (pace, shooting, dribbling, free kicks, composure, physical), computed, never stored: position base, potential, an age curve, meters and the drill record. Shown on the player card and in the Attributes tab.
* Bio (height, weight, foot, weak foot, skill moves) is seeded by the career seed. Every season records appearances, goals, assists, clean sheets (defenders) and a rating in `history[].stats`; `careerTotals` sums them for the profile. Older saves without stats just show none.
* Money is always on screen: earned, cash and net worth sit on the player card and above contract talks and investments.

## Scene: `src/pitch/`

* `engine.ts`: `createPitch(el, opts)` builds the renderer, the stadium and the actors, reads input (drag, swipe, buttons, arrow keys and space; held arrow keys steer the dodger) and animates what pitch.ts decided. Events go back to React (`aim`, `shot`, `count`, `duel`, `done`).
* `realism.ts`: standard (PBR) materials with a room environment, a shadow-casting floodlight, a grass shader (patch and blade noise, scrolled with the dribble pitch), a faceted low-poly ball, real shadows on the figures (`dressUp`), and bloom. The figures come from the [Character system](character.md).
* `PitchGame.tsx`: the full-screen overlay (rendered through a portal, because a transformed parent traps a fixed element), power bar, curl slider, Shoot, the dodging controls, hit vignette, streak and result card. Lazy-loaded from `Career.tsx`.
* Controls by device: touch screens (`pointer: coarse`) get the stick and Jump button, computers a keyboard hint (arrows, up or Space) and keyboard instructions; it switches by itself when the player uses the other input.
* Full screen: `src/lib/fullscreen.ts` asks once on the first tap or key press anywhere in the app (browsers refuse without a gesture; if the player leaves with Esc it does not ask again). iPhone Safari has no full screen for pages, so `public/manifest.webmanifest` (`display: fullscreen`) makes the home-screen install open without browser bars.
* `Stick.tsx`: a virtual analogue stick (console style) for dodging: the push sets the running speed, a flick up jumps; a round Jump button sits opposite. Dragging on the pitch also moves the player.
* `still.ts`: development only (`#pitch-still=<drill>&cam=x,y,z,lx,ly,lz`, removed from production builds), used for the career cover `public/images/career-cover.webp`. Also development only: `#play=<drill>` in `main.tsx` opens a drill straight away and replays it.

## Feel (acceleration and controls)

* `src/data/pitch-feel.json` holds the tunable feel numbers: `moveSpeed` (5 units/s, about 9 m/s), `accelTime` 0.15 s to top speed, `stopTime` 0.1 s to stop, `airControl`, `jumpBuffer`, `stickDeadZone`, `cameraFollow`. Edit and re-run `staging-shots/bot-rate.mjs` and `motion-check.mjs`.
* `stepRunner` has real velocity: it speeds up at `ACCEL`, brakes at `DECEL`, brakes early enough to stop on a target (one frame of lookahead, so no snap), `cap` limits top speed for a half-pushed stick, and `want = null` (letting go) brakes to a natural stop. The stick and arrow keys run toward the edge at the pushed speed; the arrow key pressed last wins while both are held.
* Tuning: 0.25 s / 0.15 s (first proposal) cost a poor-form player about 4 balls a run (21.8 to 18.0 avoided); longer ball flight did not help, because the cost is the escape run itself. 0.15 s / 0.1 s keeps the balance (average club 24.0 of 28, was 24.2; poor form 21.4, was 21.8).

## Camera framing

* Kicks: the vertical field of view fits the whole goal plus a margin (4.8 units from about 5.8) into the screen width, between 48 degrees (desktop) and 80 (phone portrait). Before, a phone cut off a post, so a corner could not be seen while aiming.
* Dodge: on a portrait screen the camera follows 90% of the player's movement (55% on wide screens), or he ran off the edge at the end of his range.

## Poses

* Dodger gait (`src/pitch/gait.ts`, pure, tested): the stride phase advances by distance covered, not by the clock (the planted-foot speed of the jog and sprint clips is measured by `footSpeed()` in `src/character/clips.ts`); idle, jog and sprint blend by speed; the body turns side-on toward the run (full turn from 0.5 heights/s) and the chest, neck and head turn back to the shooters (within the neck and spine limits). Foot slip went from 0.85 of speed to 0 above 0.5 heights/s; a short creep below that still slides a few centimetres.

* Keeper: open hands (`hands('open')`), arms forward while waiting.
* Wall: `Wall_Idle` and `Wall_Jump` clips, hands cupped in front of the groin.
* Kicker: `kickPose` swings the left arm out and forward and the right arm back, against the kicking leg.

## Rules that stop recurring bugs

* Nothing passes through anything: a blocked ball stops on the front of the wall, a saved one in the keeper's hands, a scored one clear of his body; the net holds a goal (back, sides, roof); boards and stand stop a miss; a miss cannot drop into the goal; the wall only hops 0.05 because the rules count it at standing height; a ball that hits the dodger stops on his body and bounces off; a dodged one passes clear of him (the hit zone is wider than his body); shooters only ever have one ball at their feet.
* Performance: on slow frames the engine drops bloom, then shadows, then resolution. Only one 3D view renders at a time: the scenario's scene card is unmounted while a drill is open, and scene cards stop drawing when scrolled out of view.
* Keeper (`keeperClip` in `engine.ts`): `GK_Ready` while waiting, then a dive (low or high, left or right) for a wide ball, `GK_High` / `GK_Low` / `GK_Catch` for a central one. The clip is timed so he is fully stretched as the ball arrives, then `GK_Recover_*` after a second. `measureReach` reads the glove midpoint from the posed figure, so on a save his gloves, not his body, meet the ball; a central catch holds the ball between the gloves. Gloves stay clear of the head in every keeper clip (tested in `clips.test.ts`).

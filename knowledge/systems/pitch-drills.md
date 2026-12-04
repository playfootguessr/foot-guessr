---
type: "System"
title: "Pitch drills (playable 3D)"
description: "Interactive three.js penalties, free kicks and dribbling: pure rules in pitch.ts, the scene in src/pitch, one moment per career season, and player attributes and stats."
resource: "../../src/lib/pitch.ts"
tags: ["systems", "career", "3d", "pitch"]
generated:
  by: "claude-code/claude-opus-5-5"
  at: "2026-12-04T00:00:00Z"
---

# Pitch drills (playable 3D)

Branch `career-pitch`. Three playable drills built on the [Season 3D scenes](season-3d.md) kit and merged into [Career mode](career-mode.md).

## Rules: `src/lib/pitch.ts` (pure, tested in `pitch.test.ts`)

* World units are the season scenes' units: goal mouth 4 wide and 1.35 high on z = -3.6, penalty spot 2.4 in front.
* Penalties and free kicks: 3 kicks. The player drags the aim onto the goal plane and presses Shoot; power is a 1.6 s triangle wave (`powerAt`), best in `SWEET` (0.6 to 0.88). `resolveShot` adds an aim error that grows with power and shrinks with `skill.steady`, then decides wall, over, wide, post, bar, saved or goal. The keeper picks a side before the kick or, sometimes, reads the shot (`keeperPlan`); a slow ball gives a keeper who went the wrong way time to get back; corners are hardest to reach.
* Free kicks: `freeKickSpot` (seeded) and `wallFor` (the wall 2 units along the line to the goal). `ballAt` is the one flight path used by both the rules and the animation: straight line plus a curl bulge plus an arc (lofted, lower when curled), so what you see is what was judged.
* Dribbling: 6 defenders (`dribbleCourse`), 3 lanes. A lane change counts after `LANE_TIME`; a shadowing defender moves into your lane `SHADOW` seconds before he arrives; a skill move started 0.08 to 0.6 s before contact beats him. `judgeDuel` gives dodged, skill or tackled.
* Tuned by simulation (training skill): firm corner penalty about 65%, soft shot down the middle about 26%, well-aimed free kick about 50%.
* `skillOf(meters, tier, position, attr)`: form and respect make shots truer, the drill's attribute adds to that, a bigger club means a better keeper and more defenders who read you. `autoPlay` plays a drill for devices without WebGL.

## Career link

* A scenario with `play: 'penalty' | 'freekick' | 'dribble'` is a moment on the pitch. Its three options are the outcomes, best first; `outcomeIndex` maps the drill result (2 of 3 goals, or 5 of 6 defenders, is the best) to an option, so `playSeason` is unchanged.
* `seasonScenarios` puts exactly one pitch moment in every season. `storyTarget` counts the middle outcome for pitch moments (they depend on skill), and is cached.
* The drill record (`drills` in the career state) feeds the attributes.

## Attributes, bio and stats: `src/lib/career-attrs.ts` (tested in `career-attrs.test.ts`)

* Six attributes 20 to 99 (pace, shooting, dribbling, free kicks, composure, physical), computed, never stored: position base, potential, an age curve, meters and the drill record. Shown on the player card and in the Attributes tab.
* Bio (height, weight, foot, weak foot, skill moves) is seeded by the career seed. Every season records appearances, goals, assists, clean sheets (defenders) and a rating in `history[].stats`; `careerTotals` sums them for the profile. Older saves without stats just show none.
* Money is always on screen: earned, cash and net worth sit on the player card and above contract talks and investments.

## Scene: `src/pitch/`

* `engine.ts`: `createPitch(el, opts)` builds the renderer, the stadium and the actors, reads input (drag, swipe, buttons, arrow keys and space) and animates what pitch.ts decided. Events go back to React (`aim`, `shot`, `count`, `duel`, `done`).
* `realism.ts`: standard (PBR) materials with a room environment, a shadow-casting floodlight, a grass shader (patch and blade noise, scrolled with the dribble pitch), a 32-panel ball, faces on the figures (eyes, irises, brows, nose, ears, lips) fixed to the head bone by world placement (`FACE`), and bloom.
* `PitchGame.tsx`: the full-screen overlay (rendered through a portal, because a transformed parent traps a fixed element), power bar, curl slider, Shoot, lane and Skill buttons, result card. Lazy-loaded from `Career.tsx`.
* `still.ts`: development only (`#pitch-still=<drill>&cam=x,y,z,lx,ly,lz`, removed from production builds), used for the career cover `public/images/career-cover.webp`.

## Rules that stop recurring bugs

* Nothing passes through anything: a blocked ball stops on the front of the wall, a saved one in the keeper's hands, a scored one clear of his body; the net holds a goal (back, sides, roof); boards and stand stop a miss; a miss cannot drop into the goal; the wall only hops 0.05 because the rules count it at standing height; defenders keep a body's width from the player and from each other and never leave the pitch; a tackle comes from the side.
* Performance: on slow frames the engine drops bloom, then shadows, then resolution. Only one 3D view renders at a time: the scenario's scene card is unmounted while a drill is open, and scene cards stop drawing when scrolled out of view.

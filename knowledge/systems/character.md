---
type: "System"
title: "Character system (skeleton, pose clips, mannequin body)"
description: "One shared 17-joint skeleton and pose-based clips drive every player (keeper, defender, midfielder, striker); the visible body is the CC0 Quaternius mannequin dressed in kit colours by a shader."
resource: "../../src/character/rig.ts"
tags: ["systems", "3d", "season", "pitch"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-06T00:00:00Z"
---

# Character system

Folder `src/character/`, used by [Season 3D scenes](season-3d.md) and [Pitch drills](pitch-drills.md) through `src/season3d/actors.ts` (`actor(kit)`, `attach()`, `loadFigure()`).

* `rig.ts` (pure, no three.js): 17 joints (hips, spine.002, spine.003, neck, head, upper arm, forearm, hand, thigh, shin, foot per side; no finger or twist bones), lengths in figure heights (`BODY`), the pose convention (one meaning per axis for every joint, written at the top of the file), `blend`, `addPose`, `mirror`, and forward kinematics `solve(pose)` so tests can measure reach, feet and clearances. Old bone names (`spine`, `spine.001`, `spine.004`, dotless forms) are accepted.
* `clips.ts`: every clip is a few exaggerated key poses blended with smoothstep or a looping spline. Scene clips keep their old names (`Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Jump_Loop`, `Sitting_*`, `Hit_Chest`, `Fixing_Kneeling`, `Dance_Loop`), plus keeper clips (`GK_Ready`, `GK_Dive_L/R`, `GK_DiveHigh_L/R`, `GK_High`, `GK_Low`, `GK_Catch`, `GK_Recover_L/R`) and wall clips. Right-side clips are mirrors of left ones. Run cycles are grounded (lowest sole on y 0) and `footSpeed()` measures how fast the planted foot moves back, which the dodger gait uses so the foot does not slide.
* `actor.ts`: `makeActor(look)` builds one THREE.Group per joint (the driver) and applies poses to it. `bone(name)` returns that group: its frame is the body's (+y up, +z forward, +x the figure's left; a hand's fingers point to -y), so props attach there. `overlay()` and `layer()` add on top of the clip and are undone at the next `at()`/`mix()`. Builds (`BUILDS`) change widths only, never lengths, so every clip fits every role. It also holds the faceted low-poly body, shown only when the mannequin is not loaded (tests, labs).
* `mannequin.ts`: the visible body is the mannequin from Quaternius's CC0 "Universal Animation Library" (`src/season3d/figure.glb`, bundled with `?inline`, parsed from memory; see [Decision: CC0 figure bundled inline](../decisions/cc0-figure-bundled-inline.md)). Its own clips are not used: each frame, every driven bone gets the driver joint's rotation on top of its standing rotation (arms are bound in a T-pose, so they are swung down first); the hips follow the driver's pelvis; fingers curl per hand pose. The kit is painted per pixel in a Lambert shader from each point's place on the bind pose (height, distance from the centre line), so kit edges are straight: boots, socks with a band, skin, shorts, shirt, sleeve hem; keepers get long sleeves, dark cuffs, white gloves and bigger hands. Lit colour is capped below the scenes' bloom threshold so a nearby lamp never makes a player glow. Faces are plain (owner's choice, 2026-12-06). About 13.7k triangles per player.

## Tests

`clips.test.ts`: standing height, ground contact and facing; every clip finite; right dives mirror left ones; dive gloves pass the head; gloves stay clear of the head in every keeper clip; sitting hips height matches the scene seats; run cadence stays under about 2.8 strides a second at the top speed each cycle is used for.

## Tools (local, git-ignored)

`staging-shots/char-lab.html` (`set=roles|keeper|clips`, `mq=1` for the mannequin, camera parameters) with `char-shot.mjs`, `scene-sheet.mjs` for all scenes, `tri.mjs` for triangle counts.

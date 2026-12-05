---
type: "System"
title: "Season 3D scenes"
description: "Seventeen animated three.js scenes for the season and career stories, lazy-loaded, with a bundled CC0 figure; how props are sized to the clip poses."
resource: "../../CLAUDE.md"
tags: ["systems", "season", "3d"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-04T00:00:00Z"
---

# Season 3D scenes

Live on `main` (merged in PR #1, then extended by the Career work). Folder `src/season3d/`.

* `Scene3D.tsx`: lazy-loaded React component (`SCENES[id]`), toon materials, ACES tone mapping, `UnrealBloomPass` that switches itself off after about 45 slow frames, vignette, about 30 fps, nothing while the tab is hidden or the card is scrolled out of view, a still frame under reduced motion, WebGL check with fallback to the flat emoji card. An unknown scene id renders nothing (no fallback), so every `scene3d` id in `career.json` must exist in `SCENES`.
* `scenes.ts`: the ten season scenes (preseason, penalty, defeat, offside, offer, ankle, derby, post, armband, final) and seven off-pitch life scenes for Career (newborn, party, wedding, retirement, charity-visit, family-home, police-stop). `kit.ts`: stadium, crowd, floodlights, goal net, particles, `cameraWork`.
* `actors.ts` + `figure.glb`: the player is the CC0 "Universal Animation Library" figure by Quaternius, trimmed to 12 clips (495 KB, about 206 KB gzipped), imported with `?inline` (`assetsInclude: ['**/*.glb']` in `vite.config.ts`) and parsed from memory, so no network request (the no-backend test stays green). Colours are painted per vertex by body height. Poses are a pure function of time (`actor.at(clip, t)`), with small bone offsets on top. See [Decision: props follow the clip pose](../decisions/scene-props-follow-the-clip-pose.md).
* Test hook: `window.__seek(t)` exists only when the `at` prop is set; screenshots and social videos use it.
* Licence: CC0 needs no credit, but it is credited on the privacy page (`scripts/credits.mjs`, section "3D character", live since 2026-12-03).

## Placement rules (measured, not guessed)

Clips are authored for real furniture. Measured on the figure (about 1 unit tall, root at the feet):

* Sitting clips (`Sitting_Idle_Loop`, `Sitting_Talking_Loop`) put the seat underside at y 0.247 above the root. A seat top must be about 0.245; the hips bone sits at about 0.288.
* The thighs run forward about 0.24 to the knees and the shins hang straight down, so the feet are about 0.24 in front of the hips and about 0.06 in front of the root. The calves reach back to the root. A seat front edge must stop about 0.01 behind the root, or the shins pass through it (the preseason bench, press-room and offer chairs had exactly this bug).
* A table for a seated figure has its top at about 0.405 to 0.415 (elbow height, clears the knees) with its near edge behind the knee caps. Higher hides the torso.
* Straightening the right shin on the ankle bed needs `rot(shin, 'x', -1.62)`; `-1.4` sinks the foot 4 cm into the bed.
* `Fixing_Kneeling` keeps the hands about 0.2 in front of the root at y 0.2, so the doctor reaches the ankle across the bed edge rather than into it.
* Standing clips: the lowest vertex is about 0 on the pitch; `Walk_Loop` dips 0.02, so the captain is raised 0.02 while walking.
* The `Death01`-style falls pivot at the feet: a body lying flat needs a root height of about 0.17 to 0.2 (penalty attacker 0.2, slide tackler 0.17) so it rests on the grass.

## Hands

No clip in the figure moves a finger, so hands used to be flat with straight fingers. `actor.hands(pose, side?)` sets a named pose (`relaxed`, `fist`, `cupped`, `open`, `grip`) applied as finger overlays after every `at()`/`mix()`; `'auto'` (default) gives loose fists in running clips and relaxed hands (about 17-23 degrees per joint) otherwise. Measured on the rig: finger bone +x closes toward the palm on both hands; on `upper_arm`, +x swings the arm back and z (R+, L-) brings it in. Close-ups come from `staging-shots/hand-lab.html`.

## Rules that stop recurring bugs

* Bone overlays (`rot(actor, bone, axis, v)`) must go through `actor.overlay()`. three.js only rewrites a bone when its clip value changed since the last frame, so a bone the clip holds still kept the previous overlay and the next `+=` stacked on it: the body slowly folded up. `overlay()` stores the clip rotation and restores it before the next `at()`/`mix()`.
* Anything a scene sets only in some part of its loop (`root.rotation.x`, `rotation.y`, `position.y`) must be reset in the other branch, or the next loop starts with the actor lying down, turned round or hovering (found on penalty, derby, final).
* Keep overlays small: under about 0.3 rad on the spine, 0.6 on the head; check both signs.
* After moving a prop, check numerically (hips against seat top, feet against floor, every limb segment, not only joints, against prop boxes) and look at a close-up from the side. A joint-only check passed while the shin still cut through the seat.

## Tools (local, not in the repo)

`staging-shots/` is untracked: `scene-lab.html` plus `shoot.mjs` (renders desk 640x260 and phone 358x176 PNGs, `IDS=<scene> node staging-shots/shoot.mjs <tag> <dir> t1 t2 ...`), and the sweep and assertion scripts used for the measurements. They need a temporary `window.__dbg = { scene, camera, composer, built }` line next to `__seek` in `Scene3D.tsx`, which must not be committed.

## Known weak spots

* Camera framing: the derby taker is cropped in the last shot, the armband team at the start, and the press-room table still hides the lower half of the star from the low camera.
* Real-phone smoothness is untested.
* The seven Career life scenes (reviewed 2026-12-04 from the code live on `main`, start, middle and end of each loop at 640x260 and 358x176): all render with no console errors and nobody sits on furniture, so the seat-edge and table-height bugs cannot occur there. Cosmetic notes only: the wedding chairs read as clumps of white boxes, the retirement camera ends so far back that the player is tiny against the advertising boards, and in police-stop the player stands very close to the parked car (not measured, so a clip into the bodywork is unchecked). The numeric limb checks were not run on these seven.

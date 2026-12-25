# Project guide

Build a single-player survival game that runs in a desktop browser using Three.js. Take inspiration from the tension of *The Hunger Games*. Give the player a risky choice at the start, scarce supplies to fight over, and fewer safe places to hide as the match progresses. Create original characters, locations, names, and artwork.

## First playable match

Aim for a three-to-five-minute match in a 500 m × 500 m arena. Treat the following as starting points for playtesting.

- Spawn the player and 23 computer-controlled rivals unarmed on pedestals 10 metres apart, 50 metres from the cornucopia. Represent 12 districts with two fighters each. Randomize the weapon types and positions on the apron each round.
- Let the player sprint for a weapon or head for cover. Give everyone a basic melee attack so missing the first pickup is survivable. Use punches when unarmed. Touching a weapon equips it automatically and leaves the old weapon in its place. Do not add an inventory.
- Make rivals seek supplies, pursue visible opponents, fight each other, and escape danger. Apply the same combat and hazard rules to everyone.
- Keep the current 500 m × 500 m boundary fixed. Place rattlesnakes at least 200 metres apart. Treat a shrinking zone and healing as future work.
- End the match when the player dies or is the last survivor. Show the result and offer an immediate restart.

## Controls and presentation

- Start with a third-person chase camera. Use WASD to move relative to the camera, mouse to look, Shift to sprint and left click to attack. Keep gamepad controls remappable.
- Show the controls before play. Request pointer lock on a user gesture. Pause when pointer lock is lost or the tab becomes hidden, and require a click to resume.
- Keep health, stamina, equipped weapon, heading and survivors remaining visible.
- Build the low-poly look with flat-shaded geometry, a restrained natural palette, and distinct silhouettes. Reserve bright accents for supplies and danger. Use landmarks like the steel cornucopia and the northern stream to help players navigate.
- Keep the player visible near trees and walls. Make attacks and approaching hazards readable through movement and shape as well as color.

## Character and combat rules

- Keep the low-poly faces of the player and every AI rival completely featureless. Do not model, paint, or animate eyes, eyebrows, noses, mouths, or other facial details. Distinguish characters through clothing, color, and silhouette.
- Stabbing and projectile hits from arrows, darts, and similar weapons are allowed. Never show blood or gore, including in hit effects, decals, or elimination animations.
- Show hits through recoil, a brief outline flash, or HUD feedback. Use a simple collapse or fade for eliminations.
- During visual review, inspect characters up close and check melee hits, projectile impacts, and eliminations against these rules.

## Project layout

- Keep game source code in `src/`.
- Keep all tests in `tests/`.
- Keep all game assets in `assets/`, including models, textures, audio, fonts, and UI images.

## Implementation

- For a fresh setup, use Vite, TypeScript, and Three.js with npm. Document setup, controls, and build commands in `README.md` when scaffolding the game.
- Keep match state and rules separate from Three.js rendering, browser input, and the HUD. Route player and AI actions through shared movement, pickup, and combat logic.
- Use a fixed simulation step and render with `requestAnimationFrame`. Clear held inputs and accumulated time on pause so resuming cannot skip ahead.
- Start with simple collision shapes and procedural meshes. Reuse geometry and materials for repeated scenery. Profile before adding complex rendering effects.
- Keep the first version local and single-player. Defer multiplayer, accounts, persistent progression, and additional maps.

## Build and verify

1. Start with a navigable arena, camera, collisions, and pause/resume. Check that the player can reach the center and retreat behind cover.
2. Add pickups, combat, and one rival. Verify that both can collect supplies, deal damage, and die.
3. Add the remaining rivals, match results, and restart. Tune match length and supply placement through play.

Test damage, pickup replacement, countdown timing, and victory conditions independently of rendering. After gameplay changes, run the available tests and production build, then play in a browser. Check both victory and defeat, tab switching, window resizing, and consecutive restarts. Confirm that restarts reset the arena and HUD without duplicating event listeners or animation loops. Report what was verified and any checks that could not run.

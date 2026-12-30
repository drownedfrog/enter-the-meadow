# The Meadow

> **Content note**
>
> There is no blood or gore. Characters have featureless faces and make no sound when they die. A cannon boom signals each elimination.

A single-player Three.js survival game for desktop browsers. You and 23 rivals represent 12 districts. Each pair shares a clothing color. The last fighter alive wins.

![The Meadow title screen with the player looking toward the steel cornucopia](assets/screenshots/title.jpg)

## How The Meadow started

I made The Meadow as a Christmas surprise for a family member. The whole thing took about two hours of semi-vibe coding.

## Screenshots

| The countdown | The race for weapons |
| --- | --- |
| ![Aerial view of the fighters on their starting pedestals](assets/screenshots/start.jpg) | ![Rivals closing in on the weapons outside the cornucopia](assets/screenshots/rush.jpg) |
| **Inside the cornucopia** | **Heading south** |
| ![The player with a bow among scattered weapons and supply crates](assets/screenshots/loot.jpg) | ![The player running through wildflowers toward the southern valleys](assets/screenshots/south.jpg) |

## Opening race

All 24 fighters start unarmed on circular pedestals spaced 10 metres apart along an arc. The mouth of the steel cornucopia is 50 metres from each pedestal. When the three-second countdown ends, run toward the weapons on its apron or break away into cover.

Each match scatters a fresh mix of swords, bows, and slingshots around the cornucopia. Walk over a weapon to equip it automatically. Your previous weapon drops in its place. Step away and return to pick it back up. There is no inventory.

An eliminated fighter drops their equipped weapon where they fall. Any surviving fighter can walk over it to equip it.

Wooden crates and equipment cases line the inside of the cornucopia in a different arrangement each round. Use taller stacks for cover. The center aisle stays open.

The two District 2 fighters wear blue. Both rush for weapons, but their survival instincts, attack tempos and pursuit styles vary each match. One may immediately close in while the other takes cover or fights nearby rivals. Surviving hunters turn their attention to you within 18 seconds of arming themselves. They can circle wide and stalk you from cover before striking.

Two or three armed rivals from different districts can temporarily team up against a District 2 fighter. Outnumbered hunters may fight back or withdraw, and either hunter can fall in the opening battle. Allies split up when their target falls, only one ally remains or the pact expires.

Usually 19–21 rivals race for weapons while a few head straight for cover. Most runners grab a weapon and scatter toward different parts of the arena. Rivals can still abandon the rush or leave cover to try for a weapon later.

Each rival has a survival score from 0 to 1. Higher scores favor longer escapes and taking cover when injured or outnumbered. Bolder runners may turn on a pursuer once clear of the opening fight. Temperament also matters. Fearful rivals favor hiding, reluctant rivals keep their distance, reactive rivals retaliate, and aggressive rivals pursue vulnerable targets.

## Explore the arena

The 500 m × 500 m map has a fixed boundary. The top of the screen shows your heading, region and distance to the cornucopia.

- North has a stream through a dense mixed forest. Look for deer, mockingjays, mice, rabbits and squirrels. Squirrels chatter when approached.
- West has open rocky ground. Rattlesnakes spawn at least 200 metres apart on the plains. Back away when one coils to avoid its strike.
- South has winding valleys, colorful wildflowers and a shallow river with fish and birds.

## Run locally

Use Node.js 22.13+ and npm. From the project directory, run the following commands and open the local address Vite prints.

```sh
npm ci
npm run dev
```

Use a WebGL 2 browser. For controller play, use localhost or HTTPS and press a button on a standard gamepad with the page focused. The menu indicates when the gamepad is detected.

## Controls

| Action | Keyboard and mouse | Default gamepad |
| --- | --- | --- |
| Enter, resume or play again | Enter | A |
| Restart from the start or pause menu | Click Restart | X |
| View controls | Click Controls | Y |
| Close controls | Esc | B |
| Move | W A S D | Left stick |
| Orbit camera | Mouse | Right stick |
| Recenter camera | R | Right stick click |
| Sprint | Hold Shift | Click left stick while moving |
| Punch, swing or shoot | Left click | B |
| Block | Hold right click | Hold LT |
| Pause | Esc | Menu |

Face a rival to punch or swing within reach. Aim the camera toward a target to shoot. Bows and slingshots assist with elevation and have unlimited ammunition. Hold attack to repeat. Blocking reduces damage from the front. Sprinting and absorbing hits with a block consume the gold stamina bar. Release block and walk to recover.

Clicking Enter arena requests mouse capture. If capture is unavailable, drag to look. Losing capture, switching tabs, or disconnecting a controller pauses the match.

Music begins after the browser permits playback. Click or press a key if a controller alone does not unlock sound. The opening fanfare crossfades to a quieter score after the countdown. Press M or use the music button on the menu to toggle music. Elimination booms and squirrel chatter play independently.

## Remap a gamepad

Open **Controls** from the main or pause menu. Use the D-pad to move up and down, A to select a row, and B to return. These editor shortcuts stay fixed.

- Select a gamepad button and press its replacement, or click a button in the grid. While the grid is open, B and the D-pad can also be assigned. Choose the current button or press Esc to cancel.
- Select **Move** or **Look** to exchange the two analog sticks. Stick clicks are separate buttons.
- Assigning a button already used in the same context swaps the two actions. Main menu and gameplay bindings are independent, so one button can both start a match and attack during play.

Changes save automatically in this browser for this site. Choose **Reset defaults** to restore the original layout.

## Development

- `npm test` runs deterministic simulation and input tests.
- `npm run build` checks TypeScript and creates the production site in `dist/`.
- `npm run preview` serves that build locally.

The fixed-step simulation lives in `src/match.ts`. Terrain and collision data come from `src/world.ts`. The renderer builds the arena, characters, and weapons from procedural geometry in `src/`. Local assets belong in `assets/`.

The game uses local MP3s from `assets/audio/`. The original recordings are stored alongside them. Music and effects were generated with Sound.

Cinzel and Barlow are bundled locally under the SIL Open Font License. Copyright notices and licenses are in [assets/fonts](assets/fonts/).

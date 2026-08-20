# Farmhouse - the game

This version is rebuilt around three priorities:

- larger, much easier-to-see characters
- tilt steering on mobile
- richer, more detailed background art

## Controls

### Mobile
Choose a character, then press **Enable Tilt**.

The game calibrates the angle you are currently holding the phone at. Tilt left/right to steer.

You can still drag your finger on the game screen at any time as a backup.

If tilt permission is unavailable or denied, the game falls back to touch steering automatically.

### Desktop
Use A/D or Left/Right Arrow.

## Character select copy
The character descriptions are intentionally short and casual rather than physical descriptions.

## Visual changes
The game now runs at a higher internal canvas resolution (540 × 960), with larger sprites and more detailed scenery including:
- layered mountains
- valley fields
- farmhouse
- barn
- stone wall
- trees
- clouds
- birds
- changing high-altitude atmosphere
- stars at higher altitude

This is deliberately rendered as high-detail pixel art rather than using a huge raster image. That keeps it sharp and responsive on phones.

## GitHub Pages
Upload:
- index.html
- style.css
- game.js

to the root of the repository and keep GitHub Pages enabled.


## Endless update
- Platforms now regenerate continuously with a large buffer above the camera, so the climb does not end.
- Difficulty keeps scaling gradually instead of reaching a hard stop.
- Platforms become narrower, farther apart, and more likely to move.
- Bosses now enter vertically through the playfield as dodgeable hazards.
- A boss collision costs one life.
- Falling off the bottom also costs one life.
- Every run starts with exactly 3 lives.


## True endless fix
This build generates from the player's world position rather than a finite camera window. It always keeps roughly 3,600 world pixels and at least 25 platforms above the player. Old platforms are deleted only after they are far below the camera. Bosses now move in screen space vertically from the top or bottom and can recur indefinitely.

# Panko Race

A single-player 3D arcade combat racer created by **Dipanko Misra**. Race through shuffled courses, manage boost and heat, and survive aggressive rival riders in a browser.

## Play

Open [index.html](index.html) in a WebGL 2 capable browser. The standalone file works offline with no installation.

Play online at [Panko Race on GitHub Pages](https://alpha231001002001.github.io/panko-race/). The site is published by [the deployment workflow](.github/workflows/pages.yml).

## Features

- Choose 1–99 laps before racing. Max difficulty is always active.
- Five course layouts are shuffled across laps without immediate repeats.
- Bikes have distinct energy attacks with different timing, range, damage, and heat effects.
- Rivals can eliminate one another or the player when shields are depleted.
- Keyboard, touch, and gamepad controls support driving and combat.
- A creator portrait appears on the elimination screen with a restart option.
- Personal bests are saved by lap count when browser storage is available.

## Controls

| Action | Keyboard |
| --- | --- |
| Select bike / steer | A, D or left/right arrows |
| Airbrake / brake | Q, E / S |
| Boost / fire | Shift / Space or mouse click |
| Tow / release | X |
| Deploy saws | C |
| Drop energy charge | B |
| Camera / rear view | Z / hold V |
| Pause / restart / garage | Esc or P / R / G |
| Sound / fullscreen | M / F |

Release the tow while the meter is green for a stronger launch. Touch devices show simultaneous controls. Standard gamepads use the left stick to steer, A to boost, B to tow, X for saws, Y for the charge, triggers to brake and fire, bumpers to airbrake, and Start to pause.

## Development

The readable game code lives in `src/`. The standalone build embeds the game, Three.js, fonts, and the creator portrait from `assets/creator.jpg`.

```sh
node build.cjs
```

This regenerates `index.html` using Node.js built-ins. To run the browser tests, install dependencies with `npm ci`, set `CHROME_PATH` to a Chromium executable if needed, and run `npm test`. Set `FULL_RACES=1` for twelve accelerated races. Results are written to `tests/race-results.json`.

The simulation runs at a fixed 120 Hz. Tests cover offline startup, lap selection, controls, elimination, restart, results, storage, and multi-touch.

## Creator and licensing

Read [About the creator](ABOUT.md) for Dipanko Misra’s background.

Original project code is distributed under the [MIT License](LICENSE), copyright © 2026 Dipanko Misra. The included Three.js and Barlow Condensed files retain their respective licenses in `vendor/`. See [third-party notices](THIRD_PARTY_NOTICES.md). The creator portrait is provided for display in this project and is excluded from the MIT grant.

# Hell Descent

A turn-based first-person adventure RPG, playable with one or two switches. You maintain the lifts at Harrow Deep,
a drilling station that has just broken through into something hollow.

It is an original game in the spirit of 2000s turn-based corridor RPGs, with its own story, characters and maps, and
art, sound and music from [Freedoom](https://github.com/freedoom/freedoom). See [ASSET-LICENSES.md](ASSET-LICENSES.md).

## Playing

Enter selects. Space stops the scan, or moves it along in two-switch mode. Nothing moves until you act.

| Level | Puzzle | Opens |
|---|---|---|
| Intake | Breakers that throw their neighbours | The lift |
| The Landing (hub) | People you rescue open new services here | |
| Pump Halls | Three valves, three shared gauges | Blue pass, and a red door to come back for |
| Records | Query a small database to trace a locker | Amber pass |
| The Foundry | Work out a pouring order from three notes | Red pass |
| The Landing, Fallen | Close the breach; optional number sequence | The Bore |
| The Bore | Shut down three anchors to expose the boss | The end |

Puzzle answers are seeded, so they change between games.

## Code

- `src/content/`: levels, creatures, weapons and people, as data. Maps are drawn in text.
- `src/core/`: rules, state and puzzles. Pure and seeded, with no browser code.
- `src/ui/`: `menu.ts` is the scanner, speech and settings; `play.ts` is every game screen; `saves.ts` is storage.
- `src/render/`, `src/audio/`: the 3D view, map, status bar, sound effects and MIDI player.

Adding a level means adding an entry to `levels.ts` and naming its rooms in `rooms.ts`. The tests then check its shape, and a bot plays the whole
campaign on each difficulty using only what the interface offers.

## Switch Game Hub

`public/hub.config.json` lists the game in the [hub](https://github.com/southernadd-cmyk/switch); setting `hubs.switch`
to false takes it off again. Inside the hub, `src/hub.ts` follows the hub's scan, speech and display settings, keeps a
separate save for each player and adds Exit to hub. Opened on its own, the game keeps its own settings and save.

## Working on it

Node 22: `npm install`, `npm run dev`. Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`,
`npx playwright install chromium`, `npm run smoke`.

See the [plan](plan.md) and [accessibility contract](accessibility.md).

## Licence

The [MIT licence](LICENSE) covers this game's own source code only. The Freedoom art, sound and music and other third-party work keep their own licences: see [ASSET-LICENSES.md](ASSET-LICENSES.md).

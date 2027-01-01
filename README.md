# Hell Descent

[Play Hell Descent](https://southernadd-cmyk.github.io/doom/) · [Switch Game Hub](https://southernadd-cmyk.github.io/switch/) · [Hub accessibility guide](https://github.com/southernadd-cmyk/switch/blob/main/accessibility.md)

A turn-based first-person adventure RPG, playable with one or two switches. You maintain the lifts at Harrow Deep,
a drilling station that has just broken through into something hollow.

It is an original game in the spirit of 2000s turn-based corridor RPGs, with its own story, characters and maps, and
art, sound and music from [Freedoom](https://github.com/freedoom/freedoom). See [ASSET-LICENSES.md](ASSET-LICENSES.md).

## Playing

Explore Harrow Deep, uncover secrets, rescue trapped crew and solve puzzles to open the next area. Move, turn, inspect and choose combat actions from menus rather than requiring first-person aiming. Enemies respond to committed gameplay actions, not to time spent reading or scanning. When safe, Go to… shortcuts travel through known corridors and stop at new decisions or threats. Gain improvements, manage ammunition and armour, and trade with rescued crew.

- **One switch:** wait for the highlight, then press your switch to choose.
- **Two switches:** press your Next switch to move the highlight; press your Select switch to choose.
- For automatic scanning with an additional pause switch, configure the optional pause/resume role in Settings.
- Settings offer scanning speed, input filtering, parking, speech and speech wait, plus separate effects/music volume. The game supports high contrast, larger text and reduced motion through its display settings. Where 3D rendering is unavailable, a map presentation provides the same gameplay.
- The production build includes a verified offline package for the Switch Game Hub. Once offline download is enabled in the Hub, it can be downloaded before playing, and the existing profile saves continue to work without internet. Offline speech uses an installed local browser voice if available; when none can start, the game shows an unavailable notice and releases speech wait without changing the preferred voice.

Difficulty changes the campaign's challenge; time pressure is not required. Continue a saved game or restart your current level from a checkpoint. Save and exit is available in the in-game menu.

**Intake tactics** — Check the target list before firing. A fuel drum can catch a nearby creature or you in its blast. A plasma tank heals only within two tiles. The amount shown is the health restored before enemies respond. Reviewing targets and backing out costs no turn.

**Field notebook:** open Menu → Field notebook to reread only notes you have actually used, check encountered locked doors, and review known missing or rescued crew. The notebook never reveals unread notes or undiscovered secrets; older saves can reread a note to record it. Pages preserve the turn and normal story progress.

**Creature field guide:** Kit → Creatures remembers the kinds of living creatures you have actually seen in this journey, not those hidden beyond walls or outside their sight range. Read one entry at a time, with current sightings first, and revisit known threats later; no turn passes. Sightings persist in the profile's campaign save, even when retrying a level. A new game starts a fresh guide; older saves begin recording sightings as you continue.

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

`public/hub.config.json` lists the game in the [Hub](https://southernadd-cmyk.github.io/switch/); setting `hubs.switch`
to false takes it off again. Inside the hub, `src/hub.ts` follows the hub's scan, speech and display settings, keeps a
separate save for each player and adds Exit to hub. Opened on its own, the game keeps its own settings and save. Hub achievements recognise exploration, rescues and campaign milestones.

The project maintainer reported testing the then-current version of Hell Descent with one and two physical switches (Pretorian SimplyWorks, Chrome on Windows 11) on 23 December 2026. [Recorded hardware evidence](https://github.com/southernadd-cmyk/switch/blob/main/accessibility.md#evidence-available) applies to that date, not to later releases.

See the [accessibility contract](accessibility.md) for the implementation, recorded verification and outstanding checks. WCAG conformance, screen-reader use and every hardware/browser combination are not established by automated tests alone.

## Working on it

Node 22: `npm install`, `npm run dev`. Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`,
`npx playwright install chromium`, `npm run smoke`.

See the [plan](plan.md) and [accessibility contract](accessibility.md).

## Licence

The [MIT licence](LICENSE) covers this game's own source code only. The Freedoom art, sound and music and other third-party work keep their own licences: see [ASSET-LICENSES.md](ASSET-LICENSES.md).

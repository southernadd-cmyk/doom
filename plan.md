# HELL DESCENT — development plan
Version 1.0 | Proposed design | 21 December 2026


> **Status, 22 December 2026.** Direction changed from a generated roguelike to an authored adventure RPG with a hub,
> passes, puzzles, rescues and secrets. Where this section and the rest of the plan disagree, this section wins.
>
> **Playable:** seven maps from start to ending, 19 creatures, 6 weapons, levelling, shop, saves, checkpoints, music and sound.
> **Not done:** Switch Hub and Benny's Hub integration (settings sync, exit, profile saves), physical switch testing,
> human balance testing, screen reader testing, and the seeded sector generator (branch dm07a), which could become an endless mode.

## 1. Vision
A first-person, turn-based roguelike inspired by the original 1993 DOOM. Hell can wait. Make your move. Preserve the atmosphere, exploration, resource pressure, weapon variety and monster interactions of a classic shooter without requiring reflexes, simultaneous inputs or precise aiming. Target Switch Game Hub and Benny's Accessibility Hub 2.0 as well as standalone browser play. HELL DESCENT is a provisional independent public title, subject to clearance.

### Product pillars
- Real textured 3D environments, sprite enemies, animated weapons, dramatic lighting and readable retro industrial architecture; not a dashboard or an untextured grid.
- Every meaningful action available with one or two switches; no real-time danger while deciding.
- Tactical choices rather than repeatedly selecting Attack.
- Discoverable interface: a new player can understand the objective, surroundings and available actions without reading a manual.
- Replayable seeded expeditions with meaningful resource management and exploration.

### Personas and user stories
- A player using one physical switch can start, play, save, die, restart and exit independently using automatic scanning.
- A two-switch player can pause scanning and select without timed holds or chords.
- A player with low vision can hear targets, directions, threats, resources and results without interpreting the 3D view.
- A player unfamiliar with DOOM can understand why they are here and what to do next.
- A carer can calibrate switches, speech and scan speed without altering a run.
- A roguelike enthusiast can replay seeds, compare strategies and choose meaningful difficulty.

## 2. Platform and legal boundaries
Choose Three.js with TypeScript, Vite, HTML/CSS semantic controls and static GitHub Pages deployment. Unity is not the initial target: WebGL builds add download size and integration complexity. Keep simulation independent so a Unity presentation could be built later. No server, account, paid service or network dependency during play after assets load. Use relative URLs and a lockfile; support project-subpath hosting.

Reference: https://github.com/id-software/doom (GPL-2.0 engine source). Study design and algorithms; do not assume commercial WADs, music, sprites, logos, names or maps are licensed by the engine release. Prefer independent implementation and original or appropriately licensed art. Evaluate https://github.com/freedoom/freedoom for replacement assets, retaining required notices and checking each asset's provenance. Do not redistribute commercial WADs or extract assets from them into this repository. Optional local WAD import is a later separate feature, subject to licensing and parser review; no upload to a server. If GPL code is incorporated, document derivation and meet applicable GPL obligations before distribution. Select project license after provenance review. Do not imply official endorsement. Maintain ASSET-LICENSES.md with source URL, version, author, license, modifications and attribution for every asset pack. No final title clearance or asset audit has yet occurred.

References for design research: DOOM RPG, DRL/DoomRL, classic DOOM, ROT.js (https://github.com/ondras/rot.js), Three.js (https://threejs.org/). These are references, not automatic dependencies or permissions to copy content.

## 3. Player journey and core loop
Title screen: Continue (when valid save exists), New expedition, How to play, Accessibility, Credits, Return to hub when embedded. New expedition offers difficulty, optional seed and a short mission briefing. Default first mission: escape a compromised research facility by restoring access and reaching the lift. Explain objectives in plain language.
1. Inspect the scene and hear a short summary: location, visible threats, exits and objective.
2. Choose an action from contextual controls.
3. Preview its cost, target and known risk when useful.
4. Commit; resolve one or more discrete turns, showing brief animation and announcing outcomes.
5. Re-evaluate threats, resources and navigation; repeat.
6. Reach exit, choose upgrade and continue to next floor; death ends standard runs, with optional checkpoint mode.
No real-time countdowns. No penalty for thinking, scanning, reading, pausing or inspecting.

### Example
You enter a maintenance junction. An enemy is visible ahead, a locked door lies left and ammunition is right. Choose Attack, select enemy, select weapon if needed, fire. Enemy telegraphs a projectile. Next turn you can dodge behind cover, finish the enemy or risk moving towards ammunition. Once safe, Explore leads to the next decision point. The locked door explains which key is needed. The objective remains visible throughout.

## 4. Interface and visual direction
Landscape-first responsive layout, no page scrolling at supported viewport sizes; portrait fallback uses a smaller scene and paginated controls, never hides critical actions. Large first-person viewport above a compact action strip. Health, armour, current weapon, ammunition, floor and objective always visible in text. Use restrained dark metal frames, amber highlights, readable typography and high-contrast focus outlines; avoid excessive nested borders. Focus must never be conveyed only by colour. No tiny icons as sole labels.
- Main contextual actions: Attack, Move/Explore, Interact, Equipment, Inspect/Map, Wait, Pause. Hide unavailable actions or explain why disabled; maintain stable ordering.
- Target screen: enemy name, distance, health band, current intent, line of sight and expected damage band. Cycle targets with matching world highlight.
- Movement screen: named destinations with distance in turns and known risks; include single-step cardinal/relative movement fallback.
- Map: explored rooms, player orientation, doors, keys, known enemies, objective; provide equivalent spoken/text list, never reveal unknown secrets.
- Equipment: current weapon, ammo, damage/range tradeoffs, usable items; paginated lists with Back preserving position.
- Combat log: concise recent outcomes, accessible paginated history, repeat last announcement.
- Death/exit: clear result, run statistics, restart/continue/return options. Destructive abandon requires confirmation; ordinary navigation does not.
- First-run help uses contextual explanations and readable cropped screenshots; no mandatory lengthy tutorial. Optional practice room with no danger.
- Visual target: textured floors/walls/ceilings, recessed doors, pipes, grates, terminals, crates, height changes, fog, animated billboard monsters, muzzle effects, weapon sprites, restrained particles and sound. Build an authored showcase room before procedural generation. No placeholder cube-only milestone accepted as visual signoff.

## 5. Accessibility contract
Review the actual current host contracts before coding: https://github.com/southernadd-cmyk/switch and https://github.com/NARBEHOUSE/Benny-s-Accessibility-Hub-2.0. Record supported message/API versions in accessibility.md; do not invent a protocol.
- One switch: automatic sequential scan; select with configured switch (standalone default Enter). Support host-provided mappings, including Space-select only when explicitly configured and not conflicting with host brake.
- Two switches: default Enter selects, Space brakes/parks scanning in hub mode; resume follows host contract. Optional standalone manual advance/select mode. Never require holds, double presses, chords or pointer input.
- Inherit host scan interval, blank step, parking, speech wait, voice/rate and volume where available; standalone settings persist locally. Avoid two active scanners or duplicate speech engines. Ignore key repeat, handle release/debounce, focus loss and iframe transitions; no gameplay action from an input used to dismiss a menu.
- Every screen reachable and escapable; Back and Return to hub are explicit selectable controls. Preserve scan position when returning from child menus. Pause scanning during transitions and resume at predictable focus. No invisible scan targets.
- Speak short scan labels; detailed descriptions on inspection. Announce threats, direction, action result, health/ammo changes, pickups, blocked paths, objectives and death. Coalesce repeated events; critical announcements cannot be lost behind routine chatter. Provide replay speech and text log. Never rely on speech or sound alone.
- Large adjustable text, contrast, reduced motion, no screen shake option, reduced flashes/gore, separate music/effects/speech controls. No dangerous flashing. All gameplay remains available with audio muted.
- Semantic HTML buttons, logical keyboard focus, accessible names, screen reader support and live regions without duplicated speech. Canvas is supplementary; equivalent actions and information exist in DOM.
- Target WCAG 2.2 AA where applicable, Game Accessibility Guidelines and relevant Accessible Games Initiative feature labels; do not claim conformance until audited. Test physical one/two-switch devices, not just keyboard emulation.

## 6. Simulation rules
Use integer tile positions on a logical grid with cardinal facing, room/sector metadata, floor height and collision. Three.js interpolates movement visually but never determines game rules. Start with orthogonal rooms; later support stairs/lifts and decorative non-grid geometry. No diagonal corner cutting. Stable entity IDs and deterministic seeded PRNG; never use wall-clock time or Math.random in simulation.
State includes seed, RNG state, turn, floor, player, entities, tiles, doors, keys, inventory, objective, explored cells and pending intents.
Actions: move, turn/look (free when only changing camera orientation; no free world movement), attack, reload if weapon requires it, equip, use item, interact, wait. Inspect/map/menu operations cost zero. Invalid actions cost zero and explain failure.
Resolution order: validate action; apply player action; resolve scheduled enemy intents in stable order; advance projectiles and hazards; apply damage/deaths/pickups; update visibility/objective; emit events; persist committed state. Define exact tie-breaking in tests. Dead actors cannot act. Newly revealed enemies telegraph before their first damaging action unless a clearly disclosed difficulty rule says otherwise. Animation can be skipped; it cannot alter outcomes.
Multi-step travel executes individual turns and stops on new threat, damage, hazard, blocked route, pickup requiring choice, objective or user cancellation. Never traverse unknown dangerous tiles silently. Preview route length and known hazards. Use BFS/A* on traversable known tiles with deterministic tie breaks. Exploration may reveal one unknown boundary at a time. Do not grant free movement through shortcuts.
Line of sight uses grid ray traversal with wall/door blocking. Target selection uses visible valid entities; attacks do not require aiming. Cover and range modify hit/damage using transparent rules. Projectiles occupy logical cells and advance a defined number per turn; show danger and time to impact. Explosions affect nearby actors, including enemies; infighting based on damage source and faction rules.

## 7. Initial balance data (provisional, tune through playtests)
Player starts with 100 HP, 0 armour, sidearm and 24 rounds. Armour absorbs a configurable fraction of damage until depleted. Health capped at 100 by default. Damage bands displayed before attacks; no hidden unavoidable instant kills on standard difficulty.
| Weapon archetype | Damage band | Range | Cost | Role |
|---|---:|---:|---|---|
| Fists | 4–8 | 1 | none | emergency |
| Sidearm | 8–12 | 6 | 1 bullet | reliable |
| Shotgun | 18–32 | 4 | 1 shell | close burst |
| Automatic | 12–20 | 7 | 3 bullets | sustained fire |
| Launcher | 30–50 | 8 | 1 rocket | splash, self-risk |
| Energy rifle | 20–30 | 8 | 2 cells | late-game precision |
| Heavy energy weapon | 55–80 | 7 | 10 cells | rare crowd control |
Use original or licensed weapon art/names. Ammo pools, pickups and rarity defined in data, not hardcoded UI. Weapon switching costs one turn by default; target preview free. No mandatory reload for classic-style weapons unless explicitly designed and communicated.
| Enemy archetype | HP | Behaviour |
|---|---:|---|
| Possessed guard | 20 | telegraphed ranged shot |
| Fire creature | 35 | slow visible projectile |
| Charger | 45 | warns then rushes |
| Heavy gunner | 65 | burst then recovery |
| Floating horror | 80 | ranged pressure, ignores some ground hazards |
| Summoner | 100 | telegraphed reinforcement, capped population |
| Siege brute | 160 | slow heavy area attack |
| Chapter boss | 250+ | distinct readable phases |
Enemy state machine: idle, investigate, pursue, telegraph, attack, recover, flee/infight where applicable. Data-driven ranges, cooldowns, speed and resistances. Each intent has a plain-language description. No spawning directly on player or unavoidable ambush in default mode. Enemy turns may be animated together but simulation order remains deterministic.

## 8. World generation and campaign
Generate a graph first, then place compatible authored room modules on a grid. Modules include entrance, corridor, junction, combat arena, supply room, locked gate, secret, lift, hazard and exit. Each module has ports, dimensions, height, spawn markers, cover, theme tags and budget. Reject overlaps, invalid connections and inaccessible exits. Place keys on reachable side of their locks; verify reachability with stateful key inventory search. Secrets optional, never required for completion. Validate start safety, minimum ammo/health budget, enemy placement and route to exit. Bound retries; use a known-good fallback map and log seed if generation fails.
Campaign proposal: four themed chapters (research base, corrupted orbital facility, infernal complex, ruined Earth), three floors each including boss/escape encounter. Original DOOM chapter names are references, not required branding. Distinct palettes, hazards, enemies and objectives. MVP is one polished chapter of three floors with one boss; expand only after playtest.
Objectives: find key, restore power, activate terminals, survive a bounded encounter, reach exit. No real-time objectives. Optional secrets reward supplies/upgrades. Difficulty budgets scale by floor, not by scan speed.
Progression: XP or floor completion unlocks a choice of three perks (ammo efficiency, armour capacity, movement utility, healing, weapon mastery). Avoid permanent upgrades that make early runs impossible without grinding. Standard permadeath, exploration/checkpoint mode, hard mode, endless and daily seed later. Daily seeds use UTC date and generator version; no online leaderboard initially.

## 9. Architecture and data
Proposed directories:
- src/core/: pure state, reducer, actions, RNG, events, turn scheduler, serialization.
- src/world/: tiles, collision, visibility, pathfinding, room graph, generator, validation.
- src/combat/: weapons, damage, AI, projectiles, hazards.
- src/content/: versioned JSON/TS definitions for rooms, enemies, weapons, perks, chapters.
- src/render/: Three.js scene, camera, meshes, sprite atlas, animation, minimap.
- src/ui/: semantic screens, action model, HUD, dialogs, settings, log.
- src/accessibility/: scanner adapter, input router, speech queue, focus management.
- src/host/: standalone and hub adapters, lifecycle, preferences.
- src/persistence/: versioned saves, settings, migrations, replay.
- public/assets/: licensed art/audio and manifests.
- tests/unit/, tests/integration/, tests/e2e/, tests/simulation/, docs/.
Core API: createRun(seed, config), getAvailableActions(state), previewAction(state, action), resolveAction(state, action) -> {state, events}, serialize/deserialize, stateHash. Renderer and UI consume state snapshots/events; never mutate core directly. Input router dispatches semantic actions, not key codes into simulation. Use explicit state machine for menu/playing/resolving/paused/dead/complete. Lock action dispatch during resolution; prevent double commits. Event IDs deduplicate announcements.
Save version includes engine/content/generator versions, RNG, current state, settings separately. Autosave atomically after each committed turn and floor transition; retain last valid backup. Validate corrupted saves, show recovery options, never silently delete. Use IndexedDB or localStorage with size/error handling; test iframe storage limitations. Export/import validated JSON saves as optional accessibility-friendly feature. Replay stores seed/config/actions and expected hashes; no personal data or telemetry by default.

## 10. Performance and deployment
Static build via npm ci, npm run build; GitHub Actions deploy to Pages only after checks. Pin dependencies, use relative base path, version assets and prevent stale service-worker caches. Avoid service worker until update behaviour is tested. Lazy-load later chapters, texture atlases and compressed audio; show meaningful loading status and retry. Target initial compressed download <= 8 MB, playable within 10 seconds on representative school hardware/network, stable 30 FPS minimum at 720p on agreed baseline; measure rather than claim. Cap pixel ratio, reuse materials/meshes, dispose resources, pause rendering when hidden, handle WebGL loss gracefully. Support current Chrome/Edge/Firefox and test Electron host; Safari/mobile best effort initially. No administrator privileges required for players. Provide non-WebGL error screen with accessible exit.

## 11. Development roadmap and PR gates
All phases pending. Each phase is a separate reviewable PR or smaller numbered sub-PRs. Do not merge failing checks or silently skip tests. Update this plan with evidence, PR links, status and next task after each merge. Keep main deployable.

| Phase | Deliverable | Acceptance gate |
|---|---|---|
| DM00 | Specification, repo scaffold, license/provenance review, host contract audit, CI | Decisions documented; npm ci/build/test commands and CI established; no unlicensed assets |
| DM01 | Textured 3D showcase room, doors, sprites, lighting, weapon view, responsive HUD | Screenshot review at 720p/1080p; recognizable retro shooter atmosphere; real assets with provenance; no cube-only demo |
| DM02 | Standalone and host input/speech adapters, menus, settings, focus | Complete menu round trip using each switch mode; no duplicate scanner/speech; host contract tests |
| DM03 | Pure deterministic turn engine, grid collision, visibility, movement | Same seed/actions produce same hash; invalid actions free; scanning never advances turns |
| DM04 | Target selection, weapons, ammo, damage, armour, pickups | All combat available with switches; preview matches rules; resource and death tests |
| DM05 | Enemy intents, AI, projectiles, cover, infighting | Telegraph and dodge scenarios pass; stable turn order; no surprise damage on scan |
| DM06 | Doors, keys, lifts, hazards, secrets, objectives | Authored level playable start-to-exit; no mandatory secret; locked doors explain requirement |
| DM07 | Seeded room generator and validation | At least 1,000 seeds checked for solvability, overlaps, safe starts and bounded generation |
| DM08 | Tactical map, route shortcuts, exploration stop rules | New enemy/hazard interrupts travel; map text parity; route cost correct |
| DM09 | Perks, inventory, difficulty, saves/replays | Save/resume preserves exact state; migrations tested; complete run restart loop |
| DM10 | Three-floor MVP chapter and boss, then additional chapters | End-to-end run with distinct encounters and readable boss phases; content review |
| DM11 | Audio, animation, visual polish, performance | Loading/render budgets measured; reduced-motion/audio settings respected; screenshots approved |
| DM12 | Accessibility audit, physical switch testing, help and host integration | Independent completion with both switch modes; manual WCAG review; documented issues and retests |
| DM13 | Automated simulation, balance, regression and cross-browser tests | Seed corpus passes; no softlocks; balance report and human playtest findings |
| DM14 | Release, Pages deployment, Hub manifests, credits, feedback | Verified deployed URL and both host launch/exit flows; versioned release; license notices complete |

DM00a: inspect both host repositories and document exact contracts. DM00b: scaffold TypeScript/Vite, lint, unit test and CI. DM00c: asset/license register and visual reference board. DM01a: room geometry and textures; DM01b: sprite/weapon presentation; DM01c: HUD and screenshot approval. DM02a: scanner/input; DM02b: speech/settings; DM02c: host lifecycle. Subsequent phases split by subsystem if review size grows. First playable vertical slice after DM06; MVP after DM10; public release only after DM14 gates.

## 12. Testing and definition of done
Use Vitest or equivalent for pure core, Playwright for browser end-to-end and axe for automated accessibility checks. CI: install locked dependencies, typecheck, lint, unit/integration tests, production build, browser smoke and accessibility tests. Nightly or explicit extended seed simulations. Assert tests actually discovered and executed; report counts. No false green from skipped suites. Keep screenshot artifacts for UI changes.
Regression scenarios: one-switch start-to-exit; two-switch brake/resume/select; no turn while scanning for several minutes; held/repeated key produces one selection; focus loss and return; speech disabled; target disappears; invalid attack; no ammo; armour depletion; enemy death before its turn; projectile wall collision; locked key route; travel interruption; save mid-combat and resume; corrupted save; death/restart; resize and text scaling; iframe exit and return; offline after load where supported; WebGL failure. Test 1280x720, 1920x1080, smaller supported viewport and 200% text/zoom with accessible reflow or paginated fallback. Automated axe is not proof of WCAG conformance.
Simulation agents: random legal action, cautious explorer, aggressive fighter, resource-aware solver. Track win rate, deaths by cause, turns/floor, ammo starvation, generation fallback, unreachable objectives, repeated states and action count. Set balance targets after baseline human tests, not arbitrary win rates. Preserve failing seeds as fixtures. Human playtest measures time to understand first objective, scan selections per common action, errors, fatigue, clarity and enjoyment. Include physical switch users where feasible with consent; no claim of user validation until performed.
Every PR: scoped changes, tests, screenshots for visual changes, accessibility impact, provenance updates, reproducible commands, known limitations and rollback notes. No regressions in existing controls. Release blockers: softlocks, data loss, inaccessible essential action, time pressure during scanning, missing asset rights, broken host exit, critical accessibility/security issues.

## 13. Risks and decisions
- Excessive scanning fatigue: contextual action groups, stable ordering, smart movement and short speech; measure actual selection counts.
- Loss of DOOM feel: prioritize art, sound, enemy pressure and spatial exploration in DM01; avoid abstract dashboard.
- Procedural impossible maps: graph-first generation, solver validation, bounded fallback.
- Host differences: adapter layer and real host tests before release; do not assume both APIs identical.
- Licensing/trademark: independent branding, asset register and release gate; no proprietary content bundled.
- Scope creep: finish one polished chapter before four; defer multiplayer, online scores, commercial WAD import, Unity port, mod editor and complex vertical geometry.
- Performance: measured budgets, lazy loading and low-effects mode.
- Accessibility claims: publish tested features and known limitations, not unsupported certification.

## 14. Handover
Next task: DM00a — inspect both hub integration contracts, record exact scanner/speech/lifecycle requirements and create accessibility.md. Then DM00b scaffold and CI, DM00c asset audit, DM01 visual prototype. Do not start with a generic dashboard or procedural cube maze. The first visible game screen should communicate the location, immediate objective and available actions. All numerical balance values, performance budgets and content counts above are proposed starting targets, not validated results. No implementation, testing or asset acquisition is implied by this plan.

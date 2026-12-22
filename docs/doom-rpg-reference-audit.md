# DM04-R — Doom RPG reference audit

Scope: repository trees, metadata, READMEs and selected source files inspected on 22 December 2026. Not an exhaustive source or asset rights audit. No upstream files imported.

| Reference | Findings | Reuse decision |
| --- | --- | --- |
| [DRRP](https://github.com/DRRP-Team/DRRP) | MIT headers in monster, weapon and item definitions; enemy-specific drops, melee/projectile distinctions, weapon animation states, stored medikits, coloured keys. GZDoom-specific real-time actor APIs, not a drop-in turn engine. | Primary gameplay reference. Adapt original MIT code only with notices and provenance; independently implement turn rules. |
| [DoomRPG](https://github.com/Kyle873/DoomRPG) | Loot definitions include medical supplies, computer data, gun parts and salvage. No repository licence detected. README invites forks but does not establish general redistribution rights. | Ideas only; no source or assets copied. |
| [Rebalance](https://github.com/WNC12k/DoomRPG-Rebalance) | README describes gradual unlocks, adaptive difficulty and survival utility of upgrades; many compatibility packs. No repository licence detected. | Design reference only. |
| [RPG Lite](https://github.com/Monkeybtm6/Doom-RPG-lite) | GPL-3.0 repository; stats include vitality, attack, intelligence, strength, defence, experience and skill points. | Independently implement simpler progression; no GPL code imported. |

## Inspected source locations

- [DRRP monster base](https://github.com/DRRP-Team/DRRP/blob/master/zscript/MonstersBaseDRRP.zsc)
- [DRRP weapons](https://github.com/DRRP-Team/DRRP/blob/master/zscript/weapons.zsc)
- [DRRP items](https://github.com/DRRP-Team/DRRP/blob/master/actors/Items.dec)
- [DRRP licence](https://github.com/DRRP-Team/DRRP/blob/master/LICENSE.md)
- [DRRP credits](https://github.com/DRRP-Team/DRRP/blob/master/AUTHORS.md)
- [DoomRPG loot](https://github.com/Kyle873/DoomRPG/blob/master/DoomRPG/actors/Loot.txt)
- [Rebalance README](https://github.com/WNC12k/DoomRPG-Rebalance/blob/master/README.md)
- [RPG Lite stats](https://github.com/Monkeybtm6/Doom-RPG-lite/blob/master/RPG-Lite-GZDoom/Actors/Stats.txt)

## Implementation decisions (proposed)

- DM04d: persistent enemy roster, occupied-cell collision, direct attack option, readable target and result. Keep deterministic turns and free scanning/inspection.
- DM04e: use provenance-verified Freedoom sprites for enemies and weapon frames, dynamic HUD and optional reduced-motion animation.
- DM04f: ammo, armour, health and seeded enemy-specific drops. Start with a small loot table, no crafting.
- DM04g: melee fallback, shotgun, later ranged weapon variants; tune independently.
- DM05: distinct enemy intents, melee/projectile roles, telegraphed attacks and no real-time threats.
- DM06: coloured keys, doors, terminals and explicit objectives.
- DM09: compact experience and upgrade choices; gradual unlocks, no sprawling stat menu.
- DM13: seeded simulation and balance of damage, loot scarcity and difficulty.

## Asset gate

DRRP credits acknowledge external sprites and effects. Repository MIT status alone does not establish rights to every asset. No candidate from these four repositories is approved for import yet. For each future asset record exact upstream path, revision, author, licence and required attribution before import. Prefer existing Freedoom asset pipeline. Do not redistribute proprietary Doom WAD contents. Defer WAD import and keep Hub inactive until playable release.

## Remaining work

Inspect exact source revisions and per-asset provenance before any actual adaptation. No upstream engine has been run or visually tested. The reference audit does not change runtime behaviour.

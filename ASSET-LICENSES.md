# Asset register

No original DOOM game data is distributed. The [official source](https://github.com/id-software/doom) is GPL-2.0; its [README](https://github.com/id-software/doom/blob/master/README.TXT) requires separate game data. No engine code copied.

| Source | Licence | Status |
|---|---|---|
| id Software DOOM IWAD | Proprietary, subject to applicable game licence | Optional local import only; never bundle |
| [Freedoom](https://github.com/freedoom/freedoom/tree/cf61a5218bc958417d9a73151a2af5d4073ee62d) | BSD-style three-clause | Default asset source; selected files below |

Freedoom licence and credits must accompany distribution. See public/assets/freedoom/COPYING.adoc and CREDITS. No endorsement implied.

- public/assets/freedoom/patches/aqbrik01.png — upstream patches/aqbrik01.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/patches/aqcomp01.png — upstream patches/aqcomp01.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/patches/aqconc01.png — upstream patches/aqconc01.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.

- public/assets/freedoom/flats/floor4_8.png — upstream flats/floor4_8.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/flats/ceil3_5.png — upstream flats/ceil3_5.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/patches/doortrak.png — upstream patches/doortrak.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/patches/aqdoor01.png — upstream patches/aqdoor01.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/patches/gcratem1.png — upstream patches/gcratem1.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/sprites/possa1.png — upstream sprites/possa1.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/sprites/bar1a0.png — upstream sprites/bar1a0.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/sprites/media0.png — upstream sprites/media0.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/sprites/clipa0.png — upstream sprites/clipa0.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.
- public/assets/freedoom/sprites/pisga0.png — upstream sprites/pisga0.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified.

## DM01c — status bar and portrait

All 93 PNGs in `public/assets/freedoom/graphics/` are unmodified copies from
[graphics at cf61a521](https://github.com/freedoom/freedoom/tree/cf61a5218bc958417d9a73151a2af5d4073ee62d/graphics).
The Freedoom licence and credits above apply.

| Files (lowercase, .png) | Count | Purpose |
|---|---:|---|
| stbar, starms | 2 | Status bar and weapon panel |
| sttnum0–9, sttminus, sttprcnt | 12 | Large values and symbols |
| stgnum0–9, stysnum0–9 | 20 | Small weapon and ammunition digits |
| stkeys0–8 | 9 | Individual and combined key icons |
| stfb0–3, stpb0–3 | 8 | Player backgrounds |
| stfst, stftl, stftr, stfouch, stfevl, stfkill | 40 | Eight expressions for each of five health bands |
| stfgod0, stfdead0 | 2 | Invulnerability and death |

`face-offsets.json` in the same folder preserves the signed [left, top] offsets
from [buildcfg.txt](https://github.com/freedoom/freedoom/blob/cf61a5218bc958417d9a73151a2af5d4073ee62d/buildcfg.txt).
Subtract these values from the portrait anchor in native pixels before scaling.

## DM01d — lettering and menu controls

The following 140 PNGs are unmodified copies from [Freedoom graphics](https://github.com/freedoom/freedoom/tree/cf61a5218bc958417d9a73151a2af5d4073ee62d/graphics).
Paths below are relative to both upstream `graphics/` and local
`public/assets/freedoom/graphics/`. The existing Freedoom licence and credits apply.

| Files | Count | Purpose |
|---|---:|---|
| stcfn033–096, stcfn121, stcfn123–125 | 68 | Complete small bitmap set listed in buildcfg.txt |
| text/fontchars/font048–057, font065–090, font097–122 | 62 | Menu digits, uppercase and lowercase |
| m_skull1, m_skull2 | 2 | Selection cursor |
| m_therml, m_thermm, m_thermr, m_thermo | 4 | Slider pieces and knob |
| m_lsleft, m_lscntr, m_lsrght | 3 | Save slot frame |
| pause | 1 | Pause graphic |

Freedoom builds menu labels from individual glyphs. Use the three-digit decimal
character code in each filename. For the 15-pixel menu font, `menu-metrics.json`
records the spacing and first-matching character pair rules from
[textgen and config.py](https://github.com/freedoom/freedoom/tree/cf61a5218bc958417d9a73151a2af5d4073ee62d/graphics/text). Advance by glyph width minus
overlap and apply the pair adjustment before placing the second character.
The offsets are signed [left, top] values from buildcfg.txt for the ten controls.
Keep accessible text labels and fall back to normal text for unsupported strings.

## DM04d3 — enemy sprites

- public/assets/freedoom/sprites/trooa1.png — upstream sprites/trooa1.png, revision cf61a5218bc958417d9a73151a2af5d4073ee62d, unmodified (blob SHA ca90dce5ec0a33cabe6148c314ce19d911f28e21).
- Existing possa1.png reused for the Guard. Existing Freedoom licence and credits apply.

## DM04e2 — pistol frames

Unmodified Freedoom sprites pisgb0.png, pisgc0.png, pisgd0.png and pisfa0.png from the pinned revision cf61a5218bc958417d9a73151a2af5d4073ee62d. Blob hashes verified at import. Flash asset retained for later aligned overlay; existing licence and credits apply.

## DM04e4 enemy frames

Unmodified Freedoom possh0, possi0, possl0, trooi0, trooj0 and troom0 PNG sprites from pinned revision cf61a5218bc958417d9a73151a2af5d4073ee62d, verified by blob hash. Existing Freedoom licence applies.

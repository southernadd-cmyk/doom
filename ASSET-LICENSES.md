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

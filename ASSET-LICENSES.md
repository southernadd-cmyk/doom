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

92 of the 93 PNGs in `public/assets/freedoom/graphics/` are unmodified copies from
[graphics at cf61a521](https://github.com/freedoom/freedoom/tree/cf61a5218bc958417d9a73151a2af5d4073ee62d/graphics).
`stbar.png` is modified from that source: the baked-in status label is respelled
from ARMOR to ARMOUR (51 pixels in the label strip; final R shifted right, U drawn
in the same greys). The Freedoom licence and credits above apply, including to the
modified file.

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
| text/fontchars/font048–057, font065–090, font097–122 (local `src/assets/menu-font/`) | 62 | Menu digits, uppercase and lowercase |
| m_skull1, m_skull2 | 2 | Selection cursor |
| m_therml, m_thermm, m_thermr, m_thermo | 4 | Slider pieces and knob |
| m_lsleft, m_lscntr, m_lsrght | 3 | Save slot frame |
| pause | 1 | Pause graphic |

Freedoom builds menu labels from individual glyphs. Use the three-digit decimal
character code in each filename. For the 15-pixel menu font, `src/content/menu-metrics.json`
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

## Campaign v1: creatures, weapons, sound and music

Unmodified copies from Freedoom revision cf61a5218bc958417d9a73151a2af5d4073ee62d, each checked against its
git blob hash when imported. The Freedoom licence (COPYING.adoc) and CREDITS apply. Composers are listed in
public/assets/freedoom/CREDITS-MUSIC.

- `sprites/` (112): arm1a0, bbrna0, bbrnb0, bkeya0, bon2a0, bos2a1, bos2b1, bos2g1, bos2h1, bos2o0, bossa1, bossb1, bossg1, bossh1, bosso0, bspia1d1, bspib1e1, bspig1, bspii1, bspip0, cella0, chgfa0, chgga0, chggb0, cposa1, cposb1, cposf1, cposg1, cposn0, cybra1, cybrb1, cybrf1, cybrg1, cybrp0, fatta1, fattb1, fatth1, fattj1, fattt0, heada1, headd1, headf1, headl0, keena0, keenb0, launa0, mguna0, misfa0, misga0, misgb0, paina1, painf1, paing1, painm0, plasa0, plsfa0, plsga0, plsgb0, pmapa0, possb1, possf1, punga0, pungb0, pungc0, pungd0, rkeya0, rocka0, sarga1, sargb1, sargf1, sargh1, sargn0, shela0, shota0, shtfa0, shtga0, shtgb0, shtgc0, shtgd0, skela1d1, skelb1e1, skelk1, skell1, skelq0, skula1, skulb1, skulc1, skule1, spida1, spidb1, spidh1, spidi1, spids0, sposa1, sposb1, sposf1, sposg1, sposl0, sswva1, sswvb1, sswvg1, sswvh1, sswvm0, stima0, troob1, troog1, vilea1d1, vileb1e1, vileg0, vileq0, vilez0, ykeya0
- `patches/`: aqmetl01, aqpanl01, aqrust05, aqpipe01, aqtile01, aqdoor02, w13_1, sw1s0, aqbrik02, aqconc10
- `flats/`: floor0_3, floor4_1, floor5_1, floor5_4, floor6_2, floor7_1, ceil1_1, ceil5_1, fwater1, lava1
- `sounds/` (35): dsbarexp, dsbgdth1, dsbgsit1, dsbrsdth, dsbrssit, dscacdth, dscacsit, dsclaw, dscybdth, dscybsit, dsdmpain, dsdoropn, dsfirsht, dsgetpow, dsitemup, dsnoway, dspistol, dsplasma, dspldeth, dsplpain, dspodth1, dspopain, dsposit1, dspstart, dspstop, dspunch, dsrlaunc, dssgtatk, dssgtdth, dssgtsit, dsshotgn, dsswtchn, dstelept, dstink, dswpnup
- `music/` (9, upstream folder `musics/`): d_dm2int, d_e1m2, d_e1m9, d_e2m2, d_e2m6, d_e3m3, d_e3m8, d_read_m, d_victor

The game recolours the coat in `sswva1` at run time to tell survivors apart; the file itself is unchanged.
The Hell Descent names, story and maps are original to this project. The logo is an original
arrangement of the Freedoom menu font glyphs listed above, recoloured. The favicon and touch
icon in `public/icons/` are the Freedoom `m_skull1` cursor, cropped and enlarged. `preview.jpg`
and `cover.webp` are screenshots of the title screen, so they contain Freedoom artwork.

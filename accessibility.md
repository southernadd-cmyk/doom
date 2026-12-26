# Accessibility contract

Status: implemented in the game and covered by its automated tests. The project maintainer reported physical one-switch and two-switch testing of Hell Descent on 23 December 2026, recorded in the Switch Game Hub accessibility notes. WCAG certification is not claimed. The requirements below remain the contract for changes.

## Sources
- [Switch Game Hub accessibility specification](https://github.com/southernadd-cmyk/switch/blob/main/accessibility.md) (reference blob SHA 4432363a953e9a06288622be1eac5af71b14f94c; use current main for navigation).
- [Browser protocol](https://github.com/southernadd-cmyk/switch/blob/main/docs/PROTOCOL.md)
- [Benny's Hub README](https://github.com/NARBEHOUSE/Benny-s-Accessibility-Hub-2.0/blob/main/README.md)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Input and scan state
Automatic: Enter selects highlighted action, Space toggles brake if enabled. Manual: Space advances, Enter selects. Start neutral; wrap through neutral; Enter at neutral does nothing. Ignore repeated keydown; filter presses and releases per key across screens. Defaults: automatic, 2s interval, 50ms filter, brake on, speech on, parking off, wait for speech off. Support intervals 1–5s, filters 50/100/200/300ms, parking off/chosen/auto, 1–3 loops. Parked Enter resumes without activating. Speech wait uses bounded timeout then full interval; detailed narration holds scanning and accepted press dismisses without selection. Preserve brake/parking on visibility restoration; stop scanner while hidden. Back restores useful selection context; new panels start neutral. No mandatory hold, simultaneous keys, pointer precision or timed response.

## Gameplay invariants
Only validated committed gameplay actions advance simulation. Scanning, inspection, settings, help, invalid actions, focus and speech never advance time. Resolve enemy turns automatically; lock duplicate actions during resolution. Route shortcuts stop at threats or new decisions. Every action has a short spoken label and visible text; inspect provides full consequences. Provide repeatable room, enemy, health, ammo and objective summaries. No information exclusively conveyed by sound, colour or animation. Explicit scannable pause, back, cancel and exit. Native buttons and meaningful headings; no routine desktop scrolling; paginate long lists. High contrast, large text, reduced motion and independent sound controls.

## Browser host
Use narbe-scan-settings-request and narbe-voice-settings-request; receive corresponding -changed messages with validated preferences. Host pushes on load and accepts validated updates. Shared compatibility storage keys: narbe-scan-settings and narbe-voice-settings. Validate parent window and exact origin; ignore unknown fields and duplicate updates. No Electron forwarding in browser hub. Exit via focusBackButton or closeApp. Parent scanner suspended during game. Standalone fallback must work without host. Payload field names are implemented in `src/hub.ts` against the current host implementation.

Display extension: switch-hub-display-settings-request / switch-hub-display-settings-changed, settings object highContrast, largeText, reducedMotion (booleans), highlight (yellow/cyan/white/pink). Read-only. Native keyboard opt-in keyboardNavigation: 1 receives hubKeyboard=1; accept exactly one value only with same-origin parent at /switch/ or /switch/index.html. Suspend scanner and switch interception, preserve native focus and preferences.

Profile opt-in profileSaves: 1 receives hubProfile (32 lowercase hex characters). Validate same-origin parent and /switch/ path; use switch-hub-save-v1:<hubProfile>:<game-id>:<record>. Invalid profile context must not overwrite standalone saves. Never clear all origin storage. Separate access preferences from gameplay records. Profile saves are advertised in the manifest. Native keyboard navigation is not advertised in the manifest: the game supports Tab and Enter in the page, and the hub keyboard opt-in is not implemented.

## Benny's Electron host
README confirms iframe launch, postMessage exit, live and cached games, and manual manifest entries id/title/description/path/image/genres. Support local offline build with relative asset paths. Do not assume same-origin browser-only extensions are available in Electron. Verify actual sender/origin and message payloads from Benny's host and shared managers before implementation; do not accept arbitrary messages or wildcard trust. Benny's accessibility.md was not found at repository root; the exact Electron wire protocol remains unverified, and the manifest keeps `hubs.benny` false.

## Speech
Prefer saved voice name, compatible index fallback without overwriting preference. Support speed 0.5–2x, volume 25–100%, pitch 0.5–1.5. Cancel superseded utterances, avoid competing speech and recover from missing voices or completion events. Visual equivalent always available.

## Acceptance matrix
Automated tests: neutral/wrap, both modes, brake, all parking modes, repeat/filter, visibility, speech wait/error/timeout, Back, duplicate action prevention, simulation state unchanged during scan, valid/invalid sender and settings, exit, native mode and profile isolation. Browser smoke: 1280x720, 1024x768, 1920x1080, narrow viewport, zoom, large text, contrast, reduced motion, keyboard and axe. Manual: physical one/two switches, actual speech, screen reader, full gameplay and both real hosts including offline Benny launch. Record release, hardware, browser, settings, expected/actual and failures. WCAG AA is a target only.

## Open gates
Benny's actual host code and Electron wire protocol still need verification before claiming Benny integration. The hub keyboard opt-in (`keyboardNavigation`) still needs implementing and testing before it is advertised. Screen reader use still needs checking by ear.

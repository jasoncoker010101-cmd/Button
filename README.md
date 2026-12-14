# THE BUTTON

A complete single-player incremental game about pressing one very large red button. Built with plain HTML, CSS and JavaScript, with no runtime dependencies, accounts, API keys or backend.

**Live game:** https://jasoncoker010101-cmd.github.io/Button/

## Play

Press the button to earn buttons. Spend them in the upgrade shop to improve each press and add automatic production. Keep pressing to reveal equipment, button finishes, themes, achievements and rare events. A rebirth becomes available after substantial run earnings and converts progress into permanent production cores. Rebirths also rebuild the button itself, changing its silhouette as the body evolves.

Progress saves automatically in the browser, including after actions, every 10 seconds, and when the page is hidden or closed. The settings panel also provides manual save, export, import and a confirmed full reset.

## Features

- One dominant red button with pointer, touch and keyboard input.
- Responsive layout for phones, tablets and desktop.
- Ten upgrades, including two secret upgrades, with escalating prices and quantity buying.
- Eight visible achievement families, hidden discoveries and event achievements with small permanent rewards.
- Five button surfaces, three themes and four rebirth bodies, unlocked through play.
- Four temporary events: Golden Button, Overdrive, Mystery Bonus and a visual Glitch event.
- Random boss encounters after the first 40 presses. A screen-slice reveal lifts the upper halves, drops the lower slab and exposes a timed boss behind it. Bosses pay a cache scaled to normal production, never to event multipliers.
- Statistics, long-number formatting, milestone rewards and a permanent-core rebirth system with four evolving press bodies.
- Sound effects synthesized in the browser, including a layered boss kit, with a mute control and reduced-motion support.
- Local save/load, JSON export/import, confirmed reset and a service-worker app shell.
- Honest local-only leaderboard snapshot helper, ready for a future backend without pretending one exists now.

The game does not reveal every surface, theme, upgrade or achievement at the start. Hidden content is intentionally omitted from this README.

## Run locally

There is no build step. Serve the folder over HTTP so ES modules and the service worker behave correctly:

```bash
python3 -m http.server 3000
```

Open `http://localhost:3000/`.

Opening `index.html` directly from disk is not supported because the game uses ES modules and browser storage under an HTTP origin.

## Tests

Requires Node.js 20 or newer. There are no npm dependencies.

```bash
npm test
```

The test suite covers press values, rapid-press discovery, upgrade purchases and price scaling, locked upgrades, automatic production, achievement modifiers, secret visibility, event multipliers and scheduling, rebirth, derived rebirth bodies, reset settings, save round-trips, malformed saves and state normalization, formatters, upgrade definitions, the local leaderboard snapshot, boss definitions, boss scheduling, boss rewards, boss save/reset behavior and boss cooldowns after rebirth.

Manual browser QA covered desktop, phone and tablet layouts, real pointer and touch taps, upgrade purchases, achievements, events, themes, save reloads, export/import, confirmed reset, the full rebirth flow, every press body, all three boss encounters at narrow phone widths, boss win/loss/abandon paths, rapid boss taps, narrow-screen legibility and non-overlapping notifications. The service worker caches the app shell; offline navigation was not re-verified in this pass.

## Save format

The active save lives under the local-storage key `the-button-save-v1`. It stores an exported payload with:

```json
{
  "format": "the-button-save",
  "version": 1,
  "savedAt": 0,
  "state": {}
}
```

The state contains the current bank, lifetime and run statistics, upgrades, achievements, discovered buttons and themes, selected appearance, rebirth progress, event state, boss win/loss counters, the next boss timestamp and settings. An in-progress boss encounter is runtime-only and is never resumed from a save. The current press body is derived from the saved rebirth count, so older saves and imports do not need an extra form field. Import validates the format and normalizes values before replacing the current game.

## Project layout

| File | Purpose |
| --- | --- |
| `index.html` | Page structure, dialogs and game controls |
| `styles.css` | Visual system, responsive layouts, button and event effects |
| `game.js` | Pure game engine: upgrades, achievements, events, bosses, rebirth, saves and formatting |
| `boss-audio.js` | Synthesized boss sound kit with a shared-context adapter |
| `app.js` | DOM rendering, input, audio, animation, persistence and dialogs |
| `sw.js` | App-shell caching service worker |
| `manifest.webmanifest` | Installable web-app metadata |
| `test/game.test.js` | Node test suite for the game engine |
| `.github/workflows/pages.yml` | Test and GitHub Pages deployment workflow |

## Save and offline limits

- Saves are local to one browser profile on one device. Use export/import to move progress.
- There is no account system, cloud sync, global leaderboard, analytics or anti-cheat.
- The service worker caches the app shell, but offline navigation was not re-verified in this pass. Treat offline support as unconfirmed. The game does not simulate production while it is closed, and time played counts only while the game is open.
- Clearing browser site data removes the local save unless an exported copy exists.

## QA hooks

Normal play does not expose cheats. `window.render_game_to_text` and `window.advanceTime` provide read-only/state-advance access for automated checks. The additional `?qa=1` query parameter exposes test-only event, grant, boss and leaderboard helpers under `window.__buttonQa`; those helpers are not part of normal gameplay.

## Credits

Archivo Black and IBM Plex Mono are bundled locally under the SIL Open Font License. License texts are in `assets/fonts/`.

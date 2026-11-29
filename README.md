# ZERO DAY

**Live App:** https://mlenarz1983.github.io/zero-day/

An offline-first, *Oregon Trail*-style long-distance thru-hiking survival sim across 7 iconic real-world footpaths—complete with real WGS84 GPS maps, elevation profiles, a living woodcut hiker, Tramily companions, and hiker-trash trail culture.

## The 7 Playable Trails (~15–20 Min Runs)

1. **Appalachian Trail (AT)** — Timber shelters, Shelter Registers, Rocksylvania, Half-Gallon Challenge, Katahdin Oct 15 cutoff
2. **Pacific Crest Trail (PCT)** — Desert water caches, Trail Magic, dynamic wildfire closures, High Sierra passes
3. **Continental Divide Trail (CDT)** — Red Line vs. scenic alternates, Colorado lightning ridges, grizzly country
4. **Te Araroa (TA, New Zealand)** — DOC huts, braided river crossings, sandflies, Cook Strait ferry
5. **Great Himalaya Trail (GHT, Nepal)** — High-altitude acclimatization above 5,000 m, Dal Bhat refills, yak trains
6. **Shikoku 88 Temple Pilgrimage (Japan)** — Numbered mountain temples, 5:00 PM stamp-office race, *osettai* hospitality
7. **Kungsleden (Arctic Sweden)** — Midnight sun, STF wood-fired saunas (*bastu*), three-boat lake rule, reindeer herds

## Supported Devices & How to Install

ZERO DAY works in any modern browser on **Mac, Windows, iPhone, iPad, and Android** (touch, mouse, and keyboard shortcuts `1–3`, `Space`, `Enter`, `Arrow keys`, `Esc`). You can also install it as a standalone offline app:

- **Android (Chrome / Edge):** Tap **Install App** in the top bar, or open Chrome menu (**⋮**) → **Add to Home screen** → **Install**.
- **iPhone & iPad (Safari):** Tap the **Share** button (square with up arrow) → **Add to Home Screen** → **Add**.
- **Mac (Safari):** In the menu bar, choose **File → Add to Dock** → **Add**.
- **Mac & Windows (Chrome / Edge):** Click **Install App** in the top bar (or the install icon in the address bar) → **Install**.

Once installed, updates are picked up automatically whenever you open the app online—no reinstall needed.

## Privacy & Offline Behavior

- **100% Client-Side & Private:** No accounts, no backend server, no analytics, no cookies, and no tracking.
- **Local Storage Only:** Up to 4 auto-saved runs, your Trail Passport stamps, and local Shelter Register notes are saved exclusively in your browser's `localStorage` (under `zero-day:*` keys).
- **Offline-First:** After your first visit, the entire app (all 7 trails, cartographic maps, woodcut illustrations, and game engine) runs completely offline.

## Known Limitations & Network Requirements

- **Firewall / Allowlist Hosts:**
  - `mlenarz1983.github.io` — Required to load the app and check for automatic updates.
  - `fonts.googleapis.com` and `fonts.gstatic.com` — Optional for editorial web typography (*Fraunces*, *Source Serif 4*, *IBM Plex Mono*); if blocked or offline, the app falls back cleanly to crisp local serif and monospace fonts.
- **No External APIs or Hardware Permissions:** ZERO DAY does not use WebRTC, PeerJS, Bluetooth, GPS sensors, microphone, camera, or audio playback.
- **Static Hosting:** Hosted as a static site on GitHub Pages with portable relative (`./`) paths and isolated `zero-day-*` Service Worker caches so sibling apps on the same origin are never affected.

## Local Development & Build

```bash
npm install
npm run dev
npm run build
```

## License

MIT — see [LICENSE](./LICENSE).

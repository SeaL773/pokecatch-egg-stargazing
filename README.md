<div align="center">

<img src="https://pokecatch-online.app/assets/items/mystery-egg.png" width="88" alt="Mystery Egg">

# Egg Stargazing

**Know which eggs hatch shiny before they are even laid.**

A read-only daycare helper userscript for [Poke'Catch](https://pokecatch-online.app/).

**English** · [简体中文](README.zh-CN.md)

<br>

[![Install Egg Stargazing](https://img.shields.io/badge/Install-Egg%20Stargazing-f4c430?style=for-the-badge&logo=tampermonkey&logoColor=f4c430&labelColor=1c2030)](https://raw.githubusercontent.com/SeaL773/pokecatch-egg-stargazing/main/pokecatch-egg-stargazing.user.js)

![Tampermonkey](https://img.shields.io/badge/Tampermonkey-supported-45c4d9?style=flat-square)
![Violentmonkey](https://img.shields.io/badge/Violentmonkey-supported-45c4d9?style=flat-square)
![Save](https://img.shields.io/badge/save-read--only-8b7be8?style=flat-square)
[![License](https://img.shields.io/github/license/SeaL773/pokecatch-egg-stargazing?style=flat-square&color=6b7594)](LICENSE)

<br>

<img src="docs/panel-en.png" width="344" alt="Egg Stargazing panel: incubator, next egg, next shiny, and the next 60 eggs">

<sub>Demo daycare: Ditto and a shiny Charizard.</sub>

</div>

---

## Install

1. Get a userscript manager: [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
2. Click **[Install Egg Stargazing](https://raw.githubusercontent.com/SeaL773/pokecatch-egg-stargazing/main/pokecatch-egg-stargazing.user.js)** and confirm in the page your manager opens.
3. Open [Poke'Catch](https://pokecatch-online.app/) and **refresh after installing or updating**. The egg button appears in the bottom-right corner only after the build check passes.

Updates arrive automatically through your manager.

> [!TIP]
> On Chrome or Edge, if nothing happens after installing, open the extension's details page and turn on **Allow User Scripts**.

## What you see

| Section | Shows |
| --- | --- |
| **Incubator** | Every egg in the incubator: what hatches, its egg number, shiny or not, and time left. |
| **Next egg** | The next egg the daycare will lay, the Pokémon inside, and which parent lays it. |
| **Next shiny** | The next egg that hatches shiny with your current daycare, and how many eggs away it is. |
| **Next 60 eggs** | A grid of upcoming egg numbers, colored by shiny tier. A sparkle marks eggs that are shiny with your current setup. |

The floating egg button sparkles whenever an egg in the incubator will hatch shiny. Drag the panel by its header; switch between **EN** and **中** in the top bar.

## Shiny tiers

Each grid cell and the summary row below it use these colors:

| Tier | Roll below | Hatches shiny when |
| --- | :---: | --- |
| ![Sure](https://img.shields.io/badge/Sure-f4c430?style=flat-square) | 1/512 | Always, whatever the parents. |
| ![Berry](https://img.shields.io/badge/Berry-8b7be8?style=flat-square) | 1/256 | Ditto has eaten a Belue Berry. |
| ![Shiny parent](https://img.shields.io/badge/Shiny%20parent-45c4d9?style=flat-square) | 1/16 | The parent that lays it is shiny. A shiny Ditto does not count. |
| ![Both](https://img.shields.io/badge/Both-%20-45c4d9?style=flat-square&labelColor=8b7be8) | 1/8 | A shiny parent **and** a Belue Berry. |

The summary row lists the next three egg numbers in each tier, so you know how far ahead to plan.

## How it works

Poke'Catch does not roll eggs with `Math.random()`. Every egg gets a running number `k`, and its fate is a deterministic hash of your trainer ID and that number:

```text
roll   = hash(trainer | "egg" | k | 0)    shiny when roll < rate
parent = hash(trainer | "egg" | k | 1)    picks which daycare Pokémon lays egg k

rate   = 1/512                            base
       = 1/16                             the laying parent is shiny
       x 2                                while Ditto's Belue Berry charges last
```

Because the outcome depends only on who you are and which number the egg gets, the script replays the same hash locally and looks ahead. The species is the laying parent walked back to its earliest pre-evolution available in the regions you have unlocked, the same way the game does it.

**Planning tip:** Ditto never counts as the laying parent. Pair one shiny Pokémon with Ditto and that Pokémon lays every egg, so every *Shiny parent* number becomes a guaranteed shiny.

## Privacy

- **Read-only.** Reads your save from `localStorage` and never writes to it.
- **Own keys only.** Stores panel language, position, open state, and a cached name list under `eggq-*` keys.
- **No third parties.** Pokémon names come from the game's own language files on the same site. No analytics, no external requests.
- **Scoped.** `@grant none`, and it only runs on `pokecatch-online.app` and `pokecatch-online.pages.dev`.
- **Native browser functions unchanged.** Does not replace browser functions or alter the game's checks.

## Notes

- **Build guard (since v1.3.5).** At `document-start` in the top frame only, the script uses a `MutationObserver` to wait up to 3 minutes for the actual external main script to be inserted. If the game's own script preload list already names another main script or build, it stops right away. Pages without the game's boot script, such as the privacy page, are skipped silently. It enables only for verified game **v0.5.191**: `window.BUILD === 'aca998a5ea'` and `https://pokecatch-online.app/bundle/app.355cbfe644.js` (no query or `?r=aca998a5ea`). Until then, it creates no plugin globals, accesses no storage, and shows no UI.
- **Unknown means disabled.** An already-present main script (late injection), missing or mismatched build, unknown script URL, or timeout leaves the helper disabled: no button or panel, only a bilingual console warning explaining why. Refresh after installation; future game builds require a compatible script update, not a manual override. The guard makes no network requests and keeps no version cache.
- **Metadata check, not content verification.** The guard checks the build and script URL/hash metadata, not the executed response bytes cryptographically. Server-side changes that retain the same filename and `BUILD` cannot be detected.
- Predictions mirror the verified game's daycare rules. If the numbers do not match, please [open an issue](https://github.com/SeaL773/pokecatch-egg-stargazing/issues).
- Eggs laid by older game versions are checked with the rules they were laid under.
- After the build check passes, the button and panel mount inside the game's existing `#app`, not directly under `body` or `html` (since v1.3.4). If the game container is not ready, the script waits for it and stops observing once mounted.
- The game may record extensions or userscripts. This integration does not guarantee that the script will go unrecorded, and does not modify telemetry, clear prior records, or change save data.

## License

[MIT](LICENSE) © 2026 [SeaL773](https://github.com/SeaL773)

---

<div align="center">
<sub>Made by <a href="https://github.com/SeaL773">SeaL773</a>. Not affiliated with Poke'Catch, Nintendo, Game Freak, or The Pokémon Company.</sub>
</div>

> [!IMPORTANT]
> Egg Stargazing is now part of **PokeCatch Tools** (PokeCatch 工具箱, formerly Catch Compass / 按图索骥) as its Eggs tab: [repository](https://github.com/SeaL773/pokecatch-catch-compass) · [install](https://raw.githubusercontent.com/SeaL773/pokecatch-catch-compass/main/pokecatch-catch-compass.user.js). After installing it, uninstall Egg Stargazing. This repository stays for existing installs; when PokeCatch Tools runs on the page, Egg Stargazing stands down by itself.

<div align="center">

<img src="https://pokecatch-online.app/assets/items/mystery-egg.png" width="88" alt="Mystery Egg">

# Egg Stargazing

**See every egg's number, species, and shiny odds before it is laid.**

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
| **Incubator** | Every egg in the incubator: what hatches, its egg number, shiny status, and time left. |
| **Next egg** | The next egg the daycare will lay, the Pokémon inside, and which parent lays it. |
| **Next shiny** | The next egg the local shiny formula marks as shiny with your current daycare, and how many eggs away it is. |
| **Next 60 eggs** | A grid of upcoming egg numbers, colored by shiny tier. A sparkle marks eggs the formula makes shiny with your current setup. |
| **Server check** | Linked games only: how the server's shiny results for your hatched eggs compare with the local formula. |

The floating egg button sparkles only when an incubator egg's result is already settled as shiny: decided by the server, or rolled locally by an unlinked game. Drag the panel by its header; switch between **EN** and **中** in the top bar.

## Server-side hatching

Since game v0.5.192, a game linked to an account asks the server whether a numbered egg is shiny when it is opened. The script cannot know the server's rule in advance, so for a linked game it:

- shows a notice at the top of the panel and labels every shiny mark as a local-formula prediction (*Shiny?* / *Normal?*). These are not guaranteed;
- shows *Shiny* or *Normal* for an incubator egg only after the game has saved the server's answer for it;
- compares each Pokémon the server hatched with the local formula. The game keeps the egg number on a hatched Pokémon, so the comparison only needs your save; the script never opens eggs and never calls the game's cloud or account services;
- turns all shiny predictions off and lists the mismatches as soon as one server result disagrees with the formula.

A run of matches is evidence, not proof: the server can change its rule at any time. Shiny predictions are the informative ones; most eggs are normal under any plausible rule, so normal matches say little. Duplicates the game turns into candy never reach the save and are not compared. Unlinked games and local hatches still use the local formula; a *Local hatches* line shows that control group.

Game v0.5.1922 fixes two hatch-timing problems: a ready egg no longer waits on the cloud-save retry backoff after a short connection drop, and newly replenished eggs after a long absence take their normal four hours rather than appearing ready immediately. This does not make a linked game's shiny result predictable or remove the need for a server answer. The helper reads each egg's saved `laidAt` and `hatchAt` for its progress and countdown; “Ready” means the incubation time has elapsed, not that the server has authorized opening it.

## Shiny tiers

Each grid cell and the summary row below it use these colors. The tiers describe the local formula; for a linked game, see [Server-side hatching](#server-side-hatching).

| Tier | Roll below | Hatches shiny when |
| --- | :---: | --- |
| ![Sure](https://img.shields.io/badge/Sure-f4c430?style=flat-square) | 1/512 | Always, whatever the parents. |
| ![Berry](https://img.shields.io/badge/Berry-8b7be8?style=flat-square) | 1/256 | Ditto has eaten a Belue Berry. |
| ![Shiny parent](https://img.shields.io/badge/Shiny%20parent-45c4d9?style=flat-square) | 1/16 | The parent that lays it is shiny, including a second Ditto. The first Ditto does not count. |
| ![Both](https://img.shields.io/badge/Both-%20-45c4d9?style=flat-square&labelColor=8b7be8) | 1/8 | A shiny parent **and** a Belue Berry. |

The summary row lists the next three egg numbers in each tier, so you know how far ahead to plan.

## How it works

Poke'Catch does not roll eggs with `Math.random()`. Every egg gets a running number `k`, and the game's local formula is a deterministic hash of your trainer ID and that number:

```text
roll   = hash(trainer | "egg" | k | 0)    shiny when roll < rate
parent = hash(trainer | "egg" | k | 1)    picks which daycare Pokémon lays egg k

rate   = 1/512                            base
       = 1/16                             the laying parent is shiny
       x 2                                while Ditto's Belue Berry charges last
```

Because the outcome depends only on who you are and which number the egg gets, the script replays the same hash locally and looks ahead. The species is the laying parent walked back to its earliest pre-evolution available in the regions you have unlocked, the same way the game does it. The parent and species are still decided this way when an egg is laid; only the shiny result of a linked game moved to the server.

**Planning tip:** Since game v0.5.20, only the first Ditto in the saved daycare order is excluded from the laying parents. A second Ditto can lay Ditto eggs, and its shiny status counts toward the parent rate. With just one Ditto and one shiny Pokémon, that Pokémon still lays every egg, so every *Shiny parent* number is shiny under the local formula. Adding or reordering a second Ditto can change which parent the same egg number selects. For a linked game this remains a prediction, not a confirmed server result.

**Quest parents (game v0.5.21):** Spiritomb and Rotom can now lay eggs after their quest rewards are recorded in your save. Each appliance Rotom needs **both its own quest and the base Rotom quest**; its egg preserves the appliance form. Merely owning or seeing the Pokémon does not unlock breeding. An individual Pokémon's `noEgg` restriction still wins. These newly eligible parents can change the selected parent, species and shiny-parent rate for future egg numbers; eggs already laid keep their saved inputs.

## Server tool warning

The server can send a tool warning, kept in the save and shown as a red banner. On detecting either, Egg Stargazing immediately stops its timer, removes its normal UI and records `seal-pc-off`. Catch Compass reads the same key, so either script disables both. Only a static shared notice remains for a random 2–5 minute grace period; both scripts reuse its deadline. At that deadline the notice disappears and Catch Compass, if running, reloads unless its flag failed to persist or another game tab owns the game. No save polling or predictions continue while waiting. Browser timer throttling may postpone cleanup, not restart work. Later starts exit immediately while the flag exists. Random cleanup timing does not hide the script or prevent detection or penalties.

Neither script can uninstall itself; remove them in your userscript manager. Turning off does not undo a warning or a ban. The game's banner names the cause as an extension or tool connected to the game that overloads the server; what the server bases a warning on is not visible from the client.

## Privacy

- **Save is read-only.** Reads your save from `localStorage` and never writes to it.
- **Own keys only.** Stores panel language, position, open state, a cached name list, and the server check log under `eggq-*` keys. The log keeps one entry per server-hatched Pokémon, filed under your trainer (`since:id`) and the Pokémon's id: egg number, species, predicted and actual shiny, and when it was recorded. The comparison survives releasing or trading that Pokémon. The log holds at most 5,000 entries in total; other trainers' entries go first, then the oldest matches, so mismatches are kept longest. `seal-pc-off`, shared with Catch Compass, records a server tool warning; both scripts stay off while it exists. The script also reads the game's language setting (`pokecatch.lang`) to pick its own default.
- **Account keys: presence only.** To tell whether the game is linked, the script checks whether the game's `pokecatch-cloud-user` and Supabase session keys exist. It does not store, show, or send their values.
- **Untrusted input.** Save fields and stored entries are checked before they reach the panel: only numeric Pokédex ids become image paths and only numeric egg numbers are shown, so a crafted or imported save cannot inject markup or stall the panel.
- **Same site only.** Pokémon names come from the game's own language files. When the panel's language is not the one the game loaded, it downloads that file from the game's own list, and only from `pokecatch-online.app`. Sprites and icons are the game's own images. No analytics, no other hosts.
- **Scoped.** `@grant none`, and it only runs on `pokecatch-online.app` and `pokecatch-online.pages.dev`.
- **Native browser functions unchanged.** Does not replace browser functions or alter the game's checks.

## Notes

- **v1.6.1 same build, new main script.** The game now serves `app.d9070633e4.js` under the same `BUILD` `451b9f1a63`. Compared with `app.6cf4932077.js`, only its domain-lock code is re-obfuscated (new seeds and statement order); everything else is identical apart from renamed local variables. Both main scripts are accepted.
- **v1.6.0 merged into PokeCatch Tools.** When PokeCatch Tools runs on the page, Egg Stargazing shows nothing, starts no timer, writes no storage and logs one console line saying it can be uninstalled. The decision waits one task after the main script is inserted, so either install order works. Without PokeCatch Tools nothing changes.
- **v1.5.2 update for game v0.5.21.** The reviewed build is `451b9f1a63`, main `app.6cf4932077.js`. The game adds `PENSION.QUEST_EGG` exceptions for Spiritomb and Rotom, checking the parent's own quest and its base species quest in `adv.gifts`. Separately, `FORMS.eggOf` now preserves each appliance Rotom's form in its egg. The helper now mirrors both the quest eligibility and egg-form rules in future predictions. The first-Ditto rule, individual `noEgg`, Porygon-family restrictions, baby/family species mappings, open-region rules, deterministic egg hash, rates and berry charges remain unchanged. Server confirmation still uses `so`/`sg`/`sig`; hatched samples still use `ek`/`esp`/`ebx`/`es`/`esig`. The `#app` mount and `toolWarn`/`#tool-warn` shutdown sources are unchanged. Warnings still stop work immediately and retain only the shared static 2–5 minute notice. This is a client compatibility review, not proof of the server's shiny rule or protection from detection or penalties.
- **v1.5.1 shutdown grace period.** Work stops immediately on a warning; only a static shared notice remains during a random 2–5 minute wait before cleanup. No continued operation.
- **v1.5.0 server tool warning.** A server warning naming a tool, in the save or as the game's red banner, turns Egg Stargazing off for good, together with Catch Compass; see [Server tool warning](#server-tool-warning).
- **v1.4.3 security fixes.** A security review found that crafted save or storage values could reach the panel's markup, and that a huge egg counter could stall it. Ids and egg numbers are now validated, malformed save shapes are skipped, the check log has one total cap, language files are fetched only from the game's own origin, and storage errors no longer interrupt the panel.
- **Game checks reviewed for v0.5.21.** Every 5 seconds the game checks that its clock and timer functions are native and writes any failure into the save. It reports session statistics every 30 minutes, or with a cloud save at least 5 minutes after the last report; cloud requests carry their reason, and the server can send a warning that names a tool and sets a ban date. The script changes none of these. An isolated test on v0.5.21 recorded no integrity flag and no warning, but the server's criteria are not visible from the client, so this is no guarantee against detection or account penalties.
- **v1.4.2 update for game v0.5.20.** The December 1 announcement calls this release “New features.” Unlike v0.5.1922, it allows a second Ditto to act as a laying parent. The helper now excludes only the first Ditto in saved daycare order, so future species and shiny-parent predictions include the second one. Static comparison found the daycare configuration, hash, species mappings, shiny rates, server-result fields (`so`, `sg`, `sig`, `es`, `esig`), saved egg timestamps, and local save contract otherwise unchanged. Existing eggs still use their saved inputs; local predictions remain separate from server results. This review is not a guarantee against detection or account penalties.
- **Build guard (since v1.3.5).** At `document-start` in the top frame only, the script uses a `MutationObserver` to wait up to 3 minutes for the actual external main script to be inserted. If the game's own script preload list already names another main script or build, it stops right away. Pages without the game's boot script, such as the privacy page, are skipped silently. It enables only for verified game **v0.5.21**: `window.BUILD === '451b9f1a63'` and `https://pokecatch-online.app/bundle/app.6cf4932077.js` or `app.d9070633e4.js` (no query or `?r=451b9f1a63`). Until then, it creates no plugin globals, accesses no storage, and shows no UI.
- **Unknown means disabled.** An already-present main script (late injection), missing or mismatched build, unknown script URL, or timeout leaves the helper disabled: no button or panel, only a bilingual console warning explaining why. Refresh after installation; future game builds require a compatible script update, not a manual override. The guard makes no network requests and keeps no version cache.
- **Metadata check, not content verification.** The guard checks the build and script URL/hash metadata, not the executed response bytes cryptographically. Server-side changes that retain the same filename and `BUILD` cannot be detected.
- Predictions mirror the verified game's local daycare rules. If an unlinked game does not match them, please [open an issue](https://github.com/SeaL773/pokecatch-egg-stargazing/issues).
- Eggs laid by older game versions are checked with the rules they were laid under. Eggs whose result is already fixed in the save show that result.
- After the build check passes, the button and panel mount inside the game's existing `#app`, not directly under `body` or `html` (since v1.3.4). If the game container is not ready, the script waits for it and stops observing once mounted.
- The game may record extensions or userscripts. This integration does not guarantee that the script will go unrecorded, and does not modify telemetry, clear prior records, or change save data.

## License

[MIT](LICENSE) © 2026 [SeaL773](https://github.com/SeaL773)

---

<div align="center">
<sub>Made by <a href="https://github.com/SeaL773">SeaL773</a>. Not affiliated with Poke'Catch, Nintendo, Game Freak, or The Pokémon Company.</sub>
</div>

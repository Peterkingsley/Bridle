# Module 06 — Actual app evidence

Captured 19 November 2026 from the working Expo web app at 400 × 900, with a separate 320 × 700 check. Account responses and identities in these tests are intercepted fixtures, not live financial records. The explicit Home preview uses the separate compiled `after_buy` fixture and labels its totals Sample. Native device acceptance is not established by these browser screenshots.

| State | Evidence |
| --- | --- |
| Populated Home | [Dark](home-dark.png), [light](home-light.png) |
| Current Home menu | [Dark](menu-dark.png), [light](menu-light.png) |
| New account with server-confirmed zero | [Light](home-new-account.png) |
| Unknown account totals | [Unavailable](home-unavailable.png) |
| Failed first read | [Error and refresh](home-error.png) |
| First read in progress | [Loading](home-loading.png) |
| Failed refresh with prior summary | [Saved totals](home-stale.png) |
| Narrow phone | [320-pixel Home](home-320.png) |
| Explicit after-Buy design fixture | [Sample-labelled preview](home-explicit-preview.png) |

The [26 Home/navigation checks](browser-results.json) cover exact menu geometry/order, keyboard focus trap, dismissal, opener/return focus, destinations, themes and restart, account states, owner rejection, and KYC gating. The [three preview checks](preview-results.json) confirm the explicit Sample label and after-Buy XP. The [two picker checks](picker-results.json) confirm cryptocurrency selection in dark mode and fiat/buy-mode selection in light mode after the shared overlay changes.

The saved design reference has a 272 × 314 menu at x=24/y=106 on a 400-wide screen, with a 20-pixel title and 14-pixel rows. The ready Home retains the volume, Buy/Sell and calculator positions; its refresh utility follows the calculator. Empty/error/loading/unavailable states include explanatory status UI. See [the implementation checkpoint](../../home-navigation.md) and [full check report](../module-06-checks.json).

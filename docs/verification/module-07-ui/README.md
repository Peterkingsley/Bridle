# Module 07 — Working-app evidence

Captured 20 November 2026 from the working Expo web app. The committed images use deterministic intercepted calculator/account fixtures, including the reference-attribution example; they are not live financial records. The core card is 347 × 329 on a 400-wide Home. Utility and status regions follow the card. A separate 320-wide viewport verifies narrow layout. Native device acceptance is not established by browser screenshots.

| View | Dark | Light |
| --- | --- | --- |
| Calculator | [Dark](dark-calculator.png) | [Light](light-calculator.png) |
| Cryptocurrency selection | [Dark](dark-crypto.png) | [Light](light-crypto.png) |
| Local currency selection | [Dark](dark-currency.png) | [Light](light-currency.png) |
| Amount presets | [Dark](dark-amount.png) | [Light](light-amount.png) |

Operational examples: [stale](stale-full.png), [expired](expired-full.png), [empty catalog](empty-full.png), [error](error-full.png), [loading](loading-full.png), [source dates and attribution fixture](reference-attribution-fixture-full.png), [320-pixel card](narrow-calculator.png) and [narrow asset picker](narrow-crypto.png).

The [20 browser check groups](browser-results.json) include all 30 pairs in both Buy and Sell, preservation of ZAR across BTC → ETH, asset selection in You get/You send, editable/invalid/precise values, presets, both themes, all picker views, stale/expired/unavailable/empty/restricted data, retry, response rejection, Escape and return focus. No uncaught errors occurred. Console output records the pre-existing shared Icon DOM-property warning and intentional 503 fixtures.

The [actual-source HTTP check](live-results.json) exercised all 60 pair/side combinations against the real local reference service. The [separate real-API app check](live-ui-results.json) used no rate interception and verified source attribution/dates, changing fiat and six nonempty SVGs at their 24 × 24 picker slots. Only the session/account identity was a fixture in that app check. These summaries deliberately store no external market prices. Reference data remains non-executable. See [implementation and pending policies](../../rates-calculator.md).

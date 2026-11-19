# Module 06 — Home, menu and navigation

## Design and scope checkpoint — 19 November 2026

The approved desktop source is `work/module-05/Bridle-KYC-approved-2026-11-19.fig` in the parent task workspace, SHA-256 `ab76b4ac5ce4dfd1347ee0ecd7e1b8729ae0994fb1771fa26f700f5756e3f020`. Figma did not respond to the local inspection shortcuts in this module, so its most recent saved editable source was parsed and rendered locally without Figma MCP/API. Inspection is bounded to Home, its menus and notification-related frame names.

The source contains ten Home variants and six menus. Live Rates remain removed according to Peter's later instruction, overriding the older 06A prompt. The menu order is Profile, Bank Accounts, Transactions, Rewards and Light/Dark Mode. Normal menu geometry is 272 × 314 at x=24, y=106 in a 400-wide frame. Header text is Inter 20; rows Inter 14. Base Home uses 320 XP; after Buy/Sell 370 XP; new account 0 XP. These are design fixtures, not approved rewards calculations.

## Notification design gap

The source has notification preference variants (Trades on/off and Rewards on/off) and saved confirmations. It has no notification inbox for Home's bell. Module 06 connects the bell to an explicitly unavailable entry with safe return to Home. It does not implement or label the future 17B inbox proposal approved, invent notifications, or change notification preferences.

## Account data boundary

Home reads an authenticated, owner-scoped overview instead of substituting design balances for signed-in accounts. With no completed orders, zero total volume is known. With completed orders, USD valuation remains unavailable until the reporting-currency contract exists; quote amounts in different currencies must not be added or converted using sample calculator rates. Trader tier, XP, weekly growth and level remain unavailable until their authoritative read model is implemented. Explicit fixture previews remain separate and labelled.

`GET /v1/home` authenticates the owner and calls the database reader with the configured environment and session user ID. It rejects query parameters, does not accept client-selected owners and sends `Cache-Control: no-store`. The response contains `userId`, `dataMode: account`, `state`, nullable display summaries and `updatedAt`. A missing reader or failed query returns an error, not sample values. The normal reader checks completed orders scoped to both owner and environment. This module adds no migration or financial write path.

The mobile client checks the response owner, data mode, fields and timestamp. Loading shows dashes; failed initial reads offer Retry/Refresh. A failed refresh retains only the same owner's last successful snapshot and labels it Saved. Account changes and unmount abort requests; a different owner's snapshot cannot render. Home reads share the existing single-flight rotating-session renewal with `/v1/session`.

Home refreshes on entry, through pull-to-refresh on native, and through Refresh Home. In a ready populated account, the utility refresh button follows the calculator; it does not insert a status card between the volume and Buy/Sell row. Empty, loading and unavailable states have explicit messages. No current live account has an authoritative populated USD/rewards read model yet, so the populated visual tests use intercepted responses.

## Navigation and overlays

The menu and avatar reach Profile; both bank entries reach Bank Accounts; Transactions reaches its dedicated history destination; Rewards reaches `Rewards · Missions`. Profile's Rewards entry is also connected. Buy/Sell retain the server trade preflight and verification route. Destination screens outside this module remain honest unavailable shells until their own modules are implemented; no fake bank accounts, transaction history or missions are shown.

Menu geometry, order, typography and close control follow the saved design. The menu fits a 320-pixel viewport; controls retain at least a 44-pixel effective touch target. Close, outside press, Escape and native Modal request-close dismiss the overlay. Keyboard focus is trapped by React Native Web's Modal implementation and restored to the menu opener. Returning from a destination restores its Home trigger. Theme changes persist through navigation and restart using the existing `bridle.theme` key. Native hardware-back behavior is wired through Modal `onRequestClose` and the existing App back handler. See [React Native Modal](https://reactnative.dev/docs/0.85/modal); no device acceptance is claimed while the emulator is disconnected.

## Explicit design fixtures

Set `EXPO_PUBLIC_BRIDLE_PREVIEW=home` in a separate preview process, then optionally set `EXPO_PUBLIC_BRIDLE_HOME_FIXTURE` to `populated`, `after_buy`, `after_sell` or `new_account`. The flag is ignored outside explicit Home preview. The volume label says Sample; there is no fallback to these values on account reads. The fixture helper preserves the saved design's 320/370/0 XP values without awarding real points. After-trade fixtures are visual data; executing trades remains a later module.

The cryptocurrency and fiat selectors, buy/sell estimate modes and official coin artwork remain in the calculator. Calculator rates still say Estimate/Indicative and are not used to value account history. Live rates/provider wiring belongs to Module 07.

## Resume checkpoint

06A and 06B are implemented within their module boundary. No new provider credentials are required for the read/navigation work. Actual reporting-currency valuation and rewards summaries, the notification inbox, and full bank/trade/history/profile/rewards features remain in their respective modules. Smile ID and Apple readiness are unchanged. Next: Module 07, Rates and Calculator.

Validation: 36 API and 18 mobile tests passed in each isolated migrated mock and sandbox database, with no failures or skips. Thirty-one browser checks passed across Home/navigation, explicit preview and calculator pickers, with no uncaught errors. Lint, workspace TypeScript, API build and Android/iOS/web JavaScript exports passed. Exports used one worker after the first parallel build put pressure on PC memory. The temporary preview server is stopped; normal sandbox API and non-preview Metro are restored. No database migration or auth-session revocation was needed. The emulator was disconnected, so native back/screen-reader acceptance was not freshly tested. The existing shared Icon web warning and intentional 503 fixture resource errors are recorded separately. See [check report](verification/module-06-checks.json) and [screenshots](verification/module-06-ui/README.md).

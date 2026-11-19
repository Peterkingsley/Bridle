# Module 07 — Rates and calculator

## Checkpoint — 20 November 2026

07A and the independent 07B reference-data work are implemented. Home has editable decimal amounts, the existing crypto/fiat artwork and inline picker layouts, Buy/Sell modes, prototype amount presets, server-configured pair selection, source dates, and loading/empty/stale/expired/unavailable/retry states. An indicative estimate cannot create or accept an order. Executable liquidity integration remains blocked on verified partner contracts and access.

Peter requested a replacement for Greenstreet's calculator rates because partner documentation/access is not available. He also said a paid data plan is not affordable now. Local development therefore uses **CoinGecko's keyless public crypto endpoint plus Frankfurter's free blended fiat references**. Both were tested from this PC without an account, API key or payment. This replaces only the indicative calculator source; Greenstreet's planned executable liquidity and financial rails have not been replaced or certified ready.

## Source and UI

The existing editable desktop backup is `work/module-05/Bridle-KYC-approved-2026-11-19.fig` in the parent task workspace, SHA-256 `ab76b4ac5ce4dfd1347ee0ecd7e1b8729ae0994fb1771fa26f700f5756e3f020`. It was parsed/rendered locally without Figma MCP/API. The current calculator sets contain 720 variants per theme: six assets × five fiats × two modes × three presets × four views. Older 90-variant sets are not the implementation target. Eight representative calculator/crypto/fiat/amount variants were rendered with Inter and checked against the app. No fresh cloud synchronization or Figma edit is claimed.

The fixed calculator remains 347 × 329 on a 400-wide Home. Crypto selection is on You send for Sell and You get for Buy; fiat moves to the other field. Both modes retain a supported pair. The picker title, close control, option slots and example amounts follow the existing source. All six existing official SVG assets load in their 24 × 24 picker slots and 18 × 18 selected slots. Numeric input is editable, while Example amounts opens the existing preset view. The utility row, source attribution and operational status text below the card are runtime additions, not claims of newly approved Figma frames. Live Rates remain removed from Home.

Selectors render every configured compatible entry; they do not slice results to a fixed number. The server's mapped calculator catalog currently contains USDT/BTC/ETH/BNB/SOL/XRP and NGN/ZAR/KES/GHS/UGX. Reference mode enables only configured pairs whose two source observations validate and remain within their maximum age. This market-reference catalog is not a list of executable networks or legally activated countries. Adding a new mapped asset/currency requires its metadata, precision and artwork review; it must not be inferred from an upstream ticker symbol alone.

## API and provider boundary

- `GET /v1/rates/catalog` returns mode, ready/empty/unavailable state, assets, currencies and side-specific pairs.
- `GET /v1/rates/indicative?asset=BTC&fiat=ZAR&side=sell` returns `kind: indicative`, `tradable: false`, pair/side, nullable decimal-string prices, fresh/stale/unavailable/unsupported state, source observations and stale/expiry/refresh times.
- Both reads use no-store responses. They are public market data; no owner, amount, client price, quote ID or expiry parameter is accepted. POST to the indicative route does not create an order.
- Only the server calls fixed CoinGecko/Frankfurter origins. No key or provider credential reaches an Expo public variable. The optional Demo key uses the documented server header.
- The executable envelope is a separate `ExecutableQuoteContract` extending the existing immutable owner/environment-bound `Quote` with input/output units, network, issuance and eligibility. The core quote already carries ID/version, fees, spread and expiry. No executable quote issuance/acceptance endpoint is introduced here, and reference data cannot satisfy that type.

The public keyless endpoint is suitable for development testing, with shared rate limits and required attribution, not a production service commitment. See [CoinGecko's keyless documentation](https://docs.coingecko.com/docs/keyless-public-api), [simple-price schema](https://docs.coingecko.com/demo/reference/simple-price) and [API terms](https://www.coingecko.com/en/api_terms). The app displays Powered by CoinGecko at an effective font size of at least 10, with a link. A production licensing/usage decision is still required. No commercial plan was purchased or account created.

[Frankfurter](https://frankfurter.dev/) returns blended reference rates and explicitly distinguishes them from live trading quotes. The current USD query was checked for all five fiats. Its observation date remains visible even when crypto was updated more recently. No bank/P2P rate, local USDT premium or executable coverage is inferred from that reference.

## Provisional indicative policy — pending product approval

These conservative development choices are implemented for informational estimates, not approved executable pricing:

| Item | Current behavior |
| --- | --- |
| Prices | Exact decimal strings and BigInt arithmetic. Reference crypto/USD × fiat/USD rate, with no binary floating-point money arithmetic or premature price rounding. Provider JSON numbers are normalized to their supplied decimal representation; precision cannot exceed the source. |
| Buy versus Sell | Sample mode preserves the old prototype spread. Reference mode uses the same market reference for both; actual fee/spread is unknown and excluded. No invented bid/ask difference. |
| Receive rounding | Truncate to the configured display scale, never round the estimate up. Fiat uses two decimals except UGX at zero; token calculator display scales are eight except XRP at six. These are not chain-unit or trade precision approvals. |
| Input | Plain non-negative decimals; zero/empty handled explicitly. Reject negatives, grouped/exponential/non-finite values and excess selected-unit precision. Limit input to 30 whole digits and 18 fractional digits; these are parsing bounds, not trade limits. |
| Refresh/cache | Demand-driven server cache shared across pairs, single-flight refresh, minimum five minutes between source attempts including failures. Entry, manual refresh and foreground resume request data; the clock ages results locally without scheduled upstream polling. Cache is in memory and disappears on restart. |
| Stale | Crypto older than 10 minutes or fiat older than 36 hours is labelled stale. An upstream error retains a still-valid cached snapshot only as stale. There is no fallback to sample rates. |
| Expired | Crypto older than one hour or fiat older than seven days yields no price/estimate. Client clock aging also removes expired outputs without a network request. |

A provider snapshot missing a selected asset/currency does not enable that pair, substitute zero, assume USDT equals one USD, or silently reuse a different asset's price. The mobile client checks kind, tradability, mode, pair, side, prices and time ordering; delayed requests are aborted and mismatched responses rejected. Network failure removes the estimate until retry. Existing Home account-volume valuation is unchanged and remains unavailable where its authoritative reporting contract is missing.

## Run and verify

Default `BRIDLE_RATES_MODE=unavailable` fails closed. Use `mock` for clearly labelled prototype fixtures, or `reference` for local keyless source reads. The normal local sandbox API is configured privately in reference mode. `BRIDLE_RATE_PAIRS` optionally contains comma-separated `ASSET:FIAT:side` entries; an explicit empty value disables every pair. Leaving it unset enables all mapped reference combinations. Optional `COINGECKO_DEMO_API_KEY` is server-only. See the API environment example. The current web review is `http://localhost:8081`, with `BRIDLE_WEB_ORIGIN` set to that exact origin; an old 8083 setting was corrected. Use the matching localhost origin for cookie/CORS behavior, not an unconfigured IP-address origin.

Validation on 20 November 2026: 43 API and 21 mobile tests passed in each isolated migrated mock and sandbox database, no failures/skips. Twenty browser check groups passed, including every one of the 60 pair/side combinations, both themes, all picker types, 320-pixel layout, invalid/precise input, stale/expiry, mismatched response, empty/restricted catalogs, retry and focus. A separate working-app check used the actual reference API and verified source dates and six loaded coin assets. A direct actual-source check passed all 60 side combinations, with non-tradable responses. No market-price snapshot is persisted in the live-check evidence.

Lint, workspace TypeScript, API build and Android/iOS/web JavaScript exports passed; no new migration or dependency is needed. The existing shared Icon web DOM-property warning and intentional 503 fixture resource errors are recorded, separately from uncaught page errors (none). Native device Back, keyboard and screen-reader acceptance are pending; JavaScript exports are not a signed native installation. The existing sandbox API and normal non-preview Metro remain running.

## Resume

Next is Module 08, Bank Accounts and Account Verification. Independent Module 07 work is complete. Pending: product approval of the provisional display/rounding/refresh policy, production market-data licensing/service plan, and the executable provider's supported country/asset/network/fiat catalog, fee/spread rules, precision, limits, expiry and secure sandbox access. Those executable contracts belong at the 09B/11B quote checkpoints; the founder still needs a provider decision if Greenstreet is also to be replaced for actual trading. Smile ID and Apple dependencies are unchanged.

# Bridle design map

## Transaction-success design — 26 November 2026

All 44 current Buy/Sell success screens now use the original compact confirmation layout with the confirmed amount, crypto quantity, network/date summary, completion timeline and View Details/Done actions. The full receipt stays available behind View Details. Waiting-screen links were repaired. [Current success preview](design/received-amount-ui/success-reference.png), [saved-source checks](design/success-saved-source-verification.json) and [design handoff](design/received-amount-flows.md). The editable backup is verified locally; cloud sync is unverified. App/backend are unchanged.

## Buy/Sell received-amount redesign — 22 November 2026

The Figma desktop design now separates token, network and destination/account actions and removes trade-amount entry. Buy detects fiat received; Sell detects crypto received. Both themes, Home links, original entry IDs, receipt states and exceptions were updated. The editable local backup was saved and independently parsed; cloud synchronization remains unverified. The [design checkpoint](design/received-amount-flows.md), [PNG galleries](design/received-amount-ui/README.md), [native checks](design/received-amount-verification.json) and [saved-source check](design/received-amount-saved-source.json) record the exact scope and prototype limitations. Access Bank / NGN is the basic interactive sample route; other bank choices remain visual states.

This is a design-only revision. App/backend remain at Module 11 fixed-amount fixtures. Implement the revised receipt/intent contract before continuing the old Module 12 prompt unchanged; rate/fee timing and execution policies still require approval. Earlier checkpoints below record the prior implementation.

Waiting-screen follow-up, 23 November: the [current preview](design/received-amount-ui/waiting-reference.png) uses the original conversion illustration and centered status with no amount, applied to all 44 current paths. The editable visual backup is verified. The payment-details footer links were repaired and structurally verified on 26 November; see the handoff for saved sources and checks.

## Module 07 calculator — 20 November 2026

The saved editable source was parsed/rendered locally without Figma MCP/API. The current calculator sets have 720 variants per theme; eight representative views are recorded in [the bounded source summary](design/module-07-source.json). The fixed 347 × 329 calculator and its inline crypto/fiat/amount picker layouts reuse current Inter typography, theme tokens and official coin artwork. Buy/Sell moves the crypto picker between You get and You send while preserving supported pairs. Editable amount input supplements the prototype preset view. Source attribution, refresh/examples utilities and runtime loading/error/stale/expired messages are additions below the fixed card; they are not described as existing Figma states. See [rates implementation](rates-calculator.md) and [app evidence](verification/module-07-ui/README.md).

## Module 06 Home/menu implementation — 19 November 2026

The latest saved editable desktop source was read and rendered locally without Figma MCP/API. The bounded [source inspection](design/module-06-source.json) records ten Home variants, six menu overlays, their current prototype destinations and notification preference frame names. Desktop inspection shortcuts were unresponsive during this module, so no new cloud synchronization or desktop design edit is claimed. The source hash matches the approved KYC backup below.

The app preserves Home's existing assets and Live Rates removal. Its menu now matches the 272 × 314 source geometry, 20-pixel Bridle title, 14-pixel rows, 30-pixel close circle and row order. Rewards routes to Missions in the current theme; avatar, bank, transactions, trade and notification entries are connected to their module boundaries. Populated account totals are server data when available; explicit design previews label samples and preserve the original 320/370/0 XP fixtures. Runtime account reads never substitute those samples. New loading/empty/error/unavailable/status views are runtime extensions; the notification inbox is a documented design gap, while preference screens already exist. See [Home/navigation](home-navigation.md) and [actual UI evidence](verification/module-06-ui/README.md).

## Module 05 verification entry — 19 November 2026

The current dark/light verification entry (`47:58054`, `47:58527`) was inspected in the open desktop file through the existing read-only local plugin. Its title, introduction, preparation card and Back to Home action are implemented in `kyc/VerificationFlow.tsx`. The ID artwork uses the original `auth-onboarding.js` path and colors from the actual entry layers. No Figma MCP or generated artwork was used. The signup identity popup remains in place.

Peter approved the seven lifecycle status panels in both themes on 19 November 2026, including “Verification pending” and its revised message. Fourteen editable 400 × 1020 status screens are now in the desktop Figma section “Module 05 · Approved KYC status screens · 19 Nov 2026.” They reuse the original preparation frames, status-bar instances and artwork, with local status variants and button instances. They are editable layers, not screenshot fills. Inter body/title text is 15, badge/button text 13, body line height 22 and title 18, matching the app tokens. The desktop validation checks all fourteen states, pending wording, editable text, component/instance structure and fonts; pending dark/light renders were visually checked after typography alignment. The [construction script](design/kyc-approved-status.js) and [inspection script](design/kyc-approved-inspection.js) preserve the local workflow; they are not remote Figma MCP calls.

The updated local source is `work/module-05/Bridle-KYC-approved-2026-11-19.fig` in the parent task workspace, saved through Figma's Save local copy command. SHA-256: `AB76B4AC5CE4DFD1347EE0ECD7E1B8729AE0994FB1771FA26F700F5756E3F020`. Desktop edits and this backup are verified; cloud synchronization is not asserted. Original preparation frames remain in place.

Smile ID's account and final privacy/product details are still pending, so no country/document choices, final consent form or native capture screens are enabled. Normal runtime shows unavailable; explicit fixtures cover the remaining states. The app includes the approved pending wording and server-driven attempt-limit hints. Both themes and a 320-pixel viewport were checked in browser fixtures. See [the KYC handoff](kyc.md), [approval record](verification/module-05-approvals.json) and [new checks](verification/module-05-approved-checks.json) for the exact implementation and integration boundaries.

## Home without Live Rates — 19 November 2026

Peter requested removing all Live Rates from Home to give the volume card more space. The open Figma desktop file was updated first, using the local development plugin on his PC, without Figma MCP or a remote Figma API. All ten Home variants now have no visible Live Rates heading or coin rail, including dark/light, after purchase/sale, new account and identity-prompt variants. The former rate layers remain hidden and editable in the source.

The volume stack is now 198 units high, with a 154-unit front surface, retaining its original notched geometry and gradients. The bank button and level label move up 44 units. The six standard Home variants have 703-unit content, an 80-unit Buy/Sell row at y=276 and the calculator at y=374 within the content container. The four new-account/identity-prompt variants retain their existing verification content and calculator at y=456. The Light Home weekly-growth badge was also aligned to the dark design at x=242, y=47 within the front surface.

The app mirrors this shorter card in both themes. Complete KYC remains in the footer for unverified accounts and opens the identity entry screen. The calculator still supports both cryptocurrency and fiat selectors, plus buy/sell modes. Account values remain dynamic. The original front-surface layers were re-exported at approximately 3×; no generated artwork was introduced.

The updated desktop file is saved at `work/home-no-live-rates/Bridle-no-live-rates-2026-11-19.fig` in the parent task workspace. Figma displayed a reconnect notice, so cloud synchronization is not verified. Source SHA-256: `f4c81c4129cd613a6ca879f13b41380b050fd73999c7ad4307104e5f5d8ad238`. The [ten-screen verification](design/home-no-live-rates-verification.json) records the new measurements and zero visible rate layers; [Home measurements](design/home-measurements.json) now use this source.

Validation: lint, mobile TypeScript and diff whitespace checks passed. Eleven browser checks passed for rate removal, desktop shortcut geometry, calculator controls, navigation, themes and the 320-pixel viewport, with no uncaught page errors. A separate intercepted unverified-account fixture checks the retained KYC button and identity navigation; these browser fixtures do not establish provider readiness. The native emulator was not rerun for this change. Evidence is saved under `work/home-no-live-rates`. The existing shared Icon DOM-prop warning and unavailable preview session endpoint are outside this visual change.

The desktop reference checkpoint below records the earlier layout before rate removal.

## Desktop reference checkpoint — 19 November 2026

At Peter's request, the current open Bridle Figma desktop file was inspected on his PC and saved through Figma's **Save local copy** command. No Figma MCP connector or remote Figma API was used for this checkpoint. The exported source is `work/design-fidelity/Bridle-desktop-2026-11-19.fig` in the parent task workspace. Its 84,493 layer records were indexed locally, including 1,250 top-level frames and states across authentication, security, settings, support, trading, banks, rewards and calculators. This is a complete structural index, not a claim that every frame has received a manual visual review.

The checked-in [screen inventory](design/desktop-screen-inventory.json) preserves screen names, node IDs, dimensions and sections for future modules. [Home measurements](design/home-measurements.json) preserve the actual desktop layer values. Use these current desktop sources when the cloud connector is unavailable; do not substitute a remembered layout.

Home was visually compared with the open desktop canvas, its locally rendered design and Peter's Home.png. Its content is 347 × 747 within a 400 × 820 frame: 42-unit header, 18-unit gaps, 242-unit volume stack, 80-unit Buy/Sell row and 329-unit calculator. The implementation now uses those section measurements and relative positions, scaled uniformly to the phone width. Shorter screens scroll rather than stretch the cards. Android font padding is removed only for the Home labels, keeping their measured baselines. Other screens' typography is unchanged.

The notched gradient backgrounds are original design-layer exports at approximately 3× under `apps/mobile/assets/home`, with matching dark/light assets; the screen itself remains interactive native UI. Official coin artwork remains in `CoinMark`. No generated artwork or full-screen image is used as the Home implementation. The oversized inline verification card was removed; the signup identity popup remains, and Profile retains an entry to verification. Peter then requested a visible Complete KYC button on Home: unverified accounts show a compact button beside the level label inside the existing volume-card footer, without shifting the original sections. It opens the existing identity route; the KYC provider flow belongs to Module 05. Real account initials, zero starting volume/XP and the unverified account state are preserved rather than replaced by the prototype's sample account.

Validation: lint, mobile TypeScript checking and diff whitespace checks passed. Native Android screenshots verified Home's proportions and the Complete KYC button's navigation to the identity entry screen. Ten browser checks passed for exact 400-pixel shortcut geometry, cryptocurrency/fiat selection, decimal amount editing, buy/sell modes, restoring the USDT estimate, Transactions/Rewards navigation, both themes and a 320-pixel viewport. No uncaught browser page errors occurred. Screenshots and the check report are in `work/design-fidelity`. The emulator disconnected before the final native picker check, so those interaction checks are browser evidence. The existing shared web Icon warning about the `accessible` DOM prop is unchanged; the isolated fixture preview's origin is not a newly approved backend CORS origin. This visual checkpoint does not change provider readiness or certify KYC completion.

Desktop source SHA-256: `8d2c26547af3bf7e5c116f36a465d368b1f13ca7f2b0ee20a643ed4f285ddea2`.

The remaining sections below describe earlier implementation checkpoints.

[Approved Figma design](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange). The latest editable baseline is `Bridle - Home Menu Rewards.fig`. Modules 01 and 02 used the editable desktop design and construction sources while the cloud connector was rate-limited. Module 03 inspected the current cloud frames and screenshots and exported their original SVG icons.

Module 04's cloud reads reached the Figma Starter plan limit. Login and recovery use the saved account-access layers and original `auth-onboarding.js`/`auth-errors.js` construction sources, with existing components and the original Google/Apple marks. The white Apple mark was restored from those original source assets. Browser screenshots of both themes were reviewed; a fresh cloud comparison remains unavailable.

| Figma reference | Code |
| --- | --- |
| [Home](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=2-4), [Home · Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=2-2650) | `Home.tsx`, `CalculatorPreview.tsx`, `theme.tsx` |
| [Home menu](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=16-110183), [Home menu · Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=16-110663) | `Home.tsx`, `ui/overlay.tsx`, `ui/core.tsx` |
| [Buy Crypto · Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=5-43301) | `AmountField`, `PickerButton`, `Button`, `Surface` |
| [Buy · Bank transfer details](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=9-92934) | `ui/SwipeConfirm.tsx` |
| [Welcome, Buy and sell](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-57524), [Live rates](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-57547), [Track trades](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-57570) | `onboarding/Welcome.tsx`, `onboarding/WelcomeArt.tsx` |
| [Welcome, Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-58077), [Sign up](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-57593), [Log in](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-57616) | `onboarding/Welcome.tsx`, `onboarding/AccessEntry.tsx` |
| [Verify email, Dark](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-59422), [Verify email, Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-59525) | `auth/SignupFlow.tsx` |
| [New-account identity prompt, Dark](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-57904), [New-account identity prompt, Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-58377) | `Home.tsx`, `ui/overlay.tsx` |
| [Log in, Dark](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-57616), [Log in, Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=47-58137), saved Password recovery construction source | `auth/AccessFlow.tsx`, `auth/AuthPage.tsx`, `onboarding/AccessEntry.tsx` |

Inter is shared by both themes. Theme tokens keep the design’s lime accent and palette separate from component logic. The shell uses flexible heights and safe areas and gives the swipe confirmation an alternate button. The Home example uses sample quotes only.

Module 02 uses the latest local backup's welcome layers and source construction scripts. The welcome artwork is composed as native UI using the original coin files, with a single accessible description for each preview. The launch player adapts the existing seven-scene promotional sequence to a phone layout and supports Play, Pause, Replay and Open App. Its timing is 3.5 seconds per scene. Google and Apple entry marks are the same original files used in the Figma account-access screens.

Coin artwork is stored locally under `apps/mobile/assets/coins` and mounted by `CoinMark.tsx` in onboarding artwork and crypto selectors.

The received-amount redesign is implemented in `received/ReceivedTradeFlow.tsx` with shared native controls and both themes. Original waiting illustrations were exported through the desktop Figma development plugin, without Figma MCP/API. The [art manifest](design/received-app-art.json) records their source IDs and geometry. Original compact success badges, receipt and network glyphs are reused. Screens remain functional UI, rather than full-screen image replacements. The header theme target is moved below the OS status area for safe-area access. New received-intent history uses the existing app card/text primitives; it is a bounded receipt-access extension, not a claim that the full original Transaction History design/module has been implemented. See [implementation and limits](received-amount-trades.md).

| Coin | Original source |
| --- | --- |
| BTC | [Bitcoin Design](https://bitcoin.design/assets/images/guide/getting-started/visual-language/bitcoin-symbol.svg) |
| ETH | [Ethereum](https://ethereum.org/images/assets/svgs/eth-diamond-purple.svg) |
| USDT | [Tether](https://tether.io/wp-content/uploads/tether-io_logos/tether_USDt_token_COLOR_v1_v2_SVG/tether_USDt_token_v2%403x.svg) |
| BNB | [BNB Chain](https://www.bnbchain.org/images/brand-guidelines/svg/BNB%20Chain_Symbol_Yellow.svg) |
| SOL | [Solana Foundation](https://raw.githubusercontent.com/solana-foundation/solana-com/main/apps/accelerate/public/images/solana-mark-gradient.svg) |
| XRP | [XRPL](https://xrpl.org/assets/xrp-mark.d3379146e59cbf34668fbc57f781444eac58055a04baa33b05cc67cd30061303.bd78a268.svg) |

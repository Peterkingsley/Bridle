# Buy and Sell received-amount design checkpoint

22 November 2026. Peter requested Figma first and confirmed: Buy detects fiat received; Sell detects crypto received. Each screen has one main action, with no trade-amount entry. The supplied [Arena reference](https://01a19e6d-3fcc-7fd6-beb6-425fcc2e1418.arena.site/) informed the separate token/network/address steps, while Bridle keeps its existing Inter typography, official token artwork, lime accent and both themes.

## Current design

Waiting-screen revision: Peter supplied the original conversion-status screenshot and requested that visual for both waiting screens, without an amount. The current design reuses the original editable conversion illustration (`9:93737` dark and `9:93089` light), centered waiting status and small payment-details return text. All 44 current waiting frames now have no amount value, amount label or summary card. Buy shows bank → coin → selected crypto; Sell shows selected crypto → coin → bank. The [waiting preview](received-amount-ui/waiting-reference.png) supersedes the earlier gallery's waiting layout. This is a design-only change; it does not change when payment is confirmed or processing begins.

The revised editable backup is `C:/Users/peter/Documents/Codex/2026-11-09/i/work/trade-received-redesign/Bridle-waiting-reference-2026-11-22.fig`, SHA-256 `141ce7adc28f52cc7676d84a841d499828b08172ffb41b8b211db94a43ec8227`. Independent parsing confirms all 44 waiting screens contain the artwork/status and no amount. The [native revision record](waiting-reference-verification.json) and [saved-source check](waiting-saved-source-verification.json) retain the results. The saved-source check found the new payment-details text had no prototype reaction. A bounded repair was attempted, but the desktop canvas stopped responding to web controls before a further save could be verified; this footer interaction remains pending. The visual design is saved; do not treat the new footer as verified functional navigation. Cloud sync remains unverified. App/backend code is unchanged.

- Buy: token → network → receiving wallet → destination tag when needed → payment account → review setup → bank-transfer instructions → waiting → detected/unconfirmed → processing confirmed funds → crypto-delivery receipt.
- Sell: token → network → payout account → review setup → deposit instructions → waiting → detected/unconfirmed → processing confirmed funds → fiat-payout receipt.
- Six assets: USDT, BTC, ETH, BNB, SOL and XRP. There are 11 designed asset/network combinations for each side/theme, totaling 44 paths. Lightning remains visibly unavailable pending invoice requirements.
- Delayed receipt, below-limit, expired details, wrong asset/network and unknown-delivery states are included. Detection is explicitly separate from confirmation and final delivery.

The native desktop edit created 398 screen states, including 384 frames in four CURRENT sections and supporting/exception states. Twenty Home shortcuts now target the new entries. Four original entry IDs were updated in place, with their previous layouts copied into an archive. Other earlier amount-based frames remain for comparison; they are not the current flow.

| Entry | Dark | Light |
| --- | --- | --- |
| Buy | `211:126594` | `211:148101` |
| Sell | `211:138669` | `211:159312` |

The previous entry IDs `2:812`, `2:1467`, `5:43301` and `5:45573` now display token selection. Shared components and notes, supporting states, exceptions, review galleries and an archive are present in the same file.

## Prototype scope and validation

Native Figma editing used the existing local development plugin on Peter's PC, without Figma MCP or a remote Figma API. Figma's current plan rejected reactions containing multiple actions. The repaired prototype therefore uses basic single-action links: **Access Bank / NGN is the interactive sample bank path**. GTBank and Wise/USD are visible design states, not interactive branches. Add-bank and clipboard feedback are demonstrations, not real bank verification or clipboard/device acceptance.

The native [verification record](received-amount-verification.json) reports no amount-entry matches or broken prototype destinations in the new flows. The four exported review galleries were visually inspected. The [saved-source check](received-amount-saved-source.json) independently parses the local file and confirms all four CURRENT sections, entry IDs, archive and no amount-entry wording matches. These checks do not establish end-to-end prototype playback, accessibility, native app or provider acceptance.

All accounts, addresses, amounts, rates and timings are samples. Sell uses deliberately nonfunctional `DEMO-<ASSET>-<NETWORK>-BRIDLE-DEPOSIT` strings. Prototype timers simulate events only; they never prove receipt. No provider calls or real funds movement occurred.

## Saved source

The full editable file was saved through Figma's Save local copy command, after its contents finished downloading:

`C:/Users/peter/Documents/Codex/2026-11-09/i/work/trade-received-redesign/Bridle-received-amount-2026-11-22.fig`

SHA-256: `3969eecf9c89fad8f2cbcd98d8afa2ca30318eea949b2b8a48b453c58bcacad7`. Size: 2,151,942 bytes; parsed layer records: 98,207. Figma displayed unsynced changes; **cloud synchronization is unverified**. Keep this backup before closing/reloading the desktop file. The previous local baseline is retained unchanged. [PNG review galleries](received-amount-ui/README.md) are checked in; authoring scripts and the editable backup remain in the parent task workspace.

## Development handoff

App and backend code remain at Module 11 implementation commit `59cb3fd1adfa9a1fd7f89b889aea13669eafc5c0`. The existing Modules 09–11 still use fixed-amount fixture drafts/quotes. Normal financial providers remain unavailable; existing KYC, bank and environment restrictions remain. Metro and API were stopped to free RAM for Figma; code and configuration were unchanged.

**Next: implement this revised contract across Buy/Sell before continuing the old Module 12 prompt unchanged.** Hiding amount input alone is insufficient. A server-owned funding/deposit intent must accept authenticated provider receipt events, derive immutable received amounts and applied terms, and execute conversion/delivery once. Preserve ownership, amount precision, environment isolation, event authentication, finality, idempotency, durable events and reconciliation. A client report, swipe or timer cannot advance financial truth.

The screens propose receipt-time pricing and automatic processing after confirmed receipt. Peter approved amount detection, not final commercial terms. Before provider activation, agree the supported country/pair catalog, limits, rate/fee timing and consent, quote execution/slippage, partial/multiple/late receipts, network confirmations/reorgs, wrong-network recovery, refunds, expiry and operational review/escalation. Provider accounts, legal/compliance approval and real device acceptance remain separate dependencies. Review new copy and exception behavior before coding them as approved production policy.

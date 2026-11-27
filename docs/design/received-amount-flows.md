# Buy and Sell received-amount design checkpoint

22 November 2026. Peter requested Figma first and confirmed: Buy detects fiat received; Sell detects crypto received. Each screen has one main action, with no trade-amount entry. The supplied [Arena reference](https://01a19e6d-3fcc-7fd6-beb6-425fcc2e1418.arena.site/) informed the separate token/network/address steps, while Bridle keeps its existing Inter typography, official token artwork, lime accent and both themes.

## Current design

Waiting-screen revision: Peter supplied the original conversion-status screenshot and requested that visual for both waiting screens, without an amount. The current design reuses the original editable conversion illustration (`9:93737` dark and `9:93089` light), centered waiting status and small payment-details return text. All 44 current waiting frames now have no amount value, amount label or summary card. Buy shows bank → coin → selected crypto; Sell shows selected crypto → coin → bank. The [waiting preview](received-amount-ui/waiting-reference.png) supersedes the earlier gallery's waiting layout. This is a design-only change; it does not change when payment is confirmed or processing begins.

The waiting-only backup is `C:/Users/peter/Documents/Codex/2026-11-09/i/work/trade-received-redesign/Bridle-waiting-reference-2026-11-22.fig`, SHA-256 `141ce7adc28f52cc7676d84a841d499828b08172ffb41b8b211db94a43ec8227`. It preserves the initial visual revision and earlier missing footer-link checkpoint. The success revision below supersedes that checkpoint and repairs the waiting links.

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

**Implemented checkpoint, 27 November 2026:** the app now uses the received-amount flow below with signed simulated receipt/delivery events, durable owner-scoped intents, waiting/success screens in both themes and reopened receipts. See [current implementation](../received-amount-trades.md) and [verification](../verification/received-amount-ui/README.md). The following fixed-amount handoff describes the prior baseline; its provider-policy dependencies remain outstanding.

App and backend code remain at Module 11 implementation commit `59cb3fd1adfa9a1fd7f89b889aea13669eafc5c0`. The existing Modules 09–11 still use fixed-amount fixture drafts/quotes. Normal financial providers remain unavailable; existing KYC, bank and environment restrictions remain. Metro and API were stopped to free RAM for Figma; code and configuration were unchanged.

**Next: implement this revised contract across Buy/Sell before continuing the old Module 12 prompt unchanged.** Hiding amount input alone is insufficient. A server-owned funding/deposit intent must accept authenticated provider receipt events, derive immutable received amounts and applied terms, and execute conversion/delivery once. Preserve ownership, amount precision, environment isolation, event authentication, finality, idempotency, durable events and reconciliation. A client report, swipe or timer cannot advance financial truth.

The screens propose receipt-time pricing and automatic processing after confirmed receipt. Peter approved amount detection, not final commercial terms. Before provider activation, agree the supported country/pair catalog, limits, rate/fee timing and consent, quote execution/slippage, partial/multiple/late receipts, network confirmations/reorgs, wrong-network recovery, refunds, expiry and operational review/escalation. Provider accounts, legal/compliance approval and real device acceptance remain separate dependencies. Review new copy and exception behavior before coding them as approved production policy.


## Transaction-success revision — 26 November 2026

Peter requested the original compact success layout, with an amount visible after confirmation. All 44 current Buy/Sell success frames now reuse `Success · Compact confirmation` from the original dark `5:35890` and light `5:38388` frames: celebration badge, centered “Transaction Successful!” heading, confirmation copy, amount/crypto/network/date summary, three completed stages, and View Details/Done buttons. The stable current success IDs are preserved, so incoming completion links retain their destinations. Both themes and the existing review-gallery copies were updated. [Current PNG preview](received-amount-ui/success-reference.png).

Buy prominently shows the confirmed fiat received and the crypto bought. Sell shows the confirmed fiat paid and the crypto sold. These are fixture values from each existing path's receipt, not estimates, fixed user-input amounts, provider data or real settlement. The timestamp is a sample. “Success” represents confirmed delivery/payout; mere detection of funds is insufficient.

View Details opens a separate retained full receipt for each of the 44 paths, preserving rate, fee, beneficiary/network and reference information. Done returns to Home. The waiting-screen payment-details links were repaired on all 44 current waiting frames and eight review copies. Waiting screens still show no amount.

The full editable source was saved through Figma's Save local copy command at `C:/Users/peter/Documents/Codex/2026-11-09/i/work/trade-received-redesign/Bridle-success-reference-2026-11-26.fig`. SHA-256: `c6424cfddc34cf570a07a28efea6b6486f04de8874d5d6df3871891ab3c2c6fc`; size: 2,191,604 bytes. The [native update record](success-reference-verification.json) and [independent saved-source verification](success-saved-source-verification.json) confirm all 44 success amounts/titles/timelines, their receipt and Home destinations, and all 44 waiting links with no waiting amount. Both-theme PNGs were visually inspected. This is structural/prototype-link validation, not a claim of full prototype playback, app/device acceptance or real transaction verification. Cloud synchronization remains unverified. App/backend code is unchanged.

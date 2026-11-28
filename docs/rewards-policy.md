# Bridle rewards policy — sandbox v1

**Effective:** 28 November 2026  
**Status:** founder-approved sandbox policy; no monetary value or redemption  
**Policy owner:** Rewards Operations Lead  
**Control partners:** Compliance Lead approves suspensions, reversals and manual corrections; Engineering may operate the service but cannot change policy or make an award.

## Scope and guardrails

Bridle rewards are XP and visual achievements only. They are not cash, crypto, a discount, a fee waiver, a transferable asset, or a promise of future value. A user cannot withdraw, sell, transfer, pledge or redeem XP. Programme rules can be replaced before production after legal, tax, commercial and fraud review.

Awards are created only from authenticated, final domain events. Opening a screen, tapping a button, creating a draft, quoting, or submitting an unconfirmed payment never earns XP. The award ledger is append-only and idempotent: one source event can create each rule award once.

## Tiers

| Tier | Total XP required | Display range |
| --- | ---: | --- |
| Bronze Trader | 0 | 0–999 XP |
| Silver Trader | 1,000 | 1,000–2,999 XP |
| Gold Trader | 3,000 | 3,000–7,499 XP |
| Platinum Trader | 7,500 | 7,500+ XP |

The UI uses the next tier threshold as the progress denominator. The existing 320 / 1,000 Bronze design fixture is therefore valid.

## XP rules

### One-time milestones

| Rule | Final event required | XP | Limit |
| --- | --- | ---: | --- |
| First completed trade | First completed Buy or Sell for the user | 50 | Once ever |
| Identity verified | KYC provider event reaches `verified` | 200 | Once ever |
| First bank account | First verified, active NGN bank account is saved | 100 | Once ever |
| $1,000 equivalent volume | Cumulative completed trade volume reaches $1,000 USD-equivalent | 150 | Once ever |
| 10 completed trades | Completed-trade count reaches 10 | 200 | Once ever |
| Five-day streak | At least one completed trade on five consecutive UTC dates | 100 | Once ever |

### Daily missions

| Rule | Final event required | XP | Limit |
| --- | --- | ---: | --- |
| Make one trade | A completed Buy or Sell | 25 | Once per UTC day |
| Trade $100 equivalent | Completed daily volume reaches $100 USD-equivalent | 50 | Once per UTC day |

Amounts must use the immutable conversion/receipt snapshot recorded on the final event. If no approved USD-equivalent calculation is available, the volume rule remains pending rather than guessing.

## Eligibility and reset

- Eligible account: active user with a verified email, no active fraud/security hold, and a final source event.
- KYC XP may be awarded as soon as the independent KYC event is final and verified; it never makes a user trade-eligible by itself.
- Daily periods reset at **00:00:00 UTC**. This is stable for every African market and avoids country-specific clock manipulation.
- A final event received late is assigned to the UTC date on its provider-finality timestamp if it is within 72 hours. Older late events go to the review queue.
- Failed, expired, returned, under-review and unknown-delivery trades never earn XP.

## Reversal, correction and manual review

- A subsequent final reversal/return/chargeback creates an append-only negative correction against the original award; it never mutates or deletes the original row.
- Negative corrections cannot reduce a user below zero total XP. Any remainder is recorded for review.
- The service rejects duplicate source-event/rule pairs and records the conflict for investigation.
- Rewards Operations Lead can request a manual adjustment; Compliance Lead must approve it. Every adjustment needs a reason, case reference, actor and before/after audit record.
- Engineering has read-only support access to the reward ledger in production.

## Implementation contract

The rules are versioned as `sandbox-v1-2026-11-28`. The rule engine must store the policy version on every award, process only server-authenticated final events, use durable idempotency keys, and emit a reversal/correction instead of rewriting history. Changes require a new version and the owner’s approval.

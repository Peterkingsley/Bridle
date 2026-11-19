# Module 05 — Actual screen review

Captured 19 November 2026 from the working Expo web app at `127.0.0.1:8081`, using intercepted API fixtures, at a 400 × 1100 CSS-pixel viewport. No real identities or provider sessions were used. The test badge is intentional. These are current app screenshots for review, not native Smile ID acceptance evidence or approved new Figma frames.

The original preparation entry above each panel follows the inspected Figma design. The status panels are proposed extensions. Review them alongside the [policy decisions](../../kyc-policy-review.md) and the [native Google Doc](https://docs.google.com/document/d/1tFvEaYJwvP4oNRL-V4T69qNcXuhCwoCrfQlCKrJWTk8).

| State | Current heading | Dark | Light |
| --- | --- | --- | --- |
| Unavailable | Verification unavailable | [PNG](unavailable-dark.png) | [PNG](unavailable-light.png) |
| Unverified | Verification not started | [PNG](unverified-dark.png) | [PNG](unverified-light.png) |
| Started | Continue verification | [PNG](started-dark.png) | [PNG](started-light.png) |
| Pending | Verification in review | [PNG](pending-dark.png) | [PNG](pending-light.png) |
| Needs action | Action needed | [PNG](needs_action-dark.png) | [PNG](needs_action-light.png) |
| Rejected | Verification not approved | [PNG](rejected-dark.png) | [PNG](rejected-light.png) |
| Verified fixture, eligible | Identity verified | [PNG](verified-dark.png) | [PNG](verified-light.png) |

Additional examples: [verified, trading blocked](verified-blocked-light.png), [network error and retry](network-error-light.png), [loading](loading-light.png).

Review spacing, contrast, the next action, safe exit and accurate wording. The existing 320-pixel scrolling checks are recorded in the [Module 05 check report](../module-05-checks.json); the images here use a taller viewport to expose complete panels. Do not mistake that viewport for a particular phone model.

Recommended wording change, awaiting approval: “Verification pending” with “Your identity check is pending. You can leave this screen and check back later.” The current screenshots deliberately preserve the existing wording. Session-expired, retry-limit and correction-specific panels require reason codes and the approved eligibility rules; they are not represented as implemented screens. A review/help action also needs a working approved support route.

## Evidence and resume

The [capture manifest](capture-report.json) lists all 17 examples and records no uncaught page errors during capture. The local capture script is `work/module-05/capture-review.mjs` in the parent task workspace. It changes browser-intercepted responses only, not the app's backend configuration or customer data. The main lifecycle test script remains `work/module-05/browser-check.mjs`.

Approval is still pending. Record reviewer, date, exact state/theme and requested changes after feedback; do not infer approval from opening an image or choosing a screen in the review gallery.

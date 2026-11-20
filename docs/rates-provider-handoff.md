# Module 07 provider and device handoff — 20 November 2026

Peter instructed us to finish all remaining Module 07 items. This approves the existing documented calculator-only precision, truncation, refresh and age policy. It does not grant a third party's commercial licence, create a business account, approve executable fees or confirm device tests that have not passed. Peter subsequently confirmed that no Greenstreet, Quidax or Yellow Card partner account is ready.

## Production data decision

Keep CoinGecko keyless + Frankfurter for the private development build. Do not buy or activate a paid plan. Production startup is already blocked by configuration pending approved providers/deployment; passing development rate tests must not remove that gate.

| Source | Verified finding | Decision |
| --- | --- | --- |
| [CoinGecko keyless](https://docs.coingecko.com/docs/keyless-public-api) | Intended for quick testing, shared limits, attribution required; not recommended for production workloads. | Retain for private development. Obtain appropriate written commercial/display rights and a suitable service plan before public release. A free HTTP response is not a production licence. |
| [Frankfurter blended rates](https://frankfurter.dev/) | Its FAQ explicitly allows free commercial use of its blended calculation and caching. Daily references; no trading quote guarantee. | Suitable for the fiat reference component, subject to deployment/reliability review. This is not a fiat settlement rail. |
| [CoinLore API](https://www.coinlore.com/cryptocurrency-data-api) and [terms](https://www.coinlore.com/terms-of-use) | API advertises free business access, but the general terms restrict commercial reuse/redistribution without express written consent. | Do not substitute it and declare licensing resolved. Request written permission covering Bridle's customer-facing display if pursuing a no-cost alternative. |
| [CoinPaprika pricing](https://coinpaprika.com/api) | Current free plan is personal; commercial customer redistribution needs a suitable licence. | Not a verified no-cost production replacement. Older permissive terms are not sufficient evidence for current use. |

Accountable production data owner and licence evidence still need to come from the founder. Neither a contract, guaranteed availability nor a paid subscription was created in this work.

### Ready-to-send permission request — not sent

We are developing Bridle, a crypto–fiat calculator/exchange application. We would like to display indicative prices for USDT, BTC, ETH, BNB, SOL and XRP to our app users, with clear attribution and source dates. The calculator cannot execute a trade. We plan to cache a batched response for at least five minutes and do not intend to resell a raw API/data feed. Can you confirm in writing whether your free API permits this commercial, customer-facing display and caching, and what attribution, limits, retention or other conditions apply? Please identify the applicable licence or agreement and whether separate permission is required before public launch.

The founder must supply the actual legal entity and expected traffic before sending. This draft deliberately does not claim that Bridle is already incorporated, licensed, live or funded. No message has been sent to any provider.

## Executable provider decision

Retain Greenstreet as the existing intended partner until its official onboarding/contract is available or the founder selects a replacement. Prepare Yellow Card as a multi-corridor stablecoin-rail candidate and Quidax as a crypto/NGN ramp/swap candidate. These are assessment candidates, not newly approved or connected providers. No evidence establishes one provider's full support for all six assets, five fiats and every proposed network/country.

| Candidate | What official documentation establishes | What remains required |
| --- | --- | --- |
| [Yellow Card getting started](https://docs.yellowcard.engineering/docs/getting-started-1) | Treasury portal invitation, read/write-scoped credentials, sandbox testing and partner setup. [Partner rates](https://docs.yellowcard.engineering/reference/get-rates) include margin; a rate response itself is not an accepted transaction. | Founder-owned account, onboarding, enabled channel/country/asset/network matrix, exact sandbox schemas and fees, read-only keys initially, acceptance/expiry and settlement contract. |
| [Yellow Card receive contract](https://docs.yellowcard.engineering/reference/submit-receive) | A receive request has a provider-defined acceptance window, separate from the later payment window. | Do not apply its example timing globally to Greenstreet or another product, or start collections merely to get a public calculator price. |
| [Quidax purchase estimates](https://docs.quidax.io/docs/fetch-purchase-quotes) | Estimates do not reserve rates; returned receive amount already includes its fee deduction. | Verified merchant access, enabled coverage and sandbox origin. Do not subtract the same fee twice or promote this estimate into a locked quote. |
| [Quidax swap quotation](https://docs.quidax.io/reference/create-swap) | A separate swap quotation has a short provider-defined lifetime and a separate confirmation operation. | Verified account-scoped credentials, schema, final expiry, amount/fee units, provider execution outcomes and reconciliation semantics. |

No API write/collection/withdrawal/quote-confirmation call was made. No provider accounts, legal agreement, credentials, counterparties or live prices were invented. The new stored-quote preflight validates a canonical owner/environment/version/provider-bound quote, input units, approved fee-schedule version, exact deductions/net and server-clock expiry. It accepts only a client ID/version reference; price/fee/expiry overrides are rejected. It remains an unwired backend guard, not a public order endpoint or an execution approval. Future quote acceptance must repeat verification/KYC/expiry/ownership checks atomically within the actual order transaction.

### Founder handoff required

1. Confirm Greenstreet or choose the replacement and actual contracting entity. Complete the provider's onboarding/KYB and agreements through the owner's account.
2. Supply non-secret sandbox status, official schema/version and the explicitly enabled country, fiat, asset, network and side matrix. Do not assume the calculator catalog is executable coverage.
3. Confirm minimum/maximum amounts, unit precision, fee/spread and net/gross treatment, quote reservation/expiry, price-change policy and failure semantics.
4. Configure credentials privately on the backend; record variable names/secret references only. Use sandbox and the least permissions required; no secrets in Expo variables, chat or Git.
5. Provide approved callback origin/signature/event/replay/idempotency details and provider-specific reconciliation expectations. No guessed callback URL is needed for the calculator.
6. Test quote creation/refresh/expiry, changed input, unsupported pairs, ambiguous execution outcomes and reconciliation with that real sandbox before enabling acceptance.

## Device acceptance

The existing Bridle Android emulator was started without wiping its signed-in account. It initially hit repeated System UI/Messages ANRs while Windows had under 200 MB free RAM. Peter closed unused applications; testing resumed with more memory and the previously successful 2048 MB/four-core profile. Home and real reference rendering were observed, but System UI ANRs recurred and the automated keyboard/picker checks did not complete. The emulator was stopped gracefully to free the PC. Do not count these as keyboard/Back/TalkBack acceptance. The result accessibility label was improved to include amount/unit and status uses a polite live region; browser verification passed, but post-fix native speech acceptance remains unverified. See [closeout results](verification/module-07-closeout.json).

iPhone native acceptance still requires a compatible signed Bridle build on Peter's iPhone and actual keyboard/VoiceOver interaction. Windows has no iOS simulator. The existing free development sources and iOS JavaScript export cannot establish that result. Apple enrollment was previously deferred for cost; do not buy a membership, claim the browser is a native test, or mark Sign in with Apple/VoiceOver accepted without the required access and observed result.

### Exact device checks to resume

1. Start a stable Android emulator or connected Android phone with the compatible installed debug build. Restore port forwarding after Android reports boot complete, then open the current Metro build. Do not wipe the existing test account.
2. In Sell mode, open crypto, fiat and example-amount pickers one at a time. Android Back should close each picker, retain Home and restore the matching selection. Mode switching should retain a supported pair.
3. Focus You send and verify a decimal keyboard. Enter `100.25`; confirm the displayed input is exact and its estimate updates. Android Back should dismiss the keyboard while staying on Home. Check a tiny valid amount and an overprecision value; no NaN/Infinity or silent input rounding.
4. With TalkBack manually enabled by the tester, traverse title, side buttons, amount, picker controls, result, retry/status and source links. Verify that the result speaks its amount and unit, selections are identified, live updates are understandable, and focus returns after closing a picker. An accessibility-tree inspection alone is not spoken-output acceptance.
5. Repeat on an installed compatible iPhone build with the iOS keyboard and VoiceOver. Check closing/back controls, selections, amount, result and source dates. Record platform/build, theme, tested states, observations and any failures. A browser or JavaScript export cannot substitute for this test.

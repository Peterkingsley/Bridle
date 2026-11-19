# Module 05 — KYC policy and UI review

Version 0.1 · **Approval scope recorded 19 November 2026**

This document addresses pending items 3–6: eligibility, consent/privacy, manual review and the new status panels. Peter approved E1–E4, the R1 role structure and U1 panels with the pending wording change. P1–P2 are approved for implementation planning only; final privacy wording and statutory/provider terms remain conditional. This is not a statement that Bridle is licensed. No runtime policy is activated by this document. Smile ID remains unavailable in the normal app; no real IDs are collected.

## Confirmed direction

Peter confirmed target coverage across **all African countries**, with planned company registrations in **Nigeria, Ghana, New York in the US, and the UK**. These are plans, not verified registrations or operating permissions. Peter requested a proposed review-role structure; no individual reviewer has been appointed.

The UK is the identified European jurisdiction. No EU/EEA establishment is assumed. Whether other countries' laws apply depends on the actual customers, establishments, services and processing, not only incorporation.

## Decision register

| ID | Recommendation | Current decision |
| --- | --- | --- |
| E1 | Personal accounts, age 18+ or a higher locally required minimum; own-account use | Approved by Peter, 19 November 2026 |
| E2 | Enable verification/trading country by country within the all-Africa target | Product rule approved; country/product/document approvals outstanding |
| E3 | Three completed submissions per rolling 24 hours; separate session-issuance limits | Approved by Peter, 19 November 2026 |
| E4 | No self-service retry after rejection; independent review and appeal | Approved by Peter, 19 November 2026 |
| P1 | Publish a complete notice and use a separate lawful biometric condition | Planning approach approved; legal entity, provider product and legal review outstanding |
| P2 | Minimise raw data; category-based retention and authenticated deletion workflow | Planning approach approved; mandatory record periods and provider retention outstanding |
| R1 | Compliance owner, assigned reviewer, independent approver and privacy owner | Role structure approved; real people and backups unassigned |
| U1 | Review seven actual status panels in both themes, plus loading/error/trade-blocked examples | Approved with pending wording change |

### 3. Eligibility and retry rules

**E1 — Who can trade.** Propose personal accounts for adults aged at least 18, or the higher local minimum where applicable. The account holder acts for themselves; business accounts need a separate KYB flow. Require verified email, required authentication, current successful identity verification, approved country/product access, and no unresolved compliance or account restriction. Do not treat nationality alone as a rejection rule. Establish residence, issuing country and any other legally necessary country connections through the approved verification process.

**E2 — Country enablement.** Preserve all African countries as the intended coverage. For each country, record the responsible legal entity, permitted activities, provider product, accepted documents, age rule, privacy/transfer/retention assessment, screening and risk requirements, approver and effective version. Enable capture and trading only after the relevant entry is approved. Missing entries deny the affected action; they do not change the target coverage. Calculator currency selection is independent of eligibility.

| Scope | Business direction | Evidence still needed before activation |
| --- | --- | --- |
| Nigeria | Planned registration and target customer country | Entity, operating route, country policy, Smile ID product/documents |
| Ghana | Planned registration and target customer country | Same country-specific evidence |
| Other African countries | All are within the target coverage | A separate approved entry for each intended country; no assumed Smile ID coverage |
| New York, US | Planned registration | Entity/activity assessment and applicable permissions; US customer launch is not inferred |
| UK | Planned registration | Entity/activity assessment, privacy responsibilities and applicable permissions; UK customer launch is not inferred |

Company registration does not establish permission to conduct regulated exchange activity. New York DFS describes licensing requirements for covered virtual-currency activities involving New York or New Yorkers. The FCA describes registration requirements for specified cryptoasset services carried on in the UK. These sources identify questions for qualified review; this document does not decide Bridle's regulatory perimeter. See [New York DFS](https://www.dfs.ny.gov/virtual_currency_businesses) and the [FCA cryptoasset AML/CTF regime](https://www.fca.org.uk/firms/financial-crime/money-laundering-terrorist-financing/cryptoassets-aml-ctf-regime).

**E3 — Attempts.** Propose a maximum of three completed capture submissions per account in any rolling 24-hour window. Count an attempt once when the provider acknowledges a submitted capture, using an idempotency key; duplicate requests/callbacks never add attempts. After three, show when the oldest counted submission leaves the window and offer review/help. Apply any stricter confirmed provider limit. Also propose a 60-second gap and at most five newly issued sessions per rolling hour; resuming an existing session does not issue another. Enforce these on the server under concurrency control.

Canceling, losing connectivity, a provider outage, or expiry before submission does not consume the completed-submission quota. Issuing those sessions still counts toward the separate issuance limit. Never prompt users to repeatedly submit an already pending check. These limits are now implemented in the fixture service; the existing ten-minute mock capture session remains a fixture, not Smile ID's actual TTL.

**E4 — Outcomes.**

| Situation | Proposed behavior |
| --- | --- |
| Unverified | Browse unrelated areas; verification and trading depend on country/provider availability |
| Started | Resume the owned active session; cancel safely; expire using the selected provider's documented TTL |
| Pending | Wait and refresh; no duplicate submissions and no automatic approval/rejection on timeout |
| User-correctable failure | Needs action with a safe reason and restart only when limits permit |
| Unsubmitted session expired | Invalidate old handoff, explain expiry and permit a fresh session within issuance limits |
| Rejected or suspected fraud | Block self-service resubmission; route to authorised review, with a separate appeal reviewer |
| Verified | Identity check complete; trade only after all independent eligibility requirements pass |
| Provider unavailable | Explain unavailability, allow safe exit and retry status; keep trading blocked |

Propose alerting the compliance owner when pending exceeds 24 hours. Target first manual assessment within two business days, with urgent security issues escalated immediately. These are internal service targets, not promises of approval or customer-facing completion guarantees. Evidence expiry, material account changes or security concerns can trigger re-verification and an eligibility hold; define the trigger per country/product rather than inventing an annual expiry for every customer.

Screening, legal restrictions and ongoing monitoring must be assessed separately; do not assume a Smile ID identity success supplies every required AML control. Their providers and workflows remain capability gaps until selected and verified. Viewing transaction history remains available independently of trading eligibility.

### 4. Consent, privacy and data handling

**P1 — Notice and lawful processing.** Publish the responsible controller's actual legal name/address and privacy contact for each customer segment. List the data collected, purposes and lawful bases by activity; provider roles/subprocessors; storage countries and transfer safeguards; retention by category; access/correction/deletion/withdrawal rights; review/appeal route; and any automated decision-making. Complete the privacy impact assessment and vendor agreement review before real capture. Do not use one checkbox as consent for every purpose.

Nigeria's Act requires transparent, limited and appropriately secured processing and storage only as long as needed for its lawful basis (section 24). Ghana's Act addresses retention and destruction of records (section 24). The UK ICO explains that retention periods must be justified by purpose, rather than treating UK GDPR as a fixed retention schedule. Sources: [Nigeria Data Protection Act](https://ndpc.gov.ng/wp-content/uploads/2024/03/Nigeria_Data_Protection_Act_2023.pdf), [Ghana Data Protection Act](https://nca.org.gh/wp-content/uploads/2020/09/Data-Protection-Act-2012.pdf), [ICO storage limitation](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/storage-limitation/).

For UK biometric recognition, identify both a lawful basis and an applicable special-category condition. Explicit consent must be valid if relied on; assess a genuine alternative and the consequences of refusing/withdrawing it. Do not label a compulsory button as freely given consent. See [ICO biometric processing guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/biometric-data-guidance-biometric-recognition/how-do-we-process-biometric-data-lawfully/).

**Draft short notice — internal wording, not ready to publish:**

> Verify your identity to access trading. Bridle uses Smile ID to check the identity information required for your country. Before you start, read how your information is used, shared and kept in the Verification Privacy Notice. You can leave this step and return later; trading will remain unavailable until the required checks are complete.

**Separate biometric consent — conditional on the selected product and approved legal basis:**

> I explicitly consent to Bridle and Smile ID processing my selfie and facial biometric information to compare my face with my identity document and check liveness, as explained in the Verification Privacy Notice. I understand how to withdraw consent and how to request another verification method.

Only use this wording if document comparison, liveness, processor roles, withdrawal and a genuine alternative are confirmed. Otherwise rewrite it to describe the actual product and approved lawful condition. Explain any consequences before the user chooses. Do not publish placeholder contacts, offer a nonexistent alternative or claim consent withdrawal erases legally required records.

Keep notice acknowledgement separate from an unchecked biometric consent choice. Record the user, notice/consent version and hash, time, locale, selected country/product and affirmative action. Version material changes. Do not pre-tick, bundle marketing permission or put identity artifacts in analytics, crash reports or ordinary logs. Propose that Bridle prohibits advertising/model-training reuse of verification artifacts; obtain matching provider commitments before making that promise about Smile ID.

**P2 — Proposed retention schedule.** These are design targets requiring privacy/compliance approval and provider validation. They are not current automated deletion guarantees.

| Category | Proposed handling and trigger | Open condition |
| --- | --- | --- |
| Raw ID images, selfies and biometric templates | Avoid persistent copies in Bridle; collect only through the approved provider flow | Confirm necessary evidence, provider storage/retention and deletion capability; zero Bridle copies does not mean zero provider retention |
| Temporary app/SDK capture files | Remove after submit/cancel/expiry; proposed cleanup ceiling 24 hours | Verify SDK behavior, recovery and device-cache cleanup before promising this |
| Abandoned draft metadata with no submitted identity artifacts | Delete 30 days after last activity | Exclude legally required security/consent records; justify the period |
| Minimal due-diligence evidence, decisions, consent and review audit | Approved entity/country schedule with explicit start/end triggers | Mandatory record periods are still unresolved; no universal period is approved and no real capture starts without a schedule |
| Security logs without identity artifacts | Proposed 90 days from event, then delete/anonymise | Validate investigation needs and country rules |
| Backups containing deletable records | Proposed maximum 35-day rolling cycle; restrict use and reapply deletion markers on restore | Validate infrastructure and lawful handling; disclose residual backups accurately |
| Legal hold | Scoped records, documented basis/owner, review every 90 days and release when no longer justified | Never an indefinite blanket hold; resumes the applicable deletion schedule |

For a deletion request, authenticate through the account or a proportionate secure alternative; never ask for ID photos by ordinary email. Propose acknowledgement within three business days and a target response within 30 calendar days, or sooner where applicable law requires. The privacy owner determines exemptions, restrictions and statutory deadlines per request. Coordinate provider/subprocessor deletion and confirmation; explain any records that must remain, why and until when. Retain a minimal rights-request audit under its approved schedule. The ICO notes biometric erasure rights have exceptions and that withdrawal may require erasure absent another lawful purpose: [ICO biometric rights guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/biometric-data-guidance-biometric-recognition/how-do-we-consider-rights-requests-for-biometric-data/).

### 5. Manual review roles and procedure

**R1 — Proposed assignments by role.** Each role needs a named qualified person and backup before activation. A small team may combine compatible duties, but the same person cannot recommend and independently approve the same case. Use an external qualified reviewer where staffing cannot support separation.

| Role | Permitted responsibility | Limits |
| --- | --- | --- |
| Founder/board sponsor | Approve policy, budget and named accountable owners | No unrestricted case override |
| Head of Compliance / MLRO or local equivalent | Own eligibility/review policy, queues, escalations and regulatory decisions | Appoint required jurisdiction-specific roles; no bypass of legal restrictions |
| KYC reviewer | Access assigned cases; assess minimum necessary evidence; request correction; recommend a reasoned outcome | Cannot approve own recommendation, bulk-export IDs or edit provider outcomes |
| Independent senior approver | Validate recommendation and evidence; approve/reject/request re-verification through an audited transition | Cannot waive missing identity proof or law; appeals go to an uninvolved reviewer |
| Privacy lead / DPO where required | Own notices, lawful-basis assessment, rights requests, retention, vendor transfers and holds | Does not independently grant trading eligibility |
| Customer support | View masked status, safe reason and approved help instructions; create a review request | No raw documents, approval permissions or private risk explanations |
| Engineer/operator | Service health and minimum operational metadata; implement authorised changes | No routine artifact/case-approval access; exceptional access is time-limited and audited |
| Auditor | Read-only access to authorised audit evidence | No case changes or unrestricted artifact downloads |

Require staff MFA, individual accounts, explicit least-privilege assignments, case ownership, audited evidence access and periodic access review. Keep credentials/backend keys outside mobile clients and policy documents. Restrict bulk access and use short-lived evidence access where needed. Record actor, case, old/new state, reason, evidence reference, policy version, timestamps and separate approver; do not copy raw artifacts into the audit trail.

**Procedure:** create a case for ambiguous provider outcomes, rejected-case appeals, aged pending checks or conflicting evidence. Assign a reviewer; preserve the provider outcome and distinguish it from Bridle's decision. Review only relevant evidence, request a bounded correction if lawful, and recommend approval, rejection or further review. A separate approver validates the recommendation. Approval requires sufficient valid evidence and all eligibility checks; otherwise keep the hold or request a new provider check. Apply the outcome atomically and re-evaluate eligibility. Notify the customer with approved safe wording; keep sensitive investigation detail restricted. Record appeals and assign an uninvolved reviewer. Route suspected fraud/sanctions issues to compliance and privacy incidents/rights requests to the privacy lead.

Proposed staffing before launch: founder sponsor, compliance owner, reviewer, independent approver and privacy owner, each with a backup. Support and engineering remain separate permission sets. No reviewer console or production RBAC/decision service exists yet; this is the proposed operating model, not a claim that permissions have been deployed.

### 6. UI review and approval

The original Figma verification preparation entry is implemented. The lifecycle panels are proposed extensions. Review the [actual app screenshots and manifest](verification/module-05-ui/README.md), captured from the working Expo web app using intercepted fixtures. The test badge is deliberate. These images do not demonstrate native Smile ID capture or real provider integration.

Review all seven states in dark/light, verified-but-trade-blocked, loading and network retry. Check spacing, contrast, scroll behavior, wording, clear next action, safe exit, and whether rejected/pending screens avoid promising approval. Current screenshots show current code, not an invented approved redesign.

Approved copy change, now applied to Figma and app: rename pending to **“Verification pending”**, with “Your identity check is pending. You can leave this screen and check back later.” This avoids implying a person is actively reviewing every pending check. Proposed later reason-specific text should distinguish an expired session, a correctable capture and a retry cooldown, with a real next-available time when relevant. A review/help action needs a working support route before release. The pending copy is applied; the other reason-specific actions remain subject to their backend/provider implementation.

## Bounded implementation prompts

**05C — Eligibility and attempts.** Read the approved version of this policy and existing KYC contracts. Implement only the approved E rules: versioned country/product entries, separate identity and trade decisions, atomic persisted submission/issuance limits and reason-specific retry times. Ask for missing country authority/product evidence; keep unapproved countries unavailable. Preserve callback ownership/idempotency and future financial transaction guards. Test concurrent quota requests, cross-account isolation, expiry, outages and stale callbacks. Do not enable Smile ID from policy approval alone.

**05D — Privacy and consent.** Require signed-off controller identities, notices, country schedules, selected provider data flows/DPA and privacy contact. Implement versioned acknowledgement/consent evidence and the approved refusal/withdrawal route. Add category-based deletion, legal holds, backup/restore suppression and provider deletion confirmation. Keep capture disabled if any required legal or provider detail is unresolved. Test consent version changes and deletion/hold boundaries without real IDs.

**05E — Review operations.** Obtain named staff, role assignments, MFA and the approved review/support channel. Implement private staff access, assigned-case evidence scopes, recommendation plus independent approval, immutable audits, escalation and appeal routing. Preserve provider outcomes separately from Bridle decisions. No public or client-controlled approval endpoint. Test separation of duties, concurrent decisions, access revocation and missing-evidence denial.

**05F — Approved UI.** Use Peter's specific feedback on the screenshot states. Update the desktop Figma source first through the PC workflow, without Figma MCP/API, then match app copy/layout and wire only implemented actions. Capture updated actual screens in both themes and narrow layouts. Do not present unimplemented provider capture, review or help routes as working. Keep the fixture badge in test flows.

## What is still needed before live capture

The approval scope is recorded in [the decision record](verification/module-05-approvals.json). Peter/founder: supply real owner/backup names, actual legal entity/controller details and privacy contact. Qualified compliance/privacy review must resolve each enabled country's operating route, statutory record schedule, provider/data-transfer terms and biometric lawful condition before real capture/trading. Smile ID account/KYB, product/document scope, SDK and verified callbacks remain separate integration dependencies.

Approval of a proposal records a product decision; it does not certify legal compliance, create staffing, grant a license or enable production. Record approver, date, policy version, exact scope and exceptions when approval arrives.

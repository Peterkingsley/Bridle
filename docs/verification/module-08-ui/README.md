# Module 08 UI evidence

Captured on 20 November 2026 from the running Expo web app. Bank requests use actual in-process Fastify routes, the fixture bank adapter and a migrated isolated mock PostgreSQL database. Authentication uses an injected fixture session. All accounts/numbers in these images are documented fake data.

The screenshots cover dark/light account list, form, verified form, bank selector and account-added confirmation; invalid account, lookup outage, loading, load error and disabled service; a 320-pixel form; and the Sell picker before selection, after selection and after adding a new account. The source frame IDs, measurements and intentional implementation additions are in [the design record](../../design/module-08-source.json). The existing shared sheet replaces the prototype's fixed bank dropdown for accessible selection.

[Browser results](browser-results.json) records the checks and their test boundaries. These are browser visuals and workflow evidence. Native keyboard, hardware Back and TalkBack/VoiceOver acceptance are not claimed. Buy/Sell parent draft wiring is for Modules 09 and 11; shared model tests preserve both drafts.

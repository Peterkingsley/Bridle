# Module 10 device acceptance, 22 November 2026

Peter approved the expired, failed, under-review and unknown-delivery panels and wording on 22 November. That approval does not change settlement/withdrawal policies or provider readiness.

The Android pass uses the existing Bridle_Sandbox API 35 emulator, a rebuilt signed debug APK with expo-clipboard, current project JavaScript, and a separate loopback-only mock Fastify/PostgreSQL backend. Session identity is injected for the synthetic account; this is not an authentication/provider acceptance test. Existing real account sessions are not used as evidence. No real bank account, payment or wallet destination is involved.

## Checks in progress

- Exact payment-reference Copy and explicit Paste into a native text input.
- Android hardware Back closing the transfer sheet and receipt before leaving the order.
- Back/Home, background/foreground and cold relaunch preserving the same server order.
- Payment report remaining awaiting_fiat until signed fixture collection evidence.
- Funded, sending, final success/receipt and approved exception panels.
- Native accessibility labels, roles, reachable controls and screen-reader service readiness.

The existing APK did not contain the native clipboard module. It must be rebuilt before native Copy/Paste can be accepted. Compilation uses the existing installed toolchain and verified dependency cache, a single Gradle worker and the x86_64 emulator architecture. No cloud build, paid enrollment or new provider account is used.

Peter chose the existing Android emulator and deferred iPhone testing. An Android emulator pass cannot establish native iPhone or VoiceOver acceptance. Actual results and any screen-reader speech limitations will be recorded below after execution.

## Outcome

The offline x86_64 signed debug build succeeded (281 tasks, 35 executed), the new APK contains expo-clipboard, and installation succeeded. Native Home/Buy reached the test transfer sheet, which rendered with the owned server instructions. This observation is not an end-to-end acceptance pass.

The existing emulator repeatedly displayed **System UI isn’t responding**. Android accessibility capture also repeatedly returned a null root or no fresh usable tree. The issue persisted after the user closed unused apps, a System UI/app recovery, and restarting the same AVD headlessly with a different software renderer and 2048 MB guest RAM. Windows had roughly 0.6–1.9 GB free during attempts. No unrelated Windows application was closed by the agent; no AVD data was wiped. Test runtimes were stopped afterward.

Native clipboard, hardware Back, background/relaunch, the complete exception walkthrough and TalkBack speech/focus remain **blocked/unverified**. The existing browser tests remain their earlier browser evidence and are not promoted to native results. iPhone and VoiceOver remain deferred at the user’s request. Resume native acceptance on a stable Android emulator or device; retain the approved UI and unavailable financial providers.

[Machine-readable attempt/build evidence](module-10-device/results.json)

![Observed native test transfer sheet](module-10-device/transfer-observed.png)
![Recurring emulator System UI failure](module-10-device/system-ui-anr-headless.png)

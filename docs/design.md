# Bridle design map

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

Coin artwork is stored locally under `apps/mobile/assets/coins` and mounted by `CoinMark.tsx` in the rate rail and crypto selectors.

| Coin | Original source |
| --- | --- |
| BTC | [Bitcoin Design](https://bitcoin.design/assets/images/guide/getting-started/visual-language/bitcoin-symbol.svg) |
| ETH | [Ethereum](https://ethereum.org/images/assets/svgs/eth-diamond-purple.svg) |
| USDT | [Tether](https://tether.io/wp-content/uploads/tether-io_logos/tether_USDt_token_COLOR_v1_v2_SVG/tether_USDt_token_v2%403x.svg) |
| BNB | [BNB Chain](https://www.bnbchain.org/images/brand-guidelines/svg/BNB%20Chain_Symbol_Yellow.svg) |
| SOL | [Solana Foundation](https://raw.githubusercontent.com/solana-foundation/solana-com/main/apps/accelerate/public/images/solana-mark-gradient.svg) |
| XRP | [XRPL](https://xrpl.org/assets/xrp-mark.d3379146e59cbf34668fbc57f781444eac58055a04baa33b05cc67cd30061303.bd78a268.svg) |

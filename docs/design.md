# Bridle design map

[Approved Figma design](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange). The latest editable baseline is `Bridle - Home Menu Rewards.fig`. The cloud connector was rate-limited. References were taken from the editable desktop design and the design construction sources saved with this project.

| Figma reference | Code |
| --- | --- |
| [Home](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=2-4), [Home · Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=2-2650) | `Home.tsx`, `CalculatorPreview.tsx`, `theme.tsx` |
| [Home menu](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=16-110183), [Home menu · Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=16-110663) | `Home.tsx`, `ui/overlay.tsx`, `ui/core.tsx` |
| [Buy Crypto · Light](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=5-43301) | `AmountField`, `PickerButton`, `Button`, `Surface` |
| [Buy · Bank transfer details](https://www.figma.com/design/BCy3AsPOfGYmndhQPZq8Z1/Bridle-Crypto-Fiat-Exchange?node-id=9-92934) | `ui/SwipeConfirm.tsx` |

Inter is shared by both themes. Theme tokens keep the design’s lime accent and palette separate from component logic. The shell uses flexible heights and safe areas and gives the swipe confirmation an alternate button. The Home example uses sample quotes only.

Coin artwork is stored locally under `apps/mobile/assets/coins` and mounted by `CoinMark.tsx` in the rate rail and crypto selectors.

| Coin | Original source |
| --- | --- |
| BTC | [Bitcoin Design](https://bitcoin.design/assets/images/guide/getting-started/visual-language/bitcoin-symbol.svg) |
| ETH | [Ethereum](https://ethereum.org/images/assets/svgs/eth-diamond-purple.svg) |
| USDT | [Tether](https://tether.io/wp-content/uploads/tether-io_logos/tether_USDt_token_COLOR_v1_v2_SVG/tether_USDt_token_v2%403x.svg) |
| BNB | [BNB Chain](https://www.bnbchain.org/images/brand-guidelines/svg/BNB%20Chain_Symbol_Yellow.svg) |
| SOL | [Solana Foundation](https://raw.githubusercontent.com/solana-foundation/solana-com/main/apps/accelerate/public/images/solana-mark-gradient.svg) |
| XRP | [XRPL](https://xrpl.org/assets/xrp-mark.d3379146e59cbf34668fbc57f781444eac58055a04baa33b05cc67cd30061303.bd78a268.svg) |

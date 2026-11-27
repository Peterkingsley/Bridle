import {
  parseMoney,
  moneyFromMinorUnits,
  type BuyPair,
  type ReceivedTerms,
  type ReceivedSetup,
} from "@bridle/domain";
const prices = {
  USDT: 1n,
  BTC: 68000n,
  ETH: 3200n,
  BNB: 590n,
  SOL: 150n,
  XRP: 1n,
};
// Provisional fixture policy only. Replaced by approved executable terms before any real adapter.
export function confirmedTerms(
  setup: ReceivedSetup,
  p: BuyPair,
  amount: string,
  receiptReference: string,
  confirmedAt: string,
): ReceivedTerms {
  const fiat = { id: "fixture:" + p.currency, scale: p.fiatScale },
    crypto = { id: `fixture:${p.asset}:${p.network}`, scale: p.assetScale };
  const received = parseMoney(setup.side === "buy" ? fiat : crypto, amount),
    n = BigInt(received.minorUnits),
    price = prices[p.asset] * (p.currency === "NGN" ? 1551n : 1n);
  if (n <= 0n) throw Error("Receipt must be positive");
  const fee = parseMoney(
    fiat,
    p.currency === "NGN"
      ? p.network === "ERC20"
        ? "150"
        : "1"
      : p.network === "ERC20"
        ? "1"
        : "0.01",
  );
  const gross =
    setup.side === "buy"
      ? n
      : (n * price * 10n ** BigInt(p.fiatScale)) / 10n ** BigInt(p.assetScale);
  if (
    gross < BigInt(parseMoney(fiat, p.minAmount).minorUnits) ||
    gross > BigInt(parseMoney(fiat, p.maxAmount).minorUnits) ||
    gross <= BigInt(fee.minorUnits)
  )
    throw Error("Receipt outside provisional fixture limits");
  const net = gross - BigInt(fee.minorUnits),
    output =
      setup.side === "buy"
        ? (net * 10n ** BigInt(p.assetScale)) /
          (price * 10n ** BigInt(p.fiatScale))
        : net;
  if (output <= 0n) throw Error("Receipt too small");
  return {
    version: "receipt-fixture-v1",
    received,
    delivered: moneyFromMinorUnits(
      setup.side === "buy" ? crypto : fiat,
      output.toString(),
    ),
    fee,
    price: price.toString(),
    receiptReference,
    confirmedAt,
  };
}

import {
  decimalString,
  formatDecimal,
  type Money,
  type ReceivedIntent,
  type TradeSide,
} from "@bridle/domain";
export const moneyText = (m: Money) =>
  formatDecimal(decimalString(BigInt(m.minorUnits), m.unit.scale));
export const fiatText = (m: Money) =>
  (m.unit.id.endsWith("NGN") ? "₦" : m.unit.id.endsWith("USD") ? "$" : "") +
  moneyText(m);
export const completedTime = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }) +
  ", " +
  new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
export function checkedReceived(v: ReceivedIntent, side?: TradeSide) {
  if (
    !v ||
    v.mode !== "mock" ||
    !v.id ||
    !v.setup ||
    !v.pair ||
    !v.bank ||
    (side && v.setup.side !== side) ||
    ![
      "waiting",
      "detected",
      "processing",
      "completed",
      "expired",
      "under_review",
      "failed",
      "delivery_unknown",
    ].includes(v.state)
  )
    throw Error("Couldn’t verify this trade response.");
  if (
    !Number.isSafeInteger(v.revision) ||
    v.revision < 0 ||
    !Number.isFinite(Date.parse(v.createdAt)) ||
    !Number.isFinite(Date.parse(v.expiresAt))
  )
    throw Error("Invalid trade status version or date.");
  if (
    ["processing", "completed", "failed", "delivery_unknown"].includes(
      v.state,
    ) &&
    (!v.terms || v.terms.version !== "receipt-fixture-v1")
  )
    throw Error("Confirmed receipt details are missing.");
  if (v.terms)
    for (const m of [v.terms.received, v.terms.delivered, v.terms.fee]) {
      if (
        !/^\d+$/.test(m.minorUnits) ||
        !Number.isInteger(m.unit.scale) ||
        m.unit.scale < 0 ||
        m.unit.scale > 30
      )
        throw Error("Invalid confirmed amount.");
    }
  if (
    v.payoutStatus !== null &&
    ![
      "queued",
      "submitted",
      "pending",
      "completed",
      "failed",
      "returned",
      "under_review",
      "unknown",
    ].includes(v.payoutStatus)
  )
    throw Error("Invalid payout status.");
  if (
    v.setup.side === "sell" &&
    v.state === "completed" &&
    (!v.payoutReference?.startsWith("fixture:payout:") ||
      v.payoutStatus !== "completed")
  )
    throw Error("Fiat payout is not confirmed.");
  if (
    v.state === "completed" &&
    (!v.completedAt ||
      !Number.isFinite(Date.parse(v.completedAt)) ||
      !v.deliveryReference?.startsWith("fixture:"))
  )
    throw Error("Delivery is not confirmed.");
  return v;
}
export const nextSetupStep = (side: TradeSide, tagRequired: boolean) =>
  side === "sell" ? "account" : tagRequired ? "tag" : "account";

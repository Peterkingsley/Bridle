import type { BuyPair, Money, SavedBankAccount } from "./index.js";
export type TradeSide = "buy" | "sell";
export type PayoutStatus =
  | "queued"
  | "submitted"
  | "pending"
  | "completed"
  | "failed"
  | "returned"
  | "under_review"
  | "unknown";
export type ReceivedState =
  | "waiting"
  | "detected"
  | "processing"
  | "completed"
  | "expired"
  | "under_review"
  | "failed"
  | "delivery_unknown";
export interface ReceivedSetup {
  side: TradeSide;
  pairId: string;
  address: string;
  tag: string;
  bankAccountId: string;
  termsVersion: "receipt-fixture-v1";
}
export interface ReceivedTerms {
  version: "receipt-fixture-v1";
  received: Money;
  delivered: Money;
  fee: Money;
  price: string;
  receiptReference: string;
  confirmedAt: string;
}
export interface ReceivedIntent {
  id: string;
  revision: number;
  mode: "mock";
  setup: ReceivedSetup;
  pair: BuyPair;
  bank: SavedBankAccount;
  state: ReceivedState;
  reason: string | null;
  reference: string;
  createdAt: string;
  expiresAt: string;
  completedAt: string | null;
  terms: ReceivedTerms | null;
  conversionReference: string | null;
  conversionAcceptedAt: string | null;
  payoutReference: string | null;
  payoutStatus: PayoutStatus | null;
  payoutSubmittedAt: string | null;
  deliveryReference: string | null;
  instructions: {
    accountName: string;
    bankName: string;
    accountNumber: string;
    depositAddress: string;
    tag: string;
  };
}
export interface ReceivedEvent {
  eventId: string;
  intentId: string;
  kind:
    | "receipt_detected"
    | "receipt_confirmed"
    | "conversion_accepted"
    | "conversion_failed"
    | "conversion_unknown"
    | "payout_submitted"
    | "payout_pending"
    | "payout_completed"
    | "payout_failed"
    | "payout_returned"
    | "payout_under_review"
    | "payout_unknown"
    | "deposit_mismatch"
    | "deposit_partial"
    | "deposit_reorg"
    | "delivery_completed"
    | "delivery_failed"
    | "delivery_unknown"
    | "review_required";
  receiptReference: string;
  amount: string;
  unit: string;
  asset: string;
  network: string;
  deliveryReference?: string;
  conversionReference?: string;
  payoutReference?: string;
}
export interface ReceivedCatalog {
  available: boolean;
  mode: "mock" | "unavailable";
  pairs: BuyPair[];
  termsVersion: "receipt-fixture-v1";
}
export interface ReceivedHistoryPage {
  intents: ReceivedIntent[];
  nextCursor: string | null;
}

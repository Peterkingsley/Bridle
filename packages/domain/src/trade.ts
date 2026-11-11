import type { Environment, MonetaryUnit, Money, SessionContext } from './index.js';

export type KycStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

interface RecordIdentity {
  readonly id: string;
  readonly environment: Environment;
}

interface AuditedRecord extends RecordIdentity {
  readonly correlationId: string;
}

export interface User extends RecordIdentity {
  readonly email: string;
  readonly kycStatus: KycStatus;
}

export interface SessionIdentity extends SessionContext {
  readonly environment: Environment;
  readonly expiresAt: string;
}

export interface ProviderReference {
  readonly provider: string;
  readonly environment: Environment;
  readonly externalId: string;
}

export interface AssetNetwork extends MonetaryUnit {
  readonly asset: string;
  readonly network: string;
  readonly tokenContract?: string;
}

export interface FiatCurrency extends MonetaryUnit {
  readonly code: string;
}

export interface BankAccount extends RecordIdentity {
  readonly userId: string;
  readonly currency: FiatCurrency;
  readonly bankName: string;
  readonly accountLast4: string;
  readonly providerRef?: ProviderReference;
}

export type OrderSide = 'buy' | 'sell';
export type OrderStatus = 'draft' | 'awaiting_fiat' | 'awaiting_crypto' | 'fiat_confirmed' | 'crypto_confirmed'
  | 'converting' | 'crypto_delivery' | 'fiat_payout' | 'completed' | 'expired' | 'failed' | 'under_review';

export interface Quote extends AuditedRecord {
  readonly version: number;
  readonly feeScheduleVersion: string;
  readonly side: OrderSide;
  readonly userId: string;
  readonly principal: Money;
  readonly grossProceeds: Money;
  readonly fees: readonly Money[];
  readonly spread: Money;
  readonly netProceeds: Money;
  readonly expiresAt: string;
  readonly providerRef?: ProviderReference;
}

export interface Order extends AuditedRecord {
  readonly userId: string;
  readonly side: OrderSide;
  readonly status: OrderStatus;
  readonly revision: number;
  readonly quote: Pick<Quote, 'id' | 'version'>;
  readonly updatedAt: string;
}

interface OrderRecord extends AuditedRecord {
  readonly orderId: string;
  readonly providerRef?: ProviderReference;
}

export interface PaymentInstruction extends OrderRecord {
  readonly expected: Money;
  readonly expiresAt: string;
  readonly destination: { readonly bankName: string; readonly accountName: string; readonly accountNumber: string };
}

export interface CryptoTransfer extends OrderRecord {
  readonly direction: 'deposit' | 'delivery';
  readonly assetNetwork: AssetNetwork;
  readonly amount: Money;
  readonly destinationAddress: string;
  readonly transactionId?: string;
}

export interface Conversion extends OrderRecord {
  readonly source: Money;
  readonly destination: Money;
}

export interface Payout extends OrderRecord {
  readonly bankAccountId: string;
  readonly amount: Money;
  readonly settledAt?: string;
}

export interface ProviderEvent extends AuditedRecord {
  readonly providerRef: ProviderReference;
  readonly eventType: string;
  readonly receivedAt: string;
}

export interface JournalPosting {
  readonly accountId: string;
  readonly direction: 'debit' | 'credit';
  readonly amount: Money;
}

export type JournalPurpose = 'principal' | 'fee' | 'spread' | 'settlement' | 'hold' | 'release' | 'conversion' | 'compensation';

export interface JournalEntry extends AuditedRecord {
  readonly orderId: string;
  readonly kind: JournalPurpose;
  readonly postings: readonly JournalPosting[];
  readonly conversionId?: string;
  readonly reversesEntryId?: string;
  readonly recordedAt: string;
}

export interface RewardAward extends AuditedRecord {
  readonly userId: string;
  readonly missionId: string;
  readonly xp: number;
}

export interface SupportRequest extends AuditedRecord {
  readonly userId: string;
  readonly orderId?: string;
  readonly status: 'open' | 'closed';
}

export type OrderProjection = Pick<Order, 'id' | 'side' | 'status' | 'revision' | 'updatedAt'>;

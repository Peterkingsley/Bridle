import type {
  ReceivedCatalog,
  ReceivedHistoryPage,
  ReceivedIntent,
  ReceivedSetup,
  TradeSide,
} from "@bridle/domain";
import { accountRequest } from "../auth/api";
export { downloadReceipt, type ReceiptFormat } from "./receipt-download";
import { checkedReceived } from "./model";
export const receivedCatalog = (side: TradeSide, signal?: AbortSignal) =>
  accountRequest<ReceivedCatalog>(
    "/v1/received/catalog?side=" + side,
    undefined,
    signal,
  );
export const latestReceived = async (side: TradeSide, signal?: AbortSignal) => {
  const r = await accountRequest<{ intent: ReceivedIntent | null }>(
    "/v1/received/latest?side=" + side,
    undefined,
    signal,
  );
  return r.intent ? checkedReceived(r.intent, side) : null;
};
export const readReceived = async (id: string, signal?: AbortSignal) =>
  checkedReceived(
    await accountRequest<ReceivedIntent>(
      "/v1/received/intents/" + encodeURIComponent(id),
      undefined,
      signal,
    ),
  );
export const createReceived = async (
  setup: ReceivedSetup,
  idempotencyKey: string,
) =>
  checkedReceived(
    await accountRequest<ReceivedIntent>("/v1/received/intents", {
      ...setup,
      idempotencyKey,
    }),
    setup.side,
  );
export const receivedHistory = async (
  before?: string,
  signal?: AbortSignal,
) => {
  const page = await accountRequest<ReceivedHistoryPage>(
    "/v1/received/intents" +
      (before ? "?before=" + encodeURIComponent(before) : ""),
    undefined,
    signal,
  );
  return { ...page, intents: page.intents.map((v) => checkedReceived(v)) };
};

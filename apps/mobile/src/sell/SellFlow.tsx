import {
  ReceivedTradeFlow,
  type ReceivedFlowProps,
} from "../received/ReceivedTradeFlow";
import { latestReceived } from "../received/api";
export const hasExistingSellOrder = async () =>
  !!(await latestReceived("sell"));
export function SellFlow(props: ReceivedFlowProps) {
  return <ReceivedTradeFlow {...props} side="sell" />;
}

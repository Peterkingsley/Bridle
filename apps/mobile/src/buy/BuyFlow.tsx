import {
  ReceivedTradeFlow,
  type ReceivedFlowProps,
} from "../received/ReceivedTradeFlow";
import { latestReceived } from "../received/api";
export const hasExistingBuyOrder = async () => !!(await latestReceived("buy"));
export function BuyFlow(props: ReceivedFlowProps) {
  return <ReceivedTradeFlow {...props} side="buy" />;
}

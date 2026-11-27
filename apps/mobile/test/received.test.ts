import { test } from "node:test";
import assert from "node:assert/strict";
import { checkedReceived, fiatText } from "../src/received/model";
import type { ReceivedIntent } from "@bridle/domain";
test("received UI refuses unconfirmed completion and keeps exact decimal money", () => {
  assert.equal(
    fiatText({ unit: { id: "fixture:NGN", scale: 2 }, minorUnits: "15509900" }),
    "₦155,099",
  );
  assert.throws(() =>
    checkedReceived({
      mode: "mock",
      id: "x",
      setup: { side: "buy" },
      pair: {},
      bank: {},
      state: "completed",
    } as ReceivedIntent),
  );
  assert.throws(() =>
    checkedReceived(
      {
        mode: "mock",
        id: "x",
        setup: { side: "sell" },
        pair: {},
        bank: {},
        state: "waiting",
      } as ReceivedIntent,
      "buy",
    ),
  );
});

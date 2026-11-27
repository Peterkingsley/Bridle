import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import type { ReceivedIntent } from "@bridle/domain";
import { Button, IconButton, Label, Surface } from "../ui/core";
import { CoinMark } from "../ui/CoinMark";
import { useTheme } from "../theme";
import { receivedHistory } from "./api";
import { completedTime, fiatText } from "./model";
import { ReceivedTradeFlow, type ReceivedFlowProps } from "./ReceivedTradeFlow";

const statusText: Record<ReceivedIntent["state"], string> = {
  waiting: "Waiting for payment",
  detected: "Payment detected",
  processing: "Processing",
  completed: "Completed",
  expired: "Expired",
  under_review: "Under review",
  failed: "Delivery failed",
  delivery_unknown: "Checking delivery",
};
export function ReceivedHistory({
  back,
  onTheme,
  bindBack,
}: ReceivedFlowProps) {
  const theme = useTheme(),
    [items, setItems] = useState<ReceivedIntent[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [opened, setOpened] = useState<ReceivedIntent>();
  const load = useCallback(async (before?: string, signal?: AbortSignal) => {
    setBusy(true);
    setError("");
    try {
      const page = await receivedHistory(before, signal);
      if (signal?.aborted) return;
      setItems((old) =>
        before
          ? [
              ...old,
              ...page.intents.filter((v) => !old.some((i) => i.id === v.id)),
            ]
          : page.intents,
      );
      setCursor(page.nextCursor);
    } catch (e) {
      if (!signal?.aborted)
        setError(e instanceof Error ? e.message : "Couldn’t load your trades.");
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }, []);
  useEffect(() => {
    const c = new AbortController();
    void load(undefined, c.signal);
    return () => c.abort();
  }, [load]);
  useEffect(() => {
    if (opened) return;
    bindBack?.(back);
    return () => bindBack?.(null);
  }, [back, bindBack, opened]);
  if (opened)
    return (
      <ReceivedTradeFlow
        side={opened.setup.side}
        initialIntent={opened}
        back={() => {
          setOpened(undefined);
          void load();
        }}
        onTheme={onTheme}
        bindBack={bindBack}
      />
    );
  return (
    <ScrollView
      contentContainerStyle={{
        width: "100%",
        maxWidth: 400,
        alignSelf: "center",
        padding: 24,
        gap: 16,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton label="Back to Home" icon="back" onPress={back} />
        <Label accessibilityRole="header" weight="bold" size="title">
          Transactions
        </Label>
      </View>
      <Label tone="muted" size="small">
        Received-amount test trades. No real payments.
      </Label>
      {busy && (
        <ActivityIndicator
          accessibilityLabel="Loading transactions"
          color={theme.accent}
        />
      )}
      {!!error && (
        <Surface>
          <Label accessibilityRole="alert" tone="error">
            {error}
          </Label>
          <Button label="Retry transactions" onPress={() => void load()} />
        </Surface>
      )}
      {!busy && !error && !items.length && (
        <Surface>
          <Label weight="bold">No trades yet</Label>
          <Label tone="muted">
            Your payment status and confirmed receipts will appear here.
          </Label>
        </Surface>
      )}
      {items.map((i) => (
        <Pressable
          key={i.id}
          accessibilityRole="button"
          accessibilityLabel={
            (i.setup.side === "buy" ? "Buy " : "Sell ") +
            i.pair.asset +
            " · " +
            statusText[i.state]
          }
          onPress={() => setOpened(i)}
          style={{
            borderRadius: 20,
            borderWidth: 1,
            borderColor: theme.line,
            backgroundColor: theme.panel,
            padding: 16,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <CoinMark coin={i.pair.asset} size={30} />
            <View style={{ flex: 1, gap: 4 }}>
              <Label weight="bold">
                {i.setup.side === "buy" ? "Buy" : "Sell"} {i.pair.asset}
              </Label>
              <Label tone="muted" size="caption">
                {i.pair.network} · {statusText[i.state]}
              </Label>
            </View>
            {i.state === "completed" && i.terms && (
              <Label weight="bold" size="small">
                {fiatText(
                  i.setup.side === "buy" ? i.terms.received : i.terms.delivered,
                )}
              </Label>
            )}
          </View>
          <Label tone="muted" size="caption">
            {completedTime(i.completedAt ?? i.createdAt)}
          </Label>
        </Pressable>
      ))}
      {!!cursor && (
        <Button
          label="Load more trades"
          secondary
          loading={busy}
          onPress={() => void load(cursor)}
        />
      )}
    </ScrollView>
  );
}

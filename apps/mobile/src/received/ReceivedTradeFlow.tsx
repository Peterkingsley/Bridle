import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as Crypto from "expo-crypto";
import QRCode from "react-native-qrcode-svg";
import type {
  BuyPair,
  Coin,
  ReceivedIntent,
  ReceivedSetup,
  SavedBankAccount,
  TradeSide,
} from "@bridle/domain";
import { font, ThemeContext, useTheme } from "../theme";
import { Button, Label, Surface } from "../ui/core";
import { Icon } from "../ui/Icon";
import { CoinMark } from "../ui/CoinMark";
import { Overlay } from "../ui/overlay";
import { BankAccountFlow } from "../banks/BankAccountFlow";
import { bankAccounts } from "../banks/api";
import {
  createReceived,
  downloadReceipt,
  latestReceived,
  readReceived,
  receivedCatalog,
} from "./api";
import { completedTime, fiatText, moneyText } from "./model";
import { receivedArt } from "./art";
import receiptDark from "../../assets/received/receipt-dark.png";
import receiptLight from "../../assets/received/receipt-light.png";
import networkDark from "../../assets/received/network-dark.png";
import networkLight from "../../assets/received/network-light.png";
import successDark from "../../assets/funding/success-dark.png";
import successLight from "../../assets/funding/success-light.png";

type Step =
  | "token"
  | "network"
  | "address"
  | "tag"
  | "account"
  | "add"
  | "review"
  | "instructions"
  | "status"
  | "receipt";
export interface ReceivedFlowProps {
  back: () => void;
  onTheme: () => void;
  bindBack?: (handler: (() => void) | null) => void;
  initialIntent?: ReceivedIntent;
}
const chainNames: Record<string, string> = {
  TRC20: "Tron",
  BEP20: "BNB Smart Chain",
  ERC20: "Ethereum",
  Solana: "Solana",
  Bitcoin: "Bitcoin",
  XRPL: "XRP Ledger",
  Base: "Base",
  Arbitrum: "Arbitrum",
};
export function ReceivedTradeFlow({
  side,
  back,
  onTheme,
  bindBack,
  initialIntent,
}: ReceivedFlowProps & { side: TradeSide }) {
  const theme = useTheme(),
    mode = useContext(ThemeContext),
    { width } = useWindowDimensions(),
    scale = Math.min(width, 400) / 400;
  const [pairs, setPairs] = useState<BuyPair[]>([]),
    [available, setAvailable] = useState(false),
    [step, setStep] = useState<Step>("token"),
    [asset, setAsset] = useState<Coin>(),
    [pair, setPair] = useState<BuyPair>(),
    [address, setAddress] = useState(""),
    [tag, setTag] = useState(""),
    [bank, setBank] = useState<SavedBankAccount>(),
    [accounts, setAccounts] = useState<SavedBankAccount[]>([]),
    [intent, setIntent] = useState<ReceivedIntent>();
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(""),
    [help, setHelp] = useState(false);
  const [downloading, setDownloading] = useState<"pdf" | "image" | null>(null);
  const live = useRef(true),
    running = useRef(false),
    polling = useRef(false),
    intentKey = useRef(Crypto.randomUUID()),
    addressInput = useRef<TextInput>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  const intentId = intent?.id,
    intentState = intent?.state;
  const accept = useCallback((v: ReceivedIntent) => {
    if (live.current)
      setIntent((old) =>
        old && old.id === v.id && old.revision > v.revision ? old : v,
      );
  }, []);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const catalog = await receivedCatalog(side, signal);
        if (!live.current || signal?.aborted) return;
        setAvailable(catalog.available);
        setPairs(catalog.pairs);
        const resumed = initialIntent
          ? await readReceived(initialIntent.id, signal)
          : await latestReceived(side, signal);
        if (!live.current || signal?.aborted) return;
        if (resumed) {
          accept(resumed);
          setStep(resumed.state === "completed" ? "receipt" : "status");
        } else setStep("token");
      } catch (e) {
        if (live.current && !signal?.aborted)
          setError(
            e instanceof Error ? e.message : "Couldn’t open your trade.",
          );
      } finally {
        if (live.current && !signal?.aborted) setLoading(false);
      }
    },
    [accept, side, initialIntent],
  );
  useEffect(() => {
    live.current = true;
    const c = new AbortController();
    void load(c.signal);
    return () => {
      live.current = false;
      c.abort();
    };
  }, [load]);
  useEffect(() => {
    if (!intentId || intentState === "completed") return;
    const c = new AbortController();
    const refresh = async () => {
      if (polling.current || AppState.currentState === "background") return;
      polling.current = true;
      try {
        const v = await readReceived(intentId, c.signal);
        if (!c.signal.aborted) {
          accept(v);
          setError("");
        }
      } catch (e) {
        if (live.current && !c.signal.aborted)
          setError(
            e instanceof Error ? e.message : "Couldn’t refresh payment status.",
          );
      } finally {
        polling.current = false;
      }
    };
    const timer = setInterval(() => void refresh(), 5000);
    const sub = AppState.addEventListener("change", (v) => {
      if (v === "active") void refresh();
    });
    return () => {
      clearInterval(timer);
      c.abort();
      sub.remove();
    };
  }, [accept, intentId, intentState]);
  async function action(work: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      if (live.current)
        setError(
          e instanceof Error ? e.message : "Couldn’t update this trade.",
        );
    } finally {
      running.current = false;
      if (live.current) setBusy(false);
    }
  }
  async function download(format: "pdf" | "image") {
    if (!intent || downloading) return;
    setDownloading(format);
    setError("");
    try {
      await downloadReceipt(intent.id, format);
    } catch (e) {
      if (live.current)
        setError(e instanceof Error ? e.message : "Couldn’t download the receipt.");
    } finally {
      if (live.current) setDownloading(null);
    }
  }
  const goBack = useCallback(() => {
    if (help) {
      setHelp(false);
      return;
    }
    if (busy) return;
    setError("");
    setCopied("");
    if (step === "receipt") setStep("status");
    else if (step === "instructions") setStep("status");
    else if (step === "status" || step === "token") back();
    else if (step === "network") setStep("token");
    else if (step === "address") setStep("network");
    else if (step === "tag") setStep("address");
    else if (step === "account")
      setStep(
        side === "sell" ? "network" : pair?.tagRequired ? "tag" : "address",
      );
    else if (step === "add") setStep("account");
    else setStep("account");
  }, [back, busy, help, pair?.tagRequired, side, step]);
  useEffect(() => {
    if (step === "add") return;
    bindBack?.(goBack);
    return () => bindBack?.(null);
  }, [bindBack, goBack, step]);
  async function accountStep() {
    await action(async () => {
      const a = await bankAccounts();
      if (live.current) {
        setAccounts(a.accounts);
        setStep("account");
      }
    });
  }
  function selectAccount(b: SavedBankAccount) {
    const compatible = pairs.find(
      (p) =>
        p.asset === pair?.asset &&
        p.network === pair.network &&
        p.currency === b.currency &&
        p.country === b.country,
    );
    if (!compatible) {
      setError("Choose an account supported for this token and network.");
      return;
    }
    setPair(compatible);
    setAccounts((old) =>
      old.some((a) => a.id === b.id) ? old : [...old, b],
    );
    setBank(b);
    setStep("review");
    setError("");
  }
  async function paste() {
    await action(async () => {
      const text =
        Platform.OS === "web"
          ? await navigator.clipboard.readText()
          : await (await import("expo-clipboard")).getStringAsync();
      if (!live.current) return;
      if (!text)
        throw Error(
          "Clipboard is empty. Paste or type your receiving address.",
        );
      setAddress(text.trim().slice(0, 200));
      addressInput.current?.focus();
    });
  }
  async function copy(value: string) {
    await action(async () => {
      if (Platform.OS === "web") await navigator.clipboard.writeText(value);
      else await (await import("expo-clipboard")).setStringAsync(value);
      if (live.current) setCopied("Copied to clipboard");
    });
  }
  async function issue() {
    await action(async () => {
      if (!pair || !bank) return;
      const setup: ReceivedSetup = {
        side,
        pairId: pair.id,
        address: side === "buy" ? address : "",
        tag: side === "buy" ? tag : "",
        bankAccountId: bank.id,
        termsVersion: "receipt-fixture-v1",
      };
      const next = await createReceived(setup, intentKey.current);
      if (live.current) {
        accept(next);
        setStep(next.state === "waiting" ? "instructions" : "status");
      }
    });
  }
  const chosen = intent?.pair ?? pair,
    success = intent?.state === "completed" && step === "status",
    waiting =
      intent &&
      (intent.state === "waiting" || intent.state === "detected") &&
      step === "status";
  const title =
    step === "receipt"
      ? "Transaction details"
      : step === "status"
        ? "Payment status"
        : side === "buy"
          ? "Buy Crypto"
          : "Sell Crypto";
  const badge = chosen && (
    <View style={[styles.badge, { backgroundColor: theme.buyCell }]}>
      <CoinMark coin={chosen.asset} size={22} />
      <Label weight="bold" size="small">
        {chosen.asset} · {chosen.network}
      </Label>
    </View>
  );
  const row = (label: string, value: string) => (
    <View key={label} style={styles.detail}>
      <Label tone="muted" style={{ fontSize: 12, flex: 1 }}>
        {label}
      </Label>
      <Label
        weight="bold"
        style={{ fontSize: 13, textAlign: "right", flex: 1.6 }}
      >
        {value}
      </Label>
    </View>
  );
  const heading = (n: string, text: string, description?: string) => (
    <View style={{ gap: 12 }}>
      <Label tone="tintInk" weight="bold" size="caption">
        {n}
      </Label>
      <Label
        accessibilityRole="header"
        weight="bold"
        style={{ fontSize: 24, lineHeight: 34 }}
      >
        {text}
      </Label>
      {description && (
        <Label tone="muted" style={{ fontSize: 14, lineHeight: 20 }}>
          {description}
        </Label>
      )}
    </View>
  );
  const option = (
    key: string,
    label: string,
    detail: string,
    onPress: () => void,
    icon?: React.ReactNode,
    extra?: string,
  ) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={label + (detail ? " · " + detail : "")}
      disabled={busy}
      onPress={onPress}
      style={[
        styles.option,
        { backgroundColor: theme.panel, borderColor: theme.line },
      ]}
    >
      {icon}
      <View style={{ flex: 1, gap: 5 }}>
        <Label weight="bold" style={{ fontSize: 15 }}>
          {label}
        </Label>
        <Label tone="muted" style={{ fontSize: 12 }}>
          {detail}
        </Label>
        {extra && (
          <Label tone="muted" size="caption">
            {extra}
          </Label>
        )}
      </View>
      <Icon name="right" color={theme.muted} size={18} />
    </Pressable>
  );
  if (step === "add")
    return (
      <BankAccountFlow
        origin={side}
        scope={{
          country: pair?.country ?? "NG",
          currency: pair?.currency ?? "NGN",
        }}
        back={() => {
          setStep("account");
          void accountStep();
        }}
        onTheme={onTheme}
        onSelected={selectAccount}
        bindBack={bindBack}
      />
    );
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.page, { backgroundColor: theme.canvas }]}>
        {!success && (
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              disabled={busy}
              onPress={goBack}
              style={styles.icon}
            >
              <Icon name="back" color={theme.ink} size={24} />
            </Pressable>
            <Label
              weight="bold"
              accessibilityRole="header"
              style={{ fontSize: 18, flex: 1, textAlign: "center" }}
            >
              {title}
            </Label>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Trade help"
              onPress={() => setHelp(true)}
              style={styles.icon}
            >
              <Label
                weight="bold"
                style={{
                  borderRadius: 10,
                  borderWidth: 1.5,
                  borderColor: theme.ink,
                  width: 19,
                  height: 19,
                  textAlign: "center",
                  fontSize: 12,
                }}
              >
                ?
              </Label>
            </Pressable>
          </View>
        )}
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            success
              ? { paddingTop: 101 * scale, paddingHorizontal: 22 * scale }
              : waiting
                ? { paddingTop: 44 * scale }
                : {},
          ]}
        >
          {loading && (
            <ActivityIndicator
              accessibilityLabel="Loading trade"
              color={theme.accent}
            />
          )}
          {!loading && !available && !intent && !error && (
            <Surface>
              <Label accessibilityRole="header" weight="bold">
                {side === "buy" ? "Buy" : "Sell"} unavailable
              </Label>
              <Label tone="muted">
                Trading is currently unavailable. Please try again later.
              </Label>
              <Button label="Retry" onPress={() => void load()} />
            </Surface>
          )}
          {!loading && available && !intent && (
            <Label tone="muted" size="caption">
              Demo · No real payments
            </Label>
          )}
          {!loading && available && !intent && step === "token" && (
            <>
              {heading(
                "STEP 1",
                "Choose a cryptocurrency",
                side === "buy"
                  ? "Which crypto would you like to receive?"
                  : "Which crypto would you like to sell?",
              )}
              {[...new Map(pairs.map((p) => [p.asset, p])).values()].map((p) =>
                option(
                  p.asset,
                  p.asset,
                  p.assetName,
                  () => {
                    setAsset(p.asset);
                    setPair(undefined);
                    setAddress("");
                    setTag("");
                    setBank(undefined);
                    setStep("network");
                    setError("");
                  },
                  <CoinMark coin={p.asset} size={32} />,
                ),
              )}
            </>
          )}
          {!intent && step === "network" && (
            <>
              {heading("STEP 2", "Choose a network", "For " + asset)}
              {pairs
                .filter((p) => p.asset === asset && p.currency === "NGN")
                .map((p) =>
                  option(
                    p.network,
                    p.network,
                    chainNames[p.network] ?? p.network,
                    () => {
                      setPair(p);
                      setAddress("");
                      setTag("");
                      setBank(undefined);
                      setError("");
                      if (side === "buy") setStep("address");
                      else
                        void action(async () => {
                          const a = await bankAccounts();
                          if (live.current) {
                            setAccounts(a.accounts);
                            setStep("account");
                          }
                        });
                    },
                    <Icon name="down" size={22} color={theme.tintInk} />,
                  ),
                )}
              <Surface
                style={{
                  backgroundColor: theme.buyCell,
                  borderWidth: 0,
                  padding: 13,
                }}
              >
                <Label tone="muted" size="small">
                  Choose the same network as your wallet. Available networks
                  depend on the selected token.
                </Label>
              </Surface>
              {asset === "BTC" && (
                <Label tone="muted" size="small">
                  Lightning is unavailable.
                </Label>
              )}
            </>
          )}
          {!intent && step === "address" && pair && (
            <>
              {heading(
                "STEP 3",
                "Where should we send your " + pair.asset + "?",
                "Enter your receiving address on " +
                  (chainNames[pair.network] ?? pair.network) +
                  ".",
              )}
              {badge}
              <Surface>
                <Label tone="muted" size="small">
                  Wallet address
                </Label>
                <TextInput
                  ref={addressInput}
                  accessibilityLabel="Receiving wallet address"
                  value={address}
                  onChangeText={setAddress}
                  autoCapitalize="none"
                  autoCorrect={false}
                  multiline
                  maxLength={200}
                  placeholder={
                    "Paste your " + pair.network + " receiving address"
                  }
                  placeholderTextColor={theme.muted}
                  style={{
                    fontFamily: font.regular,
                    fontSize: 14,
                    color: theme.ink,
                    minHeight: 44,
                  }}
                />
              </Surface>
              <Button
                label="Paste address"
                secondary
                disabled={busy}
                onPress={() => void paste()}
              />
              <Surface
                style={{
                  backgroundColor: theme.buyCell,
                  borderWidth: 0,
                  padding: 13,
                }}
              >
                <Label tone="muted" size="small">
                  Use an address on {pair.network}. A different network can
                  cause a loss of funds.
                </Label>
              </Surface>
              <Button
                label="Continue"
                disabled={!address.trim()}
                loading={busy}
                onPress={() =>
                  pair.tagRequired ? setStep("tag") : void accountStep()
                }
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Use demo wallet address"
                onPress={() => setAddress(pair.fixtureAddress)}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Label tone="muted" size="caption">
                  Use demo wallet address · Test only
                </Label>
              </Pressable>
            </>
          )}
          {!intent && step === "tag" && pair && (
            <>
              {heading(
                "STEP 4",
                "Enter the destination tag",
                "Use the tag required by your receiving wallet.",
              )}
              {badge}
              <Surface>
                <Label tone="muted" size="small">
                  Destination tag
                </Label>
                <TextInput
                  accessibilityLabel="Destination tag"
                  value={tag}
                  onChangeText={setTag}
                  inputMode="numeric"
                  maxLength={10}
                  style={{
                    fontFamily: font.regular,
                    fontSize: 18,
                    color: theme.ink,
                    minHeight: 44,
                  }}
                />
              </Surface>
              <Button
                label="Continue"
                disabled={!/^\d{1,10}$/.test(tag)}
                loading={busy}
                onPress={() => void accountStep()}
              />
            </>
          )}
          {!intent && step === "account" && pair && (
            <>
              {heading(
                side === "sell"
                  ? "STEP 3"
                  : pair.tagRequired
                    ? "STEP 5"
                    : "STEP 4",
                side === "buy"
                  ? "Which account will you pay from?"
                  : "Where should we send your money?",
                side === "buy"
                  ? "Choose an account in your name."
                  : "Choose a verified payout account.",
              )}
              {badge}
              {accounts
                .filter((b) =>
                  pairs.some(
                    (p) =>
                      p.asset === pair.asset &&
                      p.network === pair.network &&
                      p.country === b.country &&
                      p.currency === b.currency,
                  ),
                )
                .map((b) =>
                  option(
                    b.id,
                    b.bankName,
                    b.accountName + " · " + b.maskedNumber,
                    () => selectAccount(b),
                    <Icon name="bank" color={theme.tintInk} size={24} />,
                    b.currency,
                  ),
                )}
              {accounts.length === 0 && (
                <Label tone="muted">
                  You haven’t added a verified bank account yet.
                </Label>
              )}
              <Button
                label="Add bank account"
                secondary
                onPress={() => setStep("add")}
              />
            </>
          )}
          {!intent && step === "review" && pair && bank && (
            <>
              {heading(
                "REVIEW",
                "Review your setup",
                side === "buy"
                  ? "Check the destination before creating payment details."
                  : "Check the destination before creating a deposit address.",
              )}
              {badge}
              <Surface style={{ padding: 18, gap: 14 }}>
                {row(
                  "Amount",
                  side === "buy"
                    ? "Detected from fiat received"
                    : "Detected from crypto received",
                )}
                {row(side === "buy" ? "Pay from" : "Pay out to", bank.bankName)}
                {row("Account", bank.maskedNumber)}
                {row("Currency", pair.currency)}
                {side === "buy" && row("Receive at", address)}
                {side === "buy" && tag && row("Destination tag", tag)}
                {row("Rate and fees", "Calculated on confirmed receipt")}
              </Surface>
              <Surface
                style={{
                  backgroundColor: theme.buyCell,
                  padding: 13,
                  borderWidth: 0,
                }}
              >
                <Label tone="muted" size="small">
                  {side === "buy"
                    ? "Confirmed fiat is converted automatically and crypto is sent to this wallet."
                    : "Confirmed crypto is converted automatically and paid to this bank account."}
                </Label>
              </Surface>
              <Label tone="muted" size="caption">
                Demo terms only: provisional limits and fees apply. No real
                payment details or funds movement.
              </Label>
              <Button
                label={
                  side === "buy" ? "Get payment details" : "Get deposit address"
                }
                loading={busy}
                onPress={() => void issue()}
              />
            </>
          )}
          {intent && step === "instructions" && (
            <>
              {heading(
                side === "buy" ? "BANK TRANSFER" : "CRYPTO DEPOSIT",
                side === "buy"
                  ? "Send your payment"
                  : "Send " + intent.pair.asset + " on " + intent.pair.network,
                side === "buy"
                  ? "Transfer from your selected account. We detect the amount received."
                  : "We detect how much arrives. No amount entry needed.",
              )}
              {badge}
              <Surface style={{ padding: 18, gap: 14 }}>
                {side === "buy" ? (
                  <>
                    {row("Currency", intent.pair.currency)}
                    {row("Recipient", intent.instructions.accountName)}
                    {row("Bank", intent.instructions.bankName)}
                    {row("Account number", intent.instructions.accountNumber)}
                  </>
                ) : (
                  <>
                    {row("Network", intent.pair.network)}
                    <View
                      accessible
                      accessibilityLabel={
                        "QR code for the test " +
                        intent.pair.network +
                        " deposit address"
                      }
                      style={{ alignItems: "center", paddingVertical: 4 }}
                    >
                      <QRCode
                        value={intent.instructions.depositAddress}
                        size={174 * scale}
                        color={theme.ink}
                        backgroundColor={theme.panel}
                      />
                      <Label tone="muted" size="caption" style={{ marginTop: 9 }}>
                        Scan to use this test deposit address
                      </Label>
                    </View>
                    <Label selectable weight="bold" size="small">
                      {intent.instructions.depositAddress}
                    </Label>
                    {intent.instructions.tag &&
                      row("Destination tag", intent.instructions.tag)}
                  </>
                )}
                {row("Reference", intent.reference)}
              </Surface>
              <Button
                label={
                  side === "buy"
                    ? "Copy payment details"
                    : "Copy deposit address"
                }
                secondary
                onPress={() =>
                  void copy(
                    side === "buy"
                      ? [
                          intent.instructions.accountName,
                          intent.instructions.bankName,
                          intent.instructions.accountNumber,
                          intent.reference,
                        ].join("\n")
                      : intent.instructions.depositAddress,
                  )
                }
              />
              <Surface
                style={{
                  backgroundColor: theme.buyCell,
                  padding: 13,
                  borderWidth: 0,
                }}
              >
                <Label tone="muted" size="small">
                  Test only. These details cannot receive real money or crypto.
                  Rate and fees depend on confirmed funds. Details expire{" "}
                  {new Date(intent.expiresAt).toLocaleString()}.
                </Label>
              </Surface>
              <Button
                label="View payment status"
                onPress={() => setStep("status")}
              />
            </>
          )}
          {waiting && intent && (
            <View style={{ alignItems: "center", minHeight: 620 * scale }}>
              <Image
                accessible={false}
                source={receivedArt[side][intent.pair.asset][mode]}
                style={{ width: 358 * scale, height: 248 * scale }}
                contentFit="contain"
              />
              <Label
                accessibilityRole="header"
                weight="bold"
                style={{
                  fontSize: 24 * scale,
                  lineHeight: 34 * scale,
                  marginTop: 18 * scale,
                  textAlign: "center",
                }}
              >
                {intent.state === "detected"
                  ? "Payment detected"
                  : "Waiting for payment"}
              </Label>
              <Label
                tone="muted"
                accessibilityLiveRegion="polite"
                style={{
                  fontSize: 14 * scale,
                  marginTop: 12 * scale,
                  textAlign: "center",
                }}
              >
                {intent.state === "detected"
                  ? "We’re confirming your received funds."
                  : side === "buy"
                    ? "We’re checking for your bank transfer."
                    : "We’re checking for your crypto deposit."}
              </Label>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  side === "buy"
                    ? "View transfer details"
                    : "View deposit details"
                }
                onPress={() => setStep("instructions")}
                style={{
                  minHeight: 44,
                  marginTop: "auto",
                  justifyContent: "center",
                }}
              >
                <Label tone="muted" style={{ fontSize: 13 }}>
                  {side === "buy"
                    ? "View transfer details"
                    : "View deposit details"}
                </Label>
              </Pressable>
            </View>
          )}
          {success && intent?.terms && (
            <>
              <Image
                accessible={false}
                source={mode === "dark" ? successDark : successLight}
                style={{
                  width: 144 * scale,
                  height: 132 * scale,
                  alignSelf: "center",
                }}
                contentFit="contain"
              />
              <Label
                accessibilityRole="header"
                weight="bold"
                style={{
                  fontSize: 30 * scale,
                  lineHeight: 36 * scale,
                  textAlign: "center",
                  marginTop: 9 * scale,
                }}
              >
                Transaction Successful!
              </Label>
              <Label
                tone="muted"
                style={{ fontSize: 15 * scale, textAlign: "center" }}
              >
                Your{" "}
                {side === "buy"
                  ? "crypto was sent to your wallet."
                  : "payout was sent to your bank account."}
              </Label>
              <Surface
                style={{
                  marginTop: 41 * scale,
                  padding: 18 * scale,
                  gap: 13 * scale,
                  alignItems: "center",
                }}
              >
                <Label weight="bold" style={{ fontSize: 28 * scale }}>
                  {fiatText(
                    side === "buy"
                      ? intent.terms.received
                      : intent.terms.delivered,
                  )}
                </Label>
                <Label weight="bold" style={{ fontSize: 15 * scale }}>
                  You {side === "buy" ? "bought" : "sold"}{" "}
                  {moneyText(
                    side === "buy"
                      ? intent.terms.delivered
                      : intent.terms.received,
                  )}{" "}
                  {intent.pair.asset}
                </Label>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 7 }}
                >
                  <Image
                    accessible={false}
                    source={mode === "dark" ? networkDark : networkLight}
                    style={{ width: 13, height: 13 }}
                    contentFit="contain"
                  />
                  <Label tone="muted" style={{ fontSize: 13 * scale }}>
                    {intent.pair.network}
                  </Label>
                </View>
                <Label tone="muted" style={{ fontSize: 13 * scale }}>
                  {completedTime(intent.completedAt!)}
                </Label>
                <View
                  style={{
                    flexDirection: "row",
                    alignSelf: "stretch",
                    marginTop: 23 * scale,
                  }}
                >
                  <View
                    style={{
                      position: "absolute",
                      top: 12 * scale,
                      left: "16%",
                      right: "16%",
                      height: 3,
                      backgroundColor: "#8FB529",
                    }}
                  />
                  {(side === "buy"
                    ? [
                        "Payment\nreceived",
                        "Payment\nconfirmed",
                        "Crypto\nsent",
                      ]
                    : ["Crypto\nreceived", "Deposit\nconfirmed", "Fiat\npaid"]
                  ).map((label) => (
                    <View
                      key={label}
                      style={{ flex: 1, alignItems: "center", gap: 10 }}
                    >
                      <View
                        style={{
                          width: 25 * scale,
                          height: 25 * scale,
                          borderRadius: 14,
                          borderWidth: 3,
                          borderColor: "#8FB529",
                          backgroundColor: "#405E1B",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Icon name="tick" color="#E8FFD0" size={14 * scale} />
                      </View>
                      <Label
                        weight="bold"
                        style={{ fontSize: 12 * scale, textAlign: "center" }}
                      >
                        {label}
                      </Label>
                    </View>
                  ))}
                </View>
              </Surface>
              <View
                style={{ flexDirection: "row", gap: 10, marginTop: 53 * scale }}
              >
                <Button
                  label="View Details"
                  secondary
                  leading={
                    <Image
                      accessible={false}
                      source={mode === "dark" ? receiptDark : receiptLight}
                      style={{ width: 18, height: 18 }}
                      contentFit="contain"
                    />
                  }
                  style={{ flex: 1, minHeight: 55 * scale }}
                  onPress={() => setStep("receipt")}
                />
                <Button
                  label="Done"
                  style={{ flex: 1, minHeight: 55 * scale }}
                  onPress={back}
                />
              </View>
            </>
          )}
          {intent && step === "status" && !waiting && !success && (
            <>
              {heading(
                intent.state === "processing"
                  ? "CONFIRMED FUNDS"
                  : "PAYMENT STATUS",
                (
                  {
                    processing:
                      side === "buy"
                        ? "Sending your " + intent.pair.asset
                        : intent.payoutStatus === "queued"
                          ? "Preparing your fiat payout"
                          : intent.payoutReference
                            ? "Payout pending"
                            : intent.conversionReference
                              ? "Preparing your fiat payout"
                          : "Converting your " + intent.pair.asset,
                    expired: "Payment details expired",
                    under_review:
                      intent.reason === "payout_returned"
                        ? "Payout returned"
                        : intent.reason === "payout_under_review"
                          ? "Payout needs review"
                        : intent.reason === "deposit_partial"
                        ? "Partial deposit needs review"
                        : intent.reason === "deposit_reorg"
                          ? "Deposit confirmation changed"
                          : intent.reason === "deposit_mismatch"
                            ? "Deposit needs review"
                            : "Your payment needs review",
                    failed:
                      side === "sell" ? "Payout failed" : "Delivery failed",
                    delivery_unknown:
                      side === "sell"
                        ? "We’re checking your payout"
                        : "We’re checking your delivery",
                  } as Record<string, string>
                )[intent.state] ?? "Checking your payment",
                intent.state === "processing"
                  ? side === "sell" && intent.payoutReference
                    ? "Your bank payout was submitted. We will update this trade when the provider confirms the final result."
                    : intent.conversionReference
                      ? "Conversion is confirmed. We’re preparing your payout and will update this trade when it is confirmed."
                    : "Your confirmed funds are being converted. We will update this trade when delivery is confirmed."
                  : intent.state === "expired"
                    ? "Do not send funds to expired details. If you already sent funds, keep your reference and contact support."
                    : "Keep your reference. Do not create a duplicate transfer or send again.",
              )}
              {badge}
              <Surface>
                {row("Reference", intent.reference)}
                {intent.terms &&
                  row(
                    "Confirmed received",
                    moneyText(intent.terms.received) +
                      " " +
                      (side === "buy"
                        ? intent.pair.currency
                        : intent.pair.asset),
                  )}
              </Surface>
              <Button
                label="Refresh payment status"
                secondary
                loading={busy}
                onPress={() =>
                  void action(async () => accept(await readReceived(intent.id)))
                }
              />
              <Button label="Back to Home" secondary onPress={back} />
            </>
          )}
          {intent && step === "receipt" && intent.terms && (
            <>
              {heading("CONFIRMED", "Your confirmed receipt")}
              {badge}
              <Surface style={{ gap: 16 }}>
                {row(
                  side === "buy" ? "Fiat received" : "Crypto received",
                  moneyText(intent.terms.received) +
                    " " +
                    (side === "buy" ? intent.pair.currency : intent.pair.asset),
                )}
                {row(
                  side === "buy" ? "Crypto delivered" : "Fiat paid",
                  moneyText(intent.terms.delivered) +
                    " " +
                    (side === "buy" ? intent.pair.asset : intent.pair.currency),
                )}
                {row(
                  "Applied rate",
                  intent.terms.price +
                    " " +
                    intent.pair.currency +
                    " / " +
                    intent.pair.asset,
                )}
                {row("Fee", fiatText(intent.terms.fee))}
                {row("Network", intent.pair.network)}
                {row(
                  "Bank",
                  intent.bank.bankName + " · " + intent.bank.maskedNumber,
                )}
                {intent.setup.address &&
                  row("Receiving address", intent.setup.address)}
                {intent.setup.tag && row("Destination tag", intent.setup.tag)}
                {row("Reference", intent.reference)}
                {row("Receipt reference", intent.terms.receiptReference)}
                {row(
                  "Conversion reference",
                  intent.conversionReference ?? "Pending conversion",
                )}
                {row(
                  side === "sell" ? "Payout reference" : "Delivery reference",
                  side === "sell"
                    ? intent.payoutReference ?? "Pending"
                    : intent.deliveryReference ?? "Pending",
                )}
                {side === "sell" &&
                  row("Payout status", intent.payoutStatus ?? "Pending")}
                {row(
                  "Completed",
                  intent.completedAt
                    ? new Date(intent.completedAt).toLocaleString()
                    : "Not completed",
                )}
              </Surface>
              <Button
                label="Back to success"
                onPress={() => setStep("status")}
              />
              {intent.state === "completed" && (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={downloading === "pdf" ? "Preparing PDF…" : "Download PDF"}
                      secondary
                      disabled={!!downloading}
                      onPress={() => void download("pdf")}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={downloading === "image" ? "Preparing image…" : "Download image"}
                      secondary
                      disabled={!!downloading}
                      onPress={() => void download("image")}
                    />
                  </View>
                </View>
              )}
            </>
          )}
          {!!copied && (
            <Label accessibilityLiveRegion="polite" tone="muted" size="small">
              {copied}
            </Label>
          )}
          {!!error && (
            <Surface>
              <Label accessibilityRole="alert" tone="error" size="small">
                {error}
              </Label>
              <Button
                label="Retry status"
                secondary
                onPress={() =>
                  intent
                    ? void action(async () =>
                        accept(await readReceived(intent.id)),
                      )
                    : void load()
                }
              />
            </Surface>
          )}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch trade theme"
          onPress={onTheme}
          style={{
            position: "absolute",
            right: success ? 8 : 52,
            top: success ? 0 : 6,
            padding: 8,
            minHeight: 36,
            minWidth: 36,
          }}
        >
          <Icon
            name={mode === "dark" ? "sun" : "moon"}
            size={14}
            color={theme.tintInk}
          />
        </Pressable>
        <Overlay
          visible={help}
          title="Trade help"
          onClose={() => setHelp(false)}
        >
          <Label tone="muted">
            No amount entry is needed. The system calculates the trade from
            confirmed received funds. Keep your reference if you need support.
            This environment uses test payments only.
          </Label>
        </Overlay>
      </View>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 400, alignSelf: "center" },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 25,
    paddingTop: 22,
    paddingBottom: 28,
    gap: 12,
  },
  option: {
    minHeight: 72,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  badge: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  detail: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 14,
    minHeight: 26,
  },
});

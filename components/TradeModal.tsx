/**
 * TradeModal.tsx - Jupiter swap ticket for TokenDetails.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This component renders trade UI only. It does not call Jupiter, Solana RPC,
 * Supabase, or Privy directly; useSwap owns that orchestration.
 *
 * OOP: Encapsulation
 * Amount input state, bottom-sheet layout, status copy, and card composition
 * stay hidden behind visible/token/onClose props.
 */

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import NetworkChip from "./ui/NetworkChip";
import PrimaryButton from "./ui/PrimaryButton";
import SectionCard from "./ui/SectionCard";
import StatPill from "./ui/StatPill";
import { useSwap } from "../hooks/useSwap";
import { useTheme } from "../theme";
import { Token } from "../types/token";
import { TradeStatus } from "../types/trade";

type TradeModalProps = {
  visible: boolean;
  token: Token;
  onClose: () => void;
};

const LOADING_STATUSES: TradeStatus[] = [
  "validating_wallet",
  "fetching_quote",
  "awaiting_signature",
  "broadcasting",
  "confirming",
];

const shortAddress = (address: string | null): string => {
  if (!address) {
    return "No wallet";
  }

  return address.length <= 12
    ? address
    : `${address.slice(0, 4)}...${address.slice(-4)}`;
};

const shortSignature = (signature: string): string =>
  signature.length <= 12
    ? signature
    : `${signature.slice(0, 4)}...${signature.slice(-4)}`;

const formatPriceImpact = (value: number | null | undefined): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "Unavailable";
  }

  return `${value.toFixed(3)}%`;
};

const formatSlippage = (slippageBps: number): string =>
  `${(slippageBps / 100).toFixed(2)}%`;

const statusMessageByStatus: Record<TradeStatus, string> = {
  idle: "Enter a SOL amount for a real quote.",
  validating_wallet: "Validating wallet and network.",
  fetching_quote: "Fetching Jupiter route.",
  quote_ready: "Route ready for review.",
  awaiting_signature: "Awaiting Privy wallet signature.",
  broadcasting: "Broadcasting signed transaction.",
  confirming: "Confirming on Solana.",
  success: "Trade confirmed.",
  error: "Trade could not continue.",
};

const getStatusTextClass = (status: TradeStatus): string => {
  if (status === "success") {
    return "text-emerald-300";
  }

  if (status === "error") {
    return "text-red-300";
  }

  if (status === "quote_ready") {
    return "text-emerald-200";
  }

  return "text-neutral-200";
};

/**
 * TradeModal - Renders the TokenDetails trading ticket.
 *
 * WHAT it does:
 * Shows From, To, Route, status, errors, warnings, and real success details.
 *
 * WHY it exists:
 * TokenDetails needs a focused trade surface without owning transaction logic.
 *
 * HOW it connects to trading:
 * It delegates quote and execution side effects to useSwap and renders state.
 */
const TradeModal: React.FC<TradeModalProps> = ({ visible, token, onClose }) => {
  const { colors } = useTheme();
  const [amountText, setAmountText] = useState("");
  const {
    status,
    quote,
    result,
    error,
    warning,
    walletAddress,
    network,
    fetchQuote,
    executeSwap,
    reset,
  } = useSwap(token);
  const isLoading = LOADING_STATUSES.includes(status);
  const canRequestQuote = amountText.trim().length > 0 && !isLoading;
  const canClose = !isLoading;
  const networkLabel = network === "mainnet" ? "Solana Mainnet" : "Solana Devnet";

  useEffect(() => {
    if (!visible) {
      setAmountText("");
      reset();
    }
  }, [reset, visible]);

  const handleClose = (): void => {
    if (canClose) {
      onClose();
    }
  };

  const handleOpenExplorer = (): void => {
    if (result?.signature) {
      void Linking.openURL(result.explorerUrl);
    }
  };

  /**
   * handleAmountTextChange - Keeps quote state tied to the typed SOL amount.
   *
   * WHAT it does:
   * Clears quote/error/success state when the user edits the amount after a
   * completed quote attempt.
   *
   * WHY it exists:
   * A Jupiter quote is valid for the exact amount requested. Confirming after
   * editing the amount would be stale and confusing.
   *
   * HOW it connects to trading:
   * useSwap.reset returns the state machine to idle, forcing a new Get quote
   * before any Privy signing can happen.
   */
  const handleAmountTextChange = (nextAmountText: string): void => {
    setAmountText(nextAmountText);

    if (status === "quote_ready" || status === "error" || status === "success") {
      reset();
    }
  };

  /**
   * renderPrimaryAction - Chooses one honest trade action.
   *
   * WHAT it does:
   * Maps the current hook status to quote, confirm, retry, or done actions.
   *
   * WHY it exists:
   * The modal must never show success or confirmation before a real state
   * transition from useSwap.
   *
   * HOW it preserves safety:
   * Buttons call only fetchQuote, executeSwap, or close handlers.
   */
  const renderPrimaryAction = (): React.ReactElement => {
    if (status === "quote_ready" && quote) {
      return (
        <PrimaryButton
          label="Confirm trade"
          helperText="Privy signature required"
          loading={isLoading}
          onPress={executeSwap}
        />
      );
    }

    if (status === "success") {
      return (
        <PrimaryButton
          label="Done"
          variant="secondary"
          onPress={handleClose}
        />
      );
    }

    if (status === "error") {
      return (
        <PrimaryButton
          label="Try quote again"
          variant={canRequestQuote ? "primary" : "ghost"}
          disabled={!canRequestQuote}
          onPress={() => fetchQuote(amountText)}
        />
      );
    }

    return (
      <PrimaryButton
        label={isLoading ? statusMessageByStatus[status] : "Get quote"}
        helperText={networkLabel}
        disabled={!canRequestQuote}
        loading={isLoading}
        onPress={() => fetchQuote(amountText)}
      />
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <View className="flex-1 justify-end bg-black/80">
        <View className="max-h-[92%] rounded-t-[28px] border border-white/10 bg-neutral-950 px-5 pt-4 shadow-2xl">
          <View className="items-center mb-4">
            <View className="h-1.5 w-12 rounded-full bg-neutral-700" />
          </View>

          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-4">
              <View className="flex-row items-center">
                <NetworkChip label={network === "mainnet" ? "MAINNET" : "DEVNET"} />
                <View className="ml-2 rounded-full border border-white/10 bg-neutral-900 px-3 py-1.5">
                  <Text className="text-neutral-300 text-[11px] font-extrabold">
                    {shortAddress(walletAddress)}
                  </Text>
                </View>
              </View>
              <Text className="text-white text-2xl font-extrabold mt-3">
                Buy {token.symbol}
              </Text>
              <Text className="text-neutral-400 text-sm mt-1">
                Jupiter route builds only after Get quote.
              </Text>
            </View>

            <TouchableOpacity
              className={`w-10 h-10 rounded-full items-center justify-center ${
                canClose ? "bg-neutral-900" : "bg-neutral-900/40"
              }`}
              disabled={!canClose}
              onPress={handleClose}
              activeOpacity={0.8}
            >
              <Text className="text-neutral-300 text-xl leading-none">x</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 28 }}
          >
            <SectionCard className="mt-5 border-white/10 bg-neutral-900">
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-neutral-500 text-xs font-bold uppercase">
                    From
                  </Text>
                  <Text className="text-white text-lg font-extrabold mt-1">
                    SOL
                  </Text>
                </View>
                <Text className="text-neutral-400 text-xs font-bold">
                  Amount
                </Text>
              </View>

              <TextInput
                className="mt-4 h-16 rounded-2xl border border-white/10 bg-neutral-950 px-4 text-white text-2xl font-extrabold"
                keyboardType="decimal-pad"
                editable={!isLoading && status !== "success"}
                placeholder="0.01"
                placeholderTextColor={colors.text.muted}
                selectionColor={colors.accent.positive}
                value={amountText}
                onChangeText={handleAmountTextChange}
              />
            </SectionCard>

            <SectionCard className="mt-3 border-white/10 bg-neutral-900">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-neutral-500 text-xs font-bold uppercase">
                    To
                  </Text>
                  <Text className="text-white text-lg font-extrabold mt-1">
                    {token.symbol}
                  </Text>
                  <Text className="text-neutral-500 text-xs font-bold mt-1">
                    {token.name}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-neutral-500 text-xs font-bold uppercase">
                    Estimate
                  </Text>
                  <Text className="text-white text-sm font-extrabold mt-1">
                    {quote
                      ? `${quote.outputAmountText} ${quote.outputTokenSymbol}`
                      : "Quote first"}
                  </Text>
                </View>
              </View>
            </SectionCard>

            <SectionCard className="mt-3 border-white/10 bg-neutral-900">
              <View className="flex-row items-center">
                {isLoading ? (
                  <ActivityIndicator
                    color={colors.activityIndicator}
                    size="small"
                  />
                ) : null}
                <Text
                  className={`text-sm font-extrabold ${isLoading ? "ml-2" : ""} ${getStatusTextClass(
                    status,
                  )}`}
                >
                  {statusMessageByStatus[status]}
                </Text>
              </View>

              <View className="flex-row mt-4">
                <StatPill
                  label="State"
                  value={status.split("_").join(" ")}
                  tone={status === "success" ? "positive" : status === "error" ? "warning" : "neutral"}
                  className="flex-1 mr-2"
                />
                <StatPill
                  label="Network"
                  value={networkLabel}
                  tone="positive"
                  className="flex-1 ml-2"
                />
              </View>
            </SectionCard>

            <SectionCard className="mt-3 border-white/10 bg-neutral-900">
              <View className="flex-row items-center justify-between">
                <Text className="text-white text-base font-extrabold">
                  Route
                </Text>
                <Text className="text-neutral-500 text-xs font-bold">
                  Jupiter
                </Text>
              </View>

              {quote ? (
                <View className="mt-4">
                  <View className="flex-row">
                    <StatPill
                      label="Impact"
                      value={formatPriceImpact(quote.priceImpactPct)}
                      className="flex-1 mr-2"
                    />
                    <StatPill
                      label="Slippage"
                      value={formatSlippage(quote.slippageBps)}
                      className="flex-1 ml-2"
                    />
                  </View>
                  <View className="mt-3 rounded-xl border border-white/10 bg-neutral-950 px-3 py-3">
                    <Text className="text-neutral-500 text-xs font-bold uppercase">
                      Path
                    </Text>
                    <Text className="text-neutral-200 text-sm font-bold mt-1">
                      {quote.routeSummary}
                    </Text>
                  </View>
                  <View className="mt-3 flex-row">
                    <StatPill
                      label="Router"
                      value={quote.router ?? "Jupiter"}
                      className="flex-1 mr-2"
                    />
                    <StatPill
                      label="Mode"
                      value={quote.mode ?? "order"}
                      className="flex-1 ml-2"
                    />
                  </View>
                </View>
              ) : (
                <Text className="text-neutral-500 text-sm mt-3">
                  A real route appears only after Jupiter returns a quote.
                </Text>
              )}
            </SectionCard>

            {error ? (
              <View className="mt-3 rounded-2xl border border-red-400/25 bg-red-500/10 px-4 py-4">
                <Text className="text-red-200 text-xs font-extrabold uppercase">
                  {error.code}
                </Text>
                <Text className="text-red-100 text-sm leading-5 mt-1">
                  {error.message}
                </Text>
              </View>
            ) : null}

            {warning ? (
              <View className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-400/10 px-4 py-4">
                <Text className="text-amber-200 text-sm leading-5">
                  {warning}
                </Text>
              </View>
            ) : null}

            {result && status === "success" ? (
              <View className="mt-3 rounded-2xl border border-emerald-300/25 bg-emerald-400/10 px-4 py-4">
                <Text className="text-emerald-200 text-sm font-extrabold">
                  Transaction {shortSignature(result.signature)}
                </Text>
                <Text className="text-emerald-100/80 text-xs leading-4 mt-1">
                  Activity logged: {result.activityLogged ? "yes" : "no"}
                </Text>
                <TouchableOpacity
                  className="mt-3 h-11 rounded-xl border border-emerald-300/30 items-center justify-center"
                  onPress={handleOpenExplorer}
                  activeOpacity={0.8}
                >
                  <Text className="text-emerald-100 text-sm font-extrabold">
                    Open explorer
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View className="mt-5">{renderPrimaryAction()}</View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export default TradeModal;

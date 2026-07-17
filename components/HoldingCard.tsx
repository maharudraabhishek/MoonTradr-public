/**
 * HoldingCard.tsx - Presentational row for one real wallet holding.
 */

import React, { useState } from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { Holding } from "../types/portfolio";

type HoldingCardProps = {
  holding: Holding;
  onPress?: () => void;
};

const formatUsd = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) {
    return "$0.00";
  }

  if (value >= 1) {
    return `$${value.toLocaleString("en-US", {
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    })}`;
  }

  if (value >= 0.01) {
    return `$${value.toFixed(4)}`;
  }

  return `$${value.toPrecision(3)}`;
};

const formatTokenAmount = (amount: number): string => {
  if (!Number.isFinite(amount) || amount === 0) {
    return "0";
  }

  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(2)}M`;
  }

  if (amount >= 1_000) {
    return `${(amount / 1_000).toFixed(2)}K`;
  }

  if (amount >= 1) {
    return amount.toLocaleString("en-US", { maximumFractionDigits: 4 });
  }

  return amount.toPrecision(4);
};

const formatSolAmount = (amount: number): string =>
  amount.toLocaleString("en-US", {
    maximumFractionDigits: 4,
    minimumFractionDigits: 2,
  });

const getSubtitle = (holding: Holding): string => {
  if (holding.symbol === "SOL") {
    return "Native SOL - Devnet";
  }

  return `${holding.symbol} - ${formatTokenAmount(holding.amount)} ${holding.symbol}`;
};

const HoldingCard: React.FC<HoldingCardProps> = ({ holding, onPress }) => {
  const [imageFailed, setImageFailed] = useState(false);
  const isSol = holding.symbol === "SOL";
  const amountText = isSol
    ? `${formatSolAmount(holding.amount)} SOL`
    : `${formatTokenAmount(holding.amount)} ${holding.symbol}`;
  const movementText =
    holding.change24h !== 0
      ? `${holding.change24h > 0 ? "+" : ""}${holding.change24h.toFixed(2)}%`
      : "Devnet RPC";
  const movementClass =
    holding.change24h > 0
      ? "text-emerald-400"
      : holding.change24h < 0
        ? "text-orange-400"
        : "text-[#6B7280]";

  return (
    <TouchableOpacity
      className="min-h-[88px] flex-row items-center border-b border-[#111827] bg-black px-5 py-4 active:bg-[#050816]"
      disabled={!onPress}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {!imageFailed && holding.logoURI ? (
        <Image
          source={{ uri: holding.logoURI }}
          className="h-14 w-14 rounded-full bg-[#111827]"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <View className="h-14 w-14 rounded-full bg-[#111827] items-center justify-center">
          <Text className="text-lg font-extrabold text-white">
            {holding.symbol.charAt(0).toUpperCase() || "?"}
          </Text>
        </View>
      )}

      <View className="ml-3 flex-1 pr-3">
        <Text className="text-base font-extrabold text-white" numberOfLines={1}>
          {holding.name}
        </Text>
        <Text className="mt-1 text-sm font-semibold text-[#8B95A7]" numberOfLines={1}>
          {getSubtitle(holding)}
        </Text>
        <Text className="mt-1 text-xs font-semibold text-[#6B7280]" numberOfLines={1}>
          {amountText}
        </Text>
      </View>

      <View className="items-end">
        <Text className="text-base font-extrabold text-white">
          {formatUsd(holding.valueUsd)}
        </Text>
        <Text className={`mt-1 text-xs font-bold ${movementClass}`}>
          {movementText}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export default HoldingCard;

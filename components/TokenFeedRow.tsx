/**
 * TokenFeedRow.tsx - MoonTradr live token feed row.
 *
 * This component renders a real Token object only. It does not fetch, filter,
 * sort, navigate, or create placeholder market data.
 */

import React, { useState } from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Sparkline from "./Sparkline";
import { Token } from "../types/token";

type TokenFeedRowProps = {
  token: Token;
  onPress: (token: Token) => void;
  sparklinePoints?: number[];
};

const formatCompactUsd = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) {
    return "-";
  }

  if (value >= 1_000_000_000) {
    return `$${(value / 1_000_000_000).toFixed(2)}B`;
  }

  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }

  if (value >= 1_000) {
    return `$${(value / 1_000).toFixed(2)}K`;
  }

  return `$${value.toFixed(2)}`;
};

const formatPercent = (value: number): string => {
  if (!Number.isFinite(value)) {
    return "-";
  }

  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
};

const getTrend = (priceChange24h: number): "up" | "down" | "flat" => {
  if (priceChange24h > 0) {
    return "up";
  }

  if (priceChange24h < 0) {
    return "down";
  }

  return "flat";
};

const TokenFeedRow: React.FC<TokenFeedRowProps> = ({
  token,
  onPress,
  sparklinePoints = [],
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  const hasPriceChange = Number.isFinite(token.priceChange24h);
  const isPositive = !hasPriceChange || token.priceChange24h >= 0;
  const movementClass = !hasPriceChange
    ? "text-[#6B7280]"
    : isPositive
      ? "text-emerald-400"
      : "text-orange-400";
  const movementColor = isPositive ? "#34D399" : "#FB923C";

  return (
    <TouchableOpacity
      className="min-h-[104px] flex-row items-center border-b border-[#111827] bg-black px-4 py-4 active:bg-[#050816]"
      onPress={() => onPress(token)}
      activeOpacity={0.78}
    >
      <View className="mr-3 items-center">
        <View className="h-4 w-4 rounded-full bg-[#9945FF] items-center justify-center">
          <View className="h-1.5 w-1.5 rounded-full bg-[#14F195]" />
        </View>
        {token.rank ? (
          <Text className="mt-2 text-[10px] font-bold text-[#6B7280]">
            #{token.rank}
          </Text>
        ) : null}
      </View>

      <View className="relative">
        {!imageFailed && token.logoURI ? (
          <Image
            source={{ uri: token.logoURI }}
            className="h-14 w-14 rounded-full bg-[#111827]"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View className="h-14 w-14 rounded-full bg-[#111827] items-center justify-center">
            <Text className="text-xl font-extrabold text-white">
              {token.symbol.charAt(0).toUpperCase() || "?"}
            </Text>
          </View>
        )}
      </View>

      <View className="ml-3 flex-1 pr-3">
        <Text
          className="text-[20px] font-extrabold uppercase text-white"
          numberOfLines={1}
        >
          {token.symbol}
        </Text>
        <Text className="mt-1 text-xs font-semibold text-[#6B7280]" numberOfLines={1}>
          {token.name}
        </Text>
      </View>

      <View className="mr-3 w-[86px] items-center">
        <Sparkline
          points={sparklinePoints}
          width={86}
          height={36}
          trend={getTrend(token.priceChange24h)}
        />
      </View>

      <View className="min-w-[88px] items-end">
        <Text className="text-[18px] font-extrabold text-white" numberOfLines={1}>
          {formatCompactUsd(token.marketCap)}
        </Text>
        <View className="mt-1 flex-row items-center">
          {hasPriceChange ? (
            <Ionicons
              name="triangle"
              size={9}
              color={movementColor}
              style={{ transform: [{ rotate: isPositive ? "0deg" : "180deg" }] }}
            />
          ) : null}
          <Text className={`ml-1 text-sm font-extrabold ${movementClass}`}>
            {formatPercent(token.priceChange24h)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default React.memo(TokenFeedRow);

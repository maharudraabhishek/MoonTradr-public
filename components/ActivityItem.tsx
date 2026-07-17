/**
 * ActivityItem.tsx - Presentational row for one real wallet activity.
 *
 * Rows come from Supabase `user_activities`. This component never creates
 * placeholder activity, social feed, or fake trade history.
 */

import React, { useState } from "react";
import { Image, Text, View } from "react-native";
import { Activity, ActivityType } from "../types/portfolio";

type ActivityItemProps = {
  activity: Activity;
};

const formatUsd = (value: number | null | undefined): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "-";
  }

  return `$${value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`;
};

const formatAmount = (amount: number): string => {
  if (!Number.isFinite(amount) || amount === 0) {
    return "0";
  }

  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(2)}M`;
  }

  if (amount >= 1_000) {
    return `${(amount / 1_000).toFixed(2)}K`;
  }

  return amount.toLocaleString("en-US", { maximumFractionDigits: 4 });
};

const formatTimestamp = (createdAt: string): string => {
  const date = new Date(createdAt);

  if (Number.isNaN(date.getTime())) {
    return "Time unavailable";
  }

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const shortSignature = (signature: string | null | undefined): string | null => {
  if (!signature) {
    return null;
  }

  if (signature.length <= 10) {
    return signature;
  }

  return `${signature.slice(0, 4)}...${signature.slice(-4)}`;
};

const getTypeClasses = (
  type: ActivityType,
): { badge: string; text: string; label: string } => {
  if (type === "buy") {
    return {
      badge: "border-emerald-400/25 bg-emerald-400/10",
      text: "text-emerald-300",
      label: "BUY",
    };
  }

  if (type === "sell") {
    return {
      badge: "border-orange-400/25 bg-orange-400/10",
      text: "text-orange-300",
      label: "SELL",
    };
  }

  return {
    badge: "border-amber-300/25 bg-amber-300/10",
    text: "text-amber-200",
    label: "TRANSFER",
  };
};

const ActivityItem: React.FC<ActivityItemProps> = ({ activity }) => {
  const [imageFailed, setImageFailed] = useState(false);
  const typeClasses = getTypeClasses(activity.type);
  const signature = shortSignature(activity.txSignature);

  return (
    <View className="min-h-[86px] flex-row items-center border-b border-[#111827] bg-black px-5 py-4">
      {!imageFailed && activity.tokenLogoURI ? (
        <Image
          source={{ uri: activity.tokenLogoURI }}
          className="h-12 w-12 rounded-full bg-[#111827]"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <View className="h-12 w-12 rounded-full bg-[#111827] items-center justify-center">
          <Text className="text-base font-extrabold text-white">
            {activity.tokenSymbol.charAt(0).toUpperCase() || "?"}
          </Text>
        </View>
      )}

      <View className="ml-3 flex-1 pr-3">
        <View className="flex-row items-center">
          <View className={`rounded-full border px-2.5 py-1 ${typeClasses.badge}`}>
            <Text className={`text-[10px] font-extrabold ${typeClasses.text}`}>
              {typeClasses.label}
            </Text>
          </View>
          <Text className="ml-2 text-[11px] font-semibold text-[#6B7280]">
            {formatTimestamp(activity.createdAt)}
          </Text>
        </View>
        <Text className="mt-1 text-base font-extrabold text-white" numberOfLines={1}>
          {activity.tokenSymbol}
        </Text>
        <Text className="mt-0.5 text-xs font-semibold text-[#8B95A7]" numberOfLines={1}>
          {signature ? `Tx ${signature}` : "Transaction unavailable"}
        </Text>
      </View>

      <View className="items-end">
        <Text className="text-base font-extrabold text-white">
          {formatAmount(activity.amount)}
        </Text>
        <Text className="mt-1 text-xs font-semibold text-[#8B95A7]">
          {formatUsd(activity.valueUsd)}
        </Text>
      </View>
    </View>
  );
};

export default ActivityItem;

/**
 * StatPill.tsx - Compact label/value badge.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This primitive only renders one small label/value pair.
 *
 * OOP: Encapsulation
 * Typography, border, and truncation choices stay inside the pill.
 */

import React from "react";
import { Text, View } from "react-native";

type StatPillTone = "neutral" | "positive" | "warning";

type StatPillProps = {
  label: string;
  value: string;
  tone?: StatPillTone;
  className?: string;
};

const getToneClasses = (tone: StatPillTone): string => {
  if (tone === "positive") {
    return "border-emerald-400/25 bg-emerald-400/10";
  }

  if (tone === "warning") {
    return "border-amber-300/25 bg-amber-400/10";
  }

  return "border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-neutral-800";
};

const getValueClasses = (tone: StatPillTone): string => {
  if (tone === "positive") {
    return "text-emerald-300";
  }

  if (tone === "warning") {
    return "text-amber-200";
  }

  return "text-neutral-950 dark:text-white";
};

/**
 * StatPill - Renders dense wallet/trading metadata.
 *
 * WHAT it does:
 * Displays a short label and value in one compact card.
 *
 * WHY it exists:
 * Trading screens need scan-friendly metadata like holdings count, activity
 * count, route status, and wallet readiness.
 *
 * HOW it stays generic:
 * The caller supplies plain strings; the pill has no domain-specific logic.
 */
const StatPill: React.FC<StatPillProps> = ({
  label,
  value,
  tone = "neutral",
  className,
}) => (
  <View className={`rounded-xl border px-3 py-2 ${getToneClasses(tone)} ${className ?? ""}`}>
    <Text className="text-neutral-500 dark:text-neutral-400 text-[10px] font-bold uppercase">
      {label}
    </Text>
    <Text
      className={`text-sm font-extrabold mt-0.5 ${getValueClasses(tone)}`}
      numberOfLines={1}
    >
      {value}
    </Text>
  </View>
);

export default StatPill;

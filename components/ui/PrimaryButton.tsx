/**
 * PrimaryButton.tsx - Shared MoonTradr action button.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This primitive only renders a pressable action. It does not know about
 * navigation, wallets, trading, APIs, or app-specific side effects.
 *
 * OOP: Encapsulation
 * Button sizing, disabled styling, loading layout, and variant classes stay
 * inside this component while callers pass a small props contract.
 */

import React from "react";
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type PrimaryButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: PrimaryButtonVariant;
  helperText?: string;
  className?: string;
};

const getButtonClasses = (
  variant: PrimaryButtonVariant,
  disabled: boolean,
): string => {
  if (disabled) {
    return "bg-neutral-800 border-neutral-700";
  }

  if (variant === "secondary") {
    return "bg-white border-white active:bg-neutral-200";
  }

  if (variant === "ghost") {
    return "bg-neutral-900 border-white/10 active:bg-neutral-800";
  }

  if (variant === "danger") {
    return "bg-red-500 border-red-400 active:bg-red-400";
  }

  return "bg-emerald-400 border-emerald-300 active:bg-emerald-300";
};

const getLabelClasses = (
  variant: PrimaryButtonVariant,
  disabled: boolean,
): string => {
  if (disabled) {
    return "text-neutral-500";
  }

  if (variant === "primary" || variant === "secondary") {
    return "text-neutral-950";
  }

  return "text-white";
};

/**
 * PrimaryButton - Renders a high-contrast reusable CTA.
 *
 * WHAT it does:
 * Shows one accessible touch target with optional loading and helper copy.
 *
 * WHY it exists:
 * Block 5.5 needs a consistent neon-green primary action across trading and
 * portfolio surfaces without duplicating class strings.
 *
 * HOW it connects to screens:
 * Screens pass label/onPress state; this component renders only the button UI.
 */
const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  label,
  onPress,
  disabled = false,
  loading = false,
  variant = "primary",
  helperText,
  className,
}) => {
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      className={`min-h-14 rounded-2xl border px-5 py-3 items-center justify-center ${getButtonClasses(
        variant,
        isDisabled,
      )} ${className ?? ""}`}
      disabled={isDisabled}
      onPress={onPress}
      activeOpacity={0.86}
    >
      <View className="flex-row items-center justify-center">
        {loading ? <ActivityIndicator size="small" color="#A3A3A3" /> : null}
        <Text
          className={`text-base font-extrabold ${loading ? "ml-3" : ""} ${getLabelClasses(
            variant,
            isDisabled,
          )}`}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
      {helperText ? (
        <Text
          className={`text-[11px] font-bold mt-1 text-center ${isDisabled ? "text-neutral-600" : "text-neutral-700"}`}
          numberOfLines={1}
        >
          {helperText}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
};

export default PrimaryButton;

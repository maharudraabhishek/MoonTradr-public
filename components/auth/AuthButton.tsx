/**
 * AuthButton.tsx - Real auth CTA for MoonTradr login.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This component renders one authentication button. It does not know which auth
 * provider is called or how sessions are stored.
 *
 * OOP: Encapsulation
 * Loading, disabled, and primary button visuals stay behind a simple props API.
 */

import React from "react";
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type AuthButtonProps = {
  label: string;
  loadingLabel: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
};

/**
 * AuthButton - Renders the green login action.
 *
 * WHAT it does:
 * Shows a large rounded CTA with loading state.
 *
 * WHY it exists:
 * LoginScreen should coordinate auth logic while this component owns button UI.
 *
 * HOW it avoids fake providers:
 * It renders only the label passed by LoginScreen for the implemented action.
 */
const AuthButton: React.FC<AuthButtonProps> = ({
  label,
  loadingLabel,
  loading,
  disabled,
  onPress,
}) => (
  <TouchableOpacity
    className={`min-h-14 rounded-2xl border px-5 py-3 items-center justify-center ${
      disabled
        ? "border-neutral-700 bg-neutral-800"
        : "border-emerald-300 bg-emerald-400 active:bg-emerald-300"
    }`}
    disabled={disabled}
    onPress={onPress}
    activeOpacity={0.86}
  >
    {loading ? (
      <View className="flex-row items-center">
        <ActivityIndicator size="small" color="#A3A3A3" />
        <Text className="text-neutral-400 text-base font-extrabold ml-3">
          {loadingLabel}
        </Text>
      </View>
    ) : (
      <Text
        className={`text-base font-extrabold ${
          disabled ? "text-neutral-500" : "text-neutral-950"
        }`}
      >
        {label}
      </Text>
    )}
  </TouchableOpacity>
);

export default AuthButton;

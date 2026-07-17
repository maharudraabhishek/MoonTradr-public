/**
 * AuthDisclaimer.tsx - Login footer trust copy.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This component renders small auth footer copy only.
 *
 * OOP: Encapsulation
 * Microcopy layout and muted text styling are private to the component.
 */

import React from "react";
import { Text, View } from "react-native";

/**
 * AuthDisclaimer - Renders devnet/auth safety copy.
 *
 * WHAT it does:
 * Shows concise text about Privy, devnet, and real data.
 *
 * WHY it exists:
 * The login screen needs trust copy without adding fake legal links or fake
 * providers.
 *
 * HOW it stays presentational:
 * It accepts no service state and renders static MoonTradr-owned copy.
 */
const AuthDisclaimer: React.FC = () => (
  <View className="items-center">
    <Text className="text-neutral-500 text-xs font-bold text-center">
      Devnet first - Real data - Privy wallet
    </Text>
    <Text className="text-neutral-600 text-[11px] leading-4 text-center mt-3">
      Continue in the MoonTradr development build with the configured
      Privy callback.
    </Text>
  </View>
);

export default AuthDisclaimer;

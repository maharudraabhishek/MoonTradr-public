/**
 * NetworkChip.tsx - Reusable network badge for MoonTradr screens.
 *
 * SOLID: Interface Segregation Principle (ISP)
 * The chip accepts display labels and falls back to the configured Solana
 * network display label.
 *
 * OOP: Abstraction
 * Screens ask for a network badge and pass copy; chip styling stays hidden.
 */

import React from "react";
import { Text, View } from "react-native";
import { getSolanaNetworkDisplayLabel } from "../../services/solanaRpc";

type NetworkChipProps = {
  label?: string;
  detail?: string;
  className?: string;
};

/**
 * NetworkChip - Renders the devnet-first safety signal.
 *
 * WHAT it does:
 * Shows a compact high-contrast network pill.
 *
 * WHY it exists:
 * Block 5.5 needs the devnet rule visible across discovery, details,
 * portfolio, and trading without duplicating styling.
 *
 * HOW it connects to app state:
 * Callers can override the label; otherwise the Solana RPC boundary provides it.
 */
const NetworkChip: React.FC<NetworkChipProps> = ({
  label = getSolanaNetworkDisplayLabel(),
  detail,
  className,
}) => (
  <View
    className={`self-start rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 ${className ?? ""}`}
  >
    <Text className="text-emerald-300 text-[11px] font-extrabold uppercase">
      {detail ? `${label} - ${detail}` : label}
    </Text>
  </View>
);

export default NetworkChip;

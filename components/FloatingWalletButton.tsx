/**
 * FloatingWalletButton.tsx - Floating wallet action entry for Portfolio.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This component presents the active wallet FAB and overlay only. It does not
 * fetch Privy state, render holdings, or perform blockchain actions.
 *
 * OOP: Encapsulation
 * Overlay visibility is hidden behind a single walletAddress prop plus action
 * callbacks supplied by PortfolioScreen.
 */

import React, { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import WalletActionOverlay from "./wallet/WalletActionOverlay";

type FloatingWalletButtonProps = {
  walletAddress: string | null | undefined;
  onWithdraw: () => void;
  onDeposit: () => void;
  onSend: () => void;
  onReceive: () => void;
};

/**
 * FloatingWalletButton - Opens the MoonTradr wallet action overlay.
 *
 * WHAT it does:
 * Renders a bottom-right yellow wallet FAB and the stacked action overlay.
 *
 * WHY it exists:
 * Wallet-first apps keep the address close to the thumb for quick sharing.
 *
 * HOW it connects to portfolio/wallet:
 * It exposes the Privy Solana wallet address that powers holdings and activity.
 */
const FloatingWalletButton: React.FC<FloatingWalletButtonProps> = ({
  walletAddress,
  onWithdraw,
  onDeposit,
  onSend,
  onReceive,
}) => {
  const normalizedWalletAddress = walletAddress?.trim();
  const [overlayVisible, setOverlayVisible] = useState(false);

  if (!normalizedWalletAddress) {
    return null;
  }

  const closeOverlay = (): void => setOverlayVisible(false);

  return (
    <>
      <WalletActionOverlay
        visible={overlayVisible}
        onClose={closeOverlay}
        onWithdraw={() => {
          closeOverlay();
          onWithdraw();
        }}
        onDeposit={() => {
          closeOverlay();
          onDeposit();
        }}
        onSend={() => {
          closeOverlay();
          onSend();
        }}
        onReceive={() => {
          closeOverlay();
          onReceive();
        }}
      />

      <TouchableOpacity
        className="absolute right-5 bottom-24 h-16 w-16 rounded-full bg-[#FFD386] items-center justify-center shadow-lg"
        onPress={() => setOverlayVisible(true)}
        activeOpacity={0.8}
        accessibilityLabel="Open wallet actions"
      >
        <View className="items-center justify-center">
          <Ionicons name="wallet-outline" size={29} color="#000000" />
        </View>
      </TouchableOpacity>
    </>
  );
};

export default FloatingWalletButton;

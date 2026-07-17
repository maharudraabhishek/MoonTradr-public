/**
 * MenuScreen.tsx - MoonTradr account menu.
 *
 * Menu owns sign out and real wallet utilities. Unimplemented concepts show
 * honest alerts instead of fake flows.
 */

import React, { ComponentProps, useState } from "react";
import {
  Alert,
  Linking,
  Platform,
  ScrollView,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from "react-native";
import Constants from "expo-constants";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { usePrivy } from "@privy-io/expo";
import { usePrivySolanaWallet } from "../hooks/usePrivySolanaWallet";
import { RootStackParamList } from "../navigation/types";

type MenuNavigationProp = NativeStackNavigationProp<RootStackParamList, "Menu">;

type MenuRowProps = {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  detail?: string;
  disabled?: boolean;
  rightIcon?: ComponentProps<typeof Ionicons>["name"] | null;
  onPress?: () => void;
};

const truncateAddress = (walletAddress: string): string =>
  walletAddress.length <= 12
    ? walletAddress
    : `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}`;

const showToast = (message: string): void => {
  if (Platform.OS === "android") {
    ToastAndroid.show(message, ToastAndroid.SHORT);
    return;
  }

  Alert.alert("", message);
};

const MenuRow: React.FC<MenuRowProps> = ({
  icon,
  label,
  detail,
  disabled = false,
  rightIcon = "chevron-forward",
  onPress,
}) => (
  <TouchableOpacity
    className={`min-h-[58px] flex-row items-center border-b border-[#111827] px-5 ${
      disabled ? "opacity-55" : ""
    }`}
    disabled={!onPress && !disabled}
    onPress={onPress}
    activeOpacity={0.78}
  >
    <View className="h-10 w-10 rounded-full bg-[#111827] items-center justify-center">
      <Ionicons name={icon} size={20} color="#FFFFFF" />
    </View>
    <View className="ml-3 flex-1">
      <Text className="text-base font-bold text-white">
        {label}
      </Text>
      {detail ? (
        <Text className="mt-0.5 text-xs font-semibold text-[#6B7280]">
          {detail}
        </Text>
      ) : null}
    </View>
    {rightIcon ? <Ionicons name={rightIcon} size={19} color="#6B7280" /> : null}
  </TouchableOpacity>
);

const MenuScreen: React.FC = () => {
  const navigation = useNavigation<MenuNavigationProp>();
  const { logout } = usePrivy();
  const { walletAddress } = usePrivySolanaWallet();
  const [signingOut, setSigningOut] = useState(false);
  const version = Constants.expoConfig?.version ?? "1.0.0";

  const showComingSoon = (title: string): void => {
    Alert.alert(title, "This feature is not available yet.");
  };

  const handleCopyWallet = async (): Promise<void> => {
    if (!walletAddress) {
      Alert.alert("Wallet unavailable", "No Privy Solana wallet address is available yet.");
      return;
    }

    await Clipboard.setStringAsync(walletAddress);
    showToast(`Wallet copied: ${truncateAddress(walletAddress)}`);
  };

  const handleOpenExplorer = (): void => {
    if (!walletAddress) {
      Alert.alert("Wallet unavailable", "No Privy Solana wallet address is available yet.");
      return;
    }

    const explorerUrl = `https://explorer.solana.com/address/${encodeURIComponent(
      walletAddress,
    )}?cluster=devnet`;
    void Linking.openURL(explorerUrl);
  };

  const handleSignOut = async (): Promise<void> => {
    try {
      setSigningOut(true);
      await logout();
    } catch (error: unknown) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message.trim()
          : "Sign out failed. Please try again.";
      Alert.alert("Sign out failed", message);
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top", "bottom"]}>
      <StatusBar style="light" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View className="px-5 pb-6 pt-3">
          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              className="h-11 w-11 rounded-full bg-[#111827] items-center justify-center"
              onPress={() => navigation.goBack()}
              activeOpacity={0.78}
            >
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <View className="h-12 w-12 rounded-full border border-[#8076FF]/35 bg-[#11142A] items-center justify-center">
              <Ionicons name="moon" size={25} color="#A99BFF" />
            </View>
          </View>

          <Text className="mt-9 text-6xl font-extrabold text-white">
            Menu
          </Text>
        </View>

        <View className="border-t border-[#111827]">
          <MenuRow
            icon="copy-outline"
            label="Copy wallet"
            detail={walletAddress ?? "Wallet unavailable"}
            onPress={handleCopyWallet}
          />
          <MenuRow
            icon="compass-outline"
            label="Open wallet on explorer"
            detail="Solana Explorer - devnet"
            rightIcon="open-outline"
            onPress={handleOpenExplorer}
          />
          <MenuRow
            icon="person-add-outline"
            label="Claim Username"
            detail="Coming soon"
            disabled
            onPress={() => showComingSoon("Claim Username")}
          />
          <MenuRow
            icon="chatbubble-ellipses-outline"
            label="Contact Support"
            detail="Coming soon"
            disabled
            onPress={() => showComingSoon("Contact Support")}
          />
          <MenuRow
            icon="gift-outline"
            label="Rewards"
            detail="Not enabled"
            disabled
            onPress={() => showComingSoon("Rewards")}
          />
          <MenuRow
            icon="shield-checkmark-outline"
            label="Security and privacy"
            onPress={() =>
              Alert.alert(
                "Security and privacy",
                "MoonTradr uses Privy Google auth and a Privy embedded Solana wallet.",
              )
            }
          />
          <MenuRow
            icon="notifications-outline"
            label="Notifications"
            detail="Coming soon"
            onPress={() => showComingSoon("Notifications")}
          />
          <MenuRow
            icon="color-palette-outline"
            label="App appearance"
            detail="Black theme"
            onPress={() =>
              Alert.alert(
                "App appearance",
                "MoonTradr uses a focused midnight theme.",
              )
            }
          />
          <MenuRow
            icon="information-circle-outline"
            label="Version"
            detail={`MoonTradr ${version}`}
            rightIcon={null}
          />
        </View>

        <TouchableOpacity
          className="mx-5 mt-10 min-h-14 flex-row items-center justify-center rounded-full bg-[#F45B3C] px-5"
          disabled={signingOut}
          onPress={handleSignOut}
          activeOpacity={0.82}
        >
          <Ionicons name="log-out-outline" size={22} color="#FFFFFF" />
          <Text className="ml-2 text-base font-extrabold text-white">
            {signingOut ? "Signing out..." : "Sign out"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

export default MenuScreen;

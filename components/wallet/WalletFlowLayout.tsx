import React, { ComponentProps, ReactNode } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { getSolanaNetworkDisplayLabel } from "../../services/solanaRpc";

type WalletFlowLayoutProps = {
  title: string;
  children: ReactNode;
  onBack: () => void;
  footer?: ReactNode;
};

type WalletRowProps = {
  title: string;
  subtitle?: string;
  icon?: ComponentProps<typeof Ionicons>["name"];
  logo?: ReactNode;
  disabled?: boolean;
  rightText?: string;
  onPress?: () => void;
};

export const shortAddress = (address: string): string =>
  address.length <= 14 ? address : `${address.slice(0, 4)}...${address.slice(-4)}`;

export const formatSolBalance = (balance: number): string =>
  `${balance.toLocaleString("en-US", {
    maximumFractionDigits: 6,
    minimumFractionDigits: balance >= 1 ? 2 : 4,
  })} SOL`;

export const WalletFlowLayout: React.FC<WalletFlowLayoutProps> = ({
  title,
  children,
  onBack,
  footer,
}) => (
  <SafeAreaView className="flex-1 bg-black" edges={["top", "bottom"]}>
    <StatusBar style="light" />
    <View className="h-14 flex-row items-center justify-center px-5">
      <TouchableOpacity
        className="absolute left-5 h-11 w-11 items-center justify-center rounded-full bg-[#111827]"
        onPress={onBack}
        activeOpacity={0.78}
      >
        <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
      </TouchableOpacity>
      <Text className="text-[20px] font-extrabold text-white">{title}</Text>
    </View>

    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: footer ? 116 : 32 }}
    >
      {children}
    </ScrollView>

    {footer ? <View className="border-t border-[#111827] bg-black px-5 pb-4 pt-3">{footer}</View> : null}
  </SafeAreaView>
);

export const DevnetChip: React.FC = () => (
  <View className="self-start rounded-full border border-[#31F58A]/30 bg-[#31F58A]/10 px-3 py-1.5">
    <Text className="text-[11px] font-extrabold text-[#31F58A]">
      {getSolanaNetworkDisplayLabel()}
    </Text>
  </View>
);

export const WalletInfoCard: React.FC<{
  address: string | null;
  message?: string;
}> = ({ address, message }) => (
  <View className="mx-5 mt-5 rounded-[8px] border border-white/10 bg-[#050816] px-4 py-4">
    <DevnetChip />
    <Text className="mt-4 text-[12px] font-bold uppercase text-[#6B7280]">
      Wallet address
    </Text>
    <Text className="mt-1 text-[22px] font-extrabold text-white">
      {address ? shortAddress(address) : "Wallet not ready"}
    </Text>
    {address ? (
      <Text className="mt-2 text-[12px] font-semibold leading-5 text-[#8B95A7]">
        {address}
      </Text>
    ) : null}
    {message ? (
      <Text className="mt-3 text-[13px] font-semibold leading-5 text-[#FFD386]">
        {message}
      </Text>
    ) : null}
  </View>
);

export const WalletRow: React.FC<WalletRowProps> = ({
  title,
  subtitle,
  icon,
  logo,
  disabled = false,
  rightText,
  onPress,
}) => (
  <TouchableOpacity
    className={`mx-5 min-h-[76px] flex-row items-center border-b border-[#111827] ${
      disabled ? "opacity-45" : ""
    }`}
    disabled={disabled || !onPress}
    onPress={onPress}
    activeOpacity={0.78}
  >
    <View className="h-16 w-16 items-center justify-center">
      {logo ?? (
        <View className="h-12 w-12 items-center justify-center rounded-full bg-[#111827]">
          <Ionicons name={icon ?? "ellipse-outline"} size={23} color="#FFFFFF" />
        </View>
      )}
    </View>
    <View className="ml-3 flex-1 pr-3">
      <Text className="text-[17px] font-extrabold text-white">{title}</Text>
      {subtitle ? (
        <Text className="mt-1 text-[13px] font-semibold leading-5 text-[#8B95A7]">
          {subtitle}
        </Text>
      ) : null}
    </View>
    {rightText ? (
      <Text className="text-[13px] font-extrabold text-[#6B7280]">{rightText}</Text>
    ) : (
      <Ionicons name="chevron-forward" size={20} color="#6B7280" />
    )}
  </TouchableOpacity>
);

export const PrimaryWalletButton: React.FC<{
  label: string;
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
}> = ({ label, disabled = false, loading = false, onPress }) => (
  <TouchableOpacity
    className={`min-h-14 items-center justify-center rounded-full px-5 ${
      disabled ? "bg-[#1F2937]" : "bg-[#33D62D]"
    }`}
    disabled={disabled}
    onPress={onPress}
    activeOpacity={0.82}
  >
    <Text className={`text-[17px] font-extrabold ${disabled ? "text-[#6B7280]" : "text-black"}`}>
      {loading ? "Working..." : label}
    </Text>
  </TouchableOpacity>
);

/**
 * PortfolioScreen.tsx - MoonTradr account screen with real wallet data.
 */

import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, Path } from "react-native-svg";
import {
  CompositeNavigationProp,
  useNavigation,
} from "@react-navigation/native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import ActivityItem from "../components/ActivityItem";
import FloatingWalletButton from "../components/FloatingWalletButton";
import HoldingCard from "../components/HoldingCard";
import { useActivities } from "../hooks/useActivities";
import { useNetWorthHistory } from "../hooks/useNetWorthHistory";
import { usePortfolio } from "../hooks/usePortfolio";
import { usePrivySolanaWallet } from "../hooks/usePrivySolanaWallet";
import { AppTabParamList, RootStackParamList } from "../navigation/types";
import { NetWorthRange } from "../types/portfolio";
import NetWorthCard from "../components/NetWorthCard";

type PortfolioNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, "Account">,
  NativeStackNavigationProp<RootStackParamList>
>;

const SectionTitle: React.FC<{
  label: string;
  showChevron?: boolean;
}> = ({ label, showChevron = true }) => (
  <View className="mt-10 flex-row items-center px-5">
    <Text className="text-[28px] font-extrabold text-white">
      {label}
    </Text>
    {showChevron ? (
      <Ionicons name="chevron-forward" size={22} color="#9CA3AF" style={{ marginLeft: 4 }} />
    ) : null}
  </View>
);

const RewardRow: React.FC<{
  label: string;
  value: string;
}> = ({ label, value }) => (
  <View className="mx-5 min-h-[74px] flex-row items-center justify-between border-b border-[#111827]">
    <Text className="text-[18px] font-medium text-white">
      {label}
    </Text>
    <Text className="text-[18px] font-medium text-white">
      {value}
    </Text>
  </View>
);

const EmptyIllustrationSection: React.FC<{
  message: string;
}> = ({ message }) => (
  <View className="items-center justify-center px-5 py-10">
    <Svg width={130} height={130} viewBox="0 0 130 130">
      <Path
        d="M35 44
           C35 24, 49 14, 65 14
           C81 14, 95 24, 95 44
           L95 82
           L108 92
           L96 100
           L96 114
           L82 114
           L82 96
           L70 96
           L70 114
           L60 114
           L60 96
           L48 96
           L48 114
           L34 114
           L34 100
           L22 92
           L35 82
           Z"
        stroke="#6E738C"
        strokeWidth={2}
        fill="none"
      />
      <Circle cx={56} cy={50} r={2.5} fill="#6E738C" />
      <Circle cx={74} cy={50} r={2.5} fill="#6E738C" />
      <Path d="M24 88 L34 94" stroke="#6E738C" strokeWidth={2} fill="none" />
      <Path d="M106 88 L96 94" stroke="#6E738C" strokeWidth={2} fill="none" />
    </Svg>
    <Text className="mt-4 text-center text-[18px] font-medium text-[#8B95A7]">
      {message}
    </Text>
  </View>
);

const PortfolioScreen: React.FC = () => {
  const navigation = useNavigation<PortfolioNavigationProp>();
  const [selectedRange, setSelectedRange] = useState<NetWorthRange>("1M");
  const { walletAddress, refreshWalletAddress } = usePrivySolanaWallet();
  const {
    holdings,
    summary,
    loading: holdingsLoading,
    error: holdingsError,
    refresh: refreshHoldings,
  } = usePortfolio(walletAddress);
  const {
    activities,
    loading: activitiesLoading,
    error: activitiesError,
    refresh: refreshActivities,
  } = useActivities(walletAddress);
  const { historyPoints, hasHistory } = useNetWorthHistory(
    walletAddress,
    summary.totalValueUsd,
    selectedRange,
  );
  const isRefreshing = holdingsLoading || activitiesLoading;

  const handleRefresh = (): void => {
    refreshWalletAddress();

    if (walletAddress) {
      void refreshHoldings();
      void refreshActivities();
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top"]}>
      <StatusBar style="light" />

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#31F58A"
            colors={["#31F58A"]}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 150 }}
      >
        <View className="px-5 pb-1 pt-5">
          <View className="flex-row items-start justify-between">
            <Text className="text-[24px] font-extrabold text-white">
              Portfolio
            </Text>

            <View className="flex-row items-center">
              <TouchableOpacity
                className="mr-5"
                onPress={() =>
                  Alert.alert(
                    "Notifications",
                    "Notifications are not available yet.",
                  )
                }
                activeOpacity={0.78}
              >
                <View>
                  <Ionicons name="notifications" size={33} color="#FFFFFF" />
                  <View className="absolute -right-0.5 top-0 h-2.5 w-2.5 rounded-full bg-[#F45B3C]" />
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigation.navigate("Menu")}
                activeOpacity={0.78}
              >
                <Ionicons name="menu-outline" size={36} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View className="mt-6 items-end">
            <TouchableOpacity
              className="min-h-12 flex-row items-center rounded-full bg-[#FFD386] px-5"
              activeOpacity={0.78}
              onPress={() =>
                Alert.alert(
                  "Earn",
                  "Rewards are not available yet.",
                )
              }
            >
              <Ionicons name="gift-outline" size={20} color="#000000" />
              <Text className="ml-2 text-[18px] font-extrabold text-black">
                Earn
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <NetWorthCard
          totalUsd={summary.totalValueUsd}
          selectedRange={selectedRange}
          onRangeChange={setSelectedRange}
          hasHistory={hasHistory}
          historyPoints={historyPoints}
        />

        <SectionTitle label="Rewards" />
        <View className="mt-3">
          <RewardRow label="Claimed" value="$0.00" />
          <RewardRow label="Creator" value="$0.00" />
          <RewardRow label="Referral" value="$0.00" />
        </View>

        <SectionTitle label="Holdings" />
        {!walletAddress ? (
          <EmptyIllustrationSection message="Connect your wallet to view holdings." />
        ) : holdingsLoading && holdings.length === 0 ? (
          <View className="items-center justify-center py-12">
            <ActivityIndicator color="#31F58A" />
            <Text className="mt-3 text-sm font-semibold text-[#8B95A7]">
              Loading wallet holdings...
            </Text>
          </View>
        ) : holdingsError ? (
          <EmptyIllustrationSection message={holdingsError} />
        ) : holdings.length > 0 ? (
          <View className="mt-4">
            {holdings.map((holding) => (
              <HoldingCard key={holding.address || holding.symbol} holding={holding} />
            ))}
          </View>
        ) : (
          <EmptyIllustrationSection message="Smart now. Make a deposit!" />
        )}

        {/* Activity is Supabase-backed: empty means no rows yet, while errors render separately instead of being hidden. */}
        <SectionTitle label="Activity" showChevron={false} />
        {!walletAddress ? (
          <EmptyIllustrationSection message="Connect your wallet to view activity." />
        ) : activitiesLoading && activities.length === 0 ? (
          <View className="items-center justify-center py-12">
            <ActivityIndicator color="#31F58A" />
            <Text className="mt-3 text-sm font-semibold text-[#8B95A7]">
              Loading wallet activity...
            </Text>
          </View>
        ) : activitiesError ? (
          <EmptyIllustrationSection message={activitiesError} />
        ) : activities.length > 0 ? (
          <View className="mt-4">
            {activities.map((activity) => (
              <ActivityItem key={activity.id} activity={activity} />
            ))}
          </View>
        ) : (
          <EmptyIllustrationSection message="No activity yet." />
        )}

        <SectionTitle label="Launches" showChevron={false} />
        <EmptyIllustrationSection message="Launch your own memecoin!" />
      </ScrollView>

      <FloatingWalletButton
        walletAddress={walletAddress}
        onWithdraw={() =>
          navigation.navigate("WalletWithdraw", { entryPoint: "fab" })
        }
        onDeposit={() =>
          navigation.navigate("WalletDepositNetwork", { entryPoint: "fab" })
        }
        onSend={() =>
          navigation.navigate("WalletSendToken", { entryPoint: "fab" })
        }
        onReceive={() =>
          navigation.navigate("WalletReceive", { entryPoint: "fab" })
        }
      />
    </SafeAreaView>
  );
};

export default PortfolioScreen;

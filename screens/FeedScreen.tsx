/**
 * FeedScreen.tsx - Real wallet activity feed.
 *
 * This tab intentionally does not render KOL, tweet, or social rows. It shows
 * Supabase-backed wallet activity or an honest empty state.
 */

import React from "react";
import {
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import ActivityItem from "../components/ActivityItem";
import { ActivityRowSkeleton } from "../components/skeletons";
import { useActivities } from "../hooks/useActivities";
import { usePrivySolanaWallet } from "../hooks/usePrivySolanaWallet";
import { Activity } from "../types/portfolio";

const truncateAddress = (walletAddress: string): string =>
  walletAddress.length <= 12
    ? walletAddress
    : `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}`;

const FeedScreen: React.FC = () => {
  const { walletAddress, walletMissingReason, refreshWalletAddress } =
    usePrivySolanaWallet();
  const {
    activities,
    loading: activitiesLoading,
    error: activitiesError,
    refresh: refreshActivities,
  } = useActivities(walletAddress);

  const handleRefresh = (): void => {
    if (!walletAddress) {
      refreshWalletAddress();
      return;
    }

    void refreshActivities();
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top"]}>
      <StatusBar style="light" />

      <FlatList<Activity>
        data={walletAddress ? activities : []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ActivityItem activity={item} />}
        refreshControl={
          <RefreshControl
            refreshing={activitiesLoading}
            onRefresh={handleRefresh}
            tintColor="#31F58A"
            colors={["#31F58A"]}
          />
        }
        ListHeaderComponent={
          <View className="border-b border-[#111827] bg-black px-5 pb-5 pt-5">
            <Text className="text-5xl font-extrabold text-white">
              Feed
            </Text>
            <Text className="mt-2 text-sm font-semibold text-[#8B95A7]">
              {walletAddress
                ? `Wallet activity - ${truncateAddress(walletAddress)}`
                : "Wallet activity"}
            </Text>
          </View>
        }
        ListEmptyComponent={
          activitiesLoading && walletAddress && activities.length === 0 ? (
            <ActivityRowSkeleton count={5} />
          ) : (
            <View className="items-center justify-center px-6 py-20">
              <View className="h-14 w-14 rounded-full border border-[#1A1F2E] bg-[#030712] items-center justify-center">
                <Ionicons
                  name={walletAddress ? "newspaper-outline" : "wallet-outline"}
                  size={24}
                  color="#8B95A7"
                />
              </View>
              <Text className="mt-4 text-center text-base font-extrabold text-white">
                {walletAddress ? "No activity yet" : "Wallet unavailable"}
              </Text>
              <Text className="mt-2 text-center text-sm leading-5 text-[#8B95A7]">
                {walletAddress
                  ? activitiesError ??
                    "Confirmed real trades will appear here after Supabase records them."
                  : walletMissingReason ??
                    // "MoonTradr could not find a Privy Solana wallet address yet."
                    "MoonTradr could not find a Privy Solana wallet address yet."}
              </Text>
              {!walletAddress ? (
                <TouchableOpacity
                  className="mt-5 h-11 rounded-full border border-[#1A1F2E] px-5 items-center justify-center"
                  onPress={refreshWalletAddress}
                  activeOpacity={0.78}
                >
                  <Text className="text-sm font-extrabold text-white">
                    Check again
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 112 }}
      />
    </SafeAreaView>
  );
};

export default FeedScreen;

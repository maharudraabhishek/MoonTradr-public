/**
 * TrendingScreen.tsx - Home tab with MoonTradr's live token feed.
 *
 * The route is named Home in navigation. This file keeps the historical name
 * to avoid a broad file move during Block 5.7.
 */

import React, {
  ComponentProps,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { ViewToken } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import {
  CompositeNavigationProp,
  useIsFocused,
  useNavigation,
} from "@react-navigation/native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import TokenFeedRow from "../components/TokenFeedRow";
import { TokenRowSkeleton } from "../components/skeletons";
import { useLiveTrendingPrices } from "../hooks/useLiveTrendingPrices";
import { useTokenSparklines } from "../hooks/useTokenSparklines";
import { useTrendingTokens } from "../hooks/useTrendingTokens";
import { AppTabParamList, RootStackParamList } from "../navigation/types";
import { getSolanaNetworkDisplayLabel } from "../services/solanaRpc";
import { Token } from "../types/token";

type HomeNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, "Home">,
  NativeStackNavigationProp<RootStackParamList>
>;

type HomeCategory = "trending" | "new" | "soon" | "graduated";

type CategoryConfig = {
  key: HomeCategory;
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
};

const CATEGORIES: CategoryConfig[] = [
  { key: "trending", label: "Trending", icon: "trending-up" },
  { key: "new", label: "New", icon: "leaf-outline" },
  { key: "soon", label: "Soon", icon: "rocket-outline" },
  { key: "graduated", label: "Graduated", icon: "trophy-outline" },
];

const INITIAL_VISIBLE_TOKEN_COUNT = 6;
const VIEWABLE_TOKEN_COUNT = 10;
const MAX_LIVE_SPARKLINE_POINTS = 24;

const getEmptyMessage = (category: HomeCategory): string => {
  if (category === "new") {
    return "No real New feed connected yet. Trending uses live Birdeye data.";
  }

  if (category === "soon") {
    return "No real Soon feed connected yet. Trending uses live Birdeye data.";
  }

  if (category === "graduated") {
    return "No real Graduated feed connected yet. Trending uses live Birdeye data.";
  }

  return "No trending tokens returned by Birdeye.";
};

const getVisibleTokens = (
  tokens: Token[],
  category: HomeCategory,
): Token[] => (category === "trending" ? tokens : []);

const HomeScreen: React.FC = () => {
  const navigation = useNavigation<HomeNavigationProp>();
  const isFocused = useIsFocused();
  const {
    tokens,
    loading,
    refreshing,
    loadingMore,
    error,
    errorDetails,
    loadMoreError,
    loadMoreErrorDetails,
    hasNextPage,
    refresh,
    loadMore,
    mergeTokenUpdates,
  } = useTrendingTokens();
  const [activeCategory, setActiveCategory] =
    useState<HomeCategory>("trending");
  const [visibleTokenAddresses, setVisibleTokenAddresses] = useState<string[]>([]);
  const [liveSparklinePointsByAddress, setLiveSparklinePointsByAddress] =
    useState<Record<string, number[]>>({});
  const visibleTokens = useMemo(
    () => getVisibleTokens(tokens, activeCategory),
    [activeCategory, tokens],
  );
  const shouldShowInitialTokenLoading =
    loading && tokens.length === 0 && activeCategory === "trending";
  const { sparklinesByAddress } = useTokenSparklines(visibleTokenAddresses, {
    enabled: isFocused && activeCategory === "trending",
  });

  useLiveTrendingPrices({
    visibleTokenAddresses,
    enabled: isFocused && activeCategory === "trending",
    onUpdate: mergeTokenUpdates,
  });

  useEffect(() => {
    if (!isFocused || activeCategory !== "trending") {
      setVisibleTokenAddresses((currentAddresses) =>
        currentAddresses.length === 0 ? currentAddresses : [],
      );
      return;
    }

    if (visibleTokens.length === 0) {
      return;
    }

    const seededAddresses = visibleTokens
      .slice(0, INITIAL_VISIBLE_TOKEN_COUNT)
      .map((token) => token.address)
      .filter((address) => address.trim().length > 0);

    if (seededAddresses.length === 0) {
      return;
    }

    setVisibleTokenAddresses((currentAddresses) =>
      currentAddresses.length === 0 ? seededAddresses : currentAddresses,
    );
  }, [activeCategory, isFocused, visibleTokens]);

  useEffect(() => {
    if (!isFocused || activeCategory !== "trending" || visibleTokens.length === 0) {
      return;
    }

    const visibleAddressKeys = new Set(
      visibleTokenAddresses.map((address) => address.trim().toLowerCase()),
    );

    setLiveSparklinePointsByAddress((currentPoints) => {
      let didChange = false;
      const nextPoints = { ...currentPoints };

      visibleTokens.forEach((token) => {
        const addressKey = token.address.trim().toLowerCase();
        const price = token.price;

        if (
          !addressKey ||
          !visibleAddressKeys.has(addressKey) ||
          !Number.isFinite(price) ||
          price <= 0
        ) {
          return;
        }

        const existingPoints = currentPoints[token.address] ?? [];
        const lastPoint = existingPoints[existingPoints.length - 1];

        if (existingPoints.length >= 2 && lastPoint === price) {
          return;
        }

        nextPoints[token.address] = [...existingPoints, price].slice(
          -MAX_LIVE_SPARKLINE_POINTS,
        );
        didChange = true;
      });

      return didChange ? nextPoints : currentPoints;
    });
  }, [activeCategory, isFocused, visibleTokenAddresses, visibleTokens]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 45,
    minimumViewTime: 120,
  }).current;
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<Token>[] }) => {
      const nextVisibleAddresses = viewableItems
        .map((viewableItem) => viewableItem.item?.address ?? "")
        .filter((address) => address.trim().length > 0)
        .slice(0, VIEWABLE_TOKEN_COUNT);

      if (nextVisibleAddresses.length === 0) {
        return;
      }

      setVisibleTokenAddresses((currentAddresses) => {
        const currentKey = currentAddresses.join("|");
        const nextKey = nextVisibleAddresses.join("|");

        if (currentKey === nextKey) {
          return currentAddresses;
        }

        return nextVisibleAddresses;
      });
    },
  ).current;

  const handleTokenPress = useCallback((token: Token): void => {
    navigation.navigate("TokenDetails", { token });
  }, [navigation]);

  const getSparklinePoints = useCallback(
    (token: Token): number[] => {
      const historicalPoints = sparklinesByAddress[token.address] ?? [];
      const livePoints = liveSparklinePointsByAddress[token.address] ?? [];

      if (historicalPoints.length >= 2 && livePoints.length > 0) {
        return [...historicalPoints.slice(-36), ...livePoints].slice(-48);
      }

      if (livePoints.length >= 2) {
        return livePoints;
      }

      return historicalPoints;
    },
    [liveSparklinePointsByAddress, sparklinesByAddress],
  );

  const renderTokenRow = useCallback(
    ({ item }: { item: Token }) => (
      <TokenFeedRow
        token={item}
        onPress={handleTokenPress}
        sparklinePoints={getSparklinePoints(item)}
      />
    ),
    [getSparklinePoints, handleTokenPress],
  );

  const handleEndReached = useCallback(() => {
    if (
      activeCategory !== "trending" ||
      loading ||
      refreshing ||
      loadingMore ||
      !hasNextPage
    ) {
      return;
    }

    void loadMore();
  }, [
    activeCategory,
    hasNextPage,
    loadMore,
    loading,
    loadingMore,
    refreshing,
  ]);

  const renderFooter = useCallback(() => {
    if (loadingMore) {
      return (
        <View className="items-center justify-center py-5">
          <ActivityIndicator size="small" color="#31F58A" />
        </View>
      );
    }

    if (loadMoreError) {
      return (
        <View className="items-center justify-center px-6 py-5">
          <Text className="text-center text-xs font-semibold text-[#8B95A7]">
            {loadMoreErrorDetails?.title ??
              "More trending tokens are unavailable right now."}
          </Text>
          {loadMoreErrorDetails?.technicalDetails ? (
            <Text className="mt-1 text-center text-[11px] font-medium text-[#64748B]">
              {loadMoreErrorDetails.technicalDetails}
            </Text>
          ) : null}
        </View>
      );
    }

    return null;
  }, [loadMoreError, loadMoreErrorDetails, loadingMore]);

  if (error && tokens.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-black px-5" edges={["top"]}>
        <StatusBar style="light" />
        <View className="flex-1 items-center justify-center">
          <View className="w-full rounded-[8px] border border-red-500/30 bg-red-500/10 px-5 py-5">
            <Text className="text-center text-lg font-extrabold text-white">
              {errorDetails?.title ?? "Market data unavailable"}
            </Text>
            <Text className="mt-2 text-center text-sm leading-5 text-red-100">
              {error}
            </Text>
            {errorDetails?.technicalDetails ? (
              <Text className="mt-2 text-center text-xs leading-4 text-red-200/80">
                {errorDetails.technicalDetails}
              </Text>
            ) : null}
            <TouchableOpacity
              className="mt-5 h-12 rounded-full bg-emerald-400 items-center justify-center"
              onPress={refresh}
              activeOpacity={0.82}
            >
              <Text className="text-base font-extrabold text-black">
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top"]}>
      <StatusBar style="light" />

      <FlatList
        data={visibleTokens}
        keyExtractor={(item) => item.address}
        renderItem={renderTokenRow}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor="#31F58A"
            colors={["#31F58A"]}
          />
        }
        ListHeaderComponent={
          <View className="border-b border-[#111827] bg-black px-4 pb-3 pt-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-extrabold uppercase tracking-normal text-[#8B95A7]">
                MoonTradr
              </Text>
              <View className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5">
                <Text className="text-[11px] font-extrabold text-emerald-300">
                  {getSolanaNetworkDisplayLabel()}
                </Text>
              </View>
            </View>

            <View className="mt-4 flex-row items-center justify-between">
              {CATEGORIES.map((category) => {
                const isActive = activeCategory === category.key;

                return (
                  <TouchableOpacity
                    key={category.key}
                    className="min-h-11 flex-1 items-center justify-center px-1"
                    onPress={() => setActiveCategory(category.key)}
                    activeOpacity={0.75}
                  >
                    <View className="flex-row items-center">
                      <Ionicons
                        name={category.icon}
                        size={16}
                        color={isActive ? "#FFFFFF" : "#6B7280"}
                      />
                      <Text
                        className={`ml-1.5 text-xs font-extrabold ${
                          isActive ? "text-white" : "text-[#6B7280]"
                        }`}
                        numberOfLines={1}
                      >
                        {category.label}
                      </Text>
                    </View>
                    <View
                      className={`mt-2 h-0.5 w-8 rounded-full ${
                        isActive ? "bg-white" : "bg-transparent"
                      }`}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
            {error && tokens.length > 0 && activeCategory === "trending" ? (
              <View className="mt-3 rounded-[8px] border border-amber-400/25 bg-amber-400/10 px-3 py-3">
                <Text className="text-xs font-extrabold text-amber-100">
                  {errorDetails?.title ?? "Market data warning"}
                </Text>
                <Text className="mt-1 text-xs leading-4 text-amber-100/80">
                  {error} Stale rows are still shown.
                </Text>
                {errorDetails?.technicalDetails ? (
                  <Text className="mt-1 text-[11px] leading-4 text-amber-100/60">
                    {errorDetails.technicalDetails}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        }
        ListFooterComponent={renderFooter}
        ListEmptyComponent={
          shouldShowInitialTokenLoading ? (
            <TokenRowSkeleton count={8} />
          ) : (
            <View className="items-center justify-center px-6 py-20">
              <View className="h-14 w-14 rounded-full border border-[#1A1F2E] bg-[#030712] items-center justify-center">
                <Ionicons name="alert-circle-outline" size={24} color="#8B95A7" />
              </View>
              <Text className="mt-4 text-center text-base font-extrabold text-white">
                {activeCategory === "trending" ? "No tokens" : "Feed not connected"}
              </Text>
              <Text className="mt-2 text-center text-sm leading-5 text-[#8B95A7]">
                {getEmptyMessage(activeCategory)}
              </Text>
            </View>
          )
        }
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.45}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 112 }}
      />
    </SafeAreaView>
  );
};

export default HomeScreen;

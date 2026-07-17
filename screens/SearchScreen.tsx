/**
 * SearchScreen.tsx - MoonTradr token search with real token data only.
 */

import React, { useMemo, useState } from "react";
import {
  FlatList,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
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
import { useTokenSparklines } from "../hooks/useTokenSparklines";
import { useTrendingTokens } from "../hooks/useTrendingTokens";
import { AppTabParamList, RootStackParamList } from "../navigation/types";
import { Token } from "../types/token";

type SearchNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, "Search">,
  NativeStackNavigationProp<RootStackParamList>
>;

type ClipboardModule = {
  getStringAsync: () => Promise<string>;
};

type SearchChipKey = "new" | "trending" | "most-traded" | "stocks";

type SearchChip = {
  key: SearchChipKey;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  isReal: boolean;
};

const CHIPS: SearchChip[] = [
  { key: "new", label: "New", icon: "sparkles-outline", isReal: false },
  { key: "trending", label: "Trending", icon: "trending-up", isReal: true },
  { key: "most-traded", label: "Most Traded", icon: "bar-chart-outline", isReal: true },
  { key: "stocks", label: "Stocks", icon: "briefcase-outline", isReal: false },
];

const MAX_RECENTS = 3;

const loadClipboardModule = async (): Promise<ClipboardModule | null> => {
  try {
    const clipboard = await import("expo-clipboard");
    return clipboard;
  } catch (error: unknown) {
    if (__DEV__) {
      console.warn("[SearchScreen] Clipboard unavailable.", error);
    }

    return null;
  }
};

const getVisibleTokens = (
  tokens: Token[],
  activeChip: SearchChipKey,
  query: string,
): Token[] => {
  if (!CHIPS.find((chip) => chip.key === activeChip)?.isReal) {
    return [];
  }

  const normalizedQuery = query.trim().toLowerCase();
  const filteredTokens = normalizedQuery
    ? tokens.filter((token) => {
        const symbol = token.symbol.toLowerCase();
        const name = token.name.toLowerCase();
        return symbol.includes(normalizedQuery) || name.includes(normalizedQuery);
      })
    : tokens;

  if (activeChip === "most-traded") {
    return [...filteredTokens].sort(
      (left, right) => right.volume24h - left.volume24h,
    );
  }

  return filteredTokens;
};

const addRecentQuery = (queries: string[], value: string): string[] => {
  const normalizedValue = value.trim();

  if (!normalizedValue) {
    return queries;
  }

  return [normalizedValue, ...queries.filter((query) => query !== normalizedValue)].slice(
    0,
    MAX_RECENTS,
  );
};

const SearchScreen: React.FC = () => {
  const navigation = useNavigation<SearchNavigationProp>();
  const isFocused = useIsFocused();
  const [query, setQuery] = useState("");
  const [activeChip, setActiveChip] = useState<SearchChipKey>("trending");
  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const activeChipConfig = CHIPS.find((chip) => chip.key === activeChip) ?? CHIPS[1];
  const {
    tokens,
    loading,
    refreshing,
    error,
    errorDetails,
    refresh,
  } = useTrendingTokens({
    enabled: isFocused && activeChipConfig.isReal,
  });
  const visibleTokens = useMemo(
    () => getVisibleTokens(tokens, activeChip, query),
    [activeChip, query, tokens],
  );
  const shouldShowInitialTokenLoading =
    loading && tokens.length === 0 && activeChipConfig.isReal;
  const sparklineAddresses = useMemo(
    () => visibleTokens.slice(0, 10).map((token) => token.address),
    [visibleTokens],
  );
  const { sparklinesByAddress } = useTokenSparklines(sparklineAddresses, {
    enabled: isFocused,
  });

  const handleTokenPress = (token: Token): void => {
    setRecentQueries((current) => addRecentQuery(current, query || token.symbol));
    navigation.navigate("TokenDetails", { token });
  };

  const handleQuerySubmit = (): void => {
    setRecentQueries((current) => addRecentQuery(current, query));
  };

  const handlePaste = async (): Promise<void> => {
    const clipboard = await loadClipboardModule();

    if (!clipboard) {
      return;
    }

    const clipboardText = (await clipboard.getStringAsync()).trim();

    if (!clipboardText) {
      return;
    }

    setQuery(clipboardText);
    setRecentQueries((current) => addRecentQuery(current, clipboardText));
  };

  const renderEmptyMessage = (): string => {
    if (!activeChipConfig.isReal) {
      return "This feed is not available yet.";
    }

    if (query.trim()) {
      return "No real tokens match this search.";
    }

    return "No real tokens returned by Birdeye yet.";
  };

  return (
    <SafeAreaView className="flex-1 bg-[#020816]" edges={["top"]}>
      <StatusBar style="light" />

      <FlatList
        data={visibleTokens}
        keyExtractor={(item) => item.address}
        renderItem={({ item }) => (
          <TokenFeedRow
            token={item}
            onPress={handleTokenPress}
            sparklinePoints={sparklinesByAddress[item.address] ?? []}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={activeChipConfig.isReal ? refreshing : false}
            onRefresh={refresh}
            tintColor="#31F58A"
            colors={["#31F58A"]}
          />
        }
        ListHeaderComponent={
          <View className="bg-[#020816] px-4 pb-4 pt-4">
            <View className="flex-row items-center">
              <TouchableOpacity
                className="mr-3 h-14 w-14 rounded-[18px] bg-[#23304A] items-center justify-center"
                onPress={() => navigation.navigate("Home")}
                activeOpacity={0.78}
              >
                <Ionicons name="chevron-back" size={28} color="#FFFFFF" />
              </TouchableOpacity>

              <View className="h-14 flex-1 flex-row items-center rounded-[18px] bg-[#23304A] px-4">
                <Ionicons name="search-outline" size={22} color="#98A2B3" />
                <TextInput
                  className="ml-3 flex-1 text-base font-semibold text-white"
                  placeholder="Search tokens"
                  placeholderTextColor="#98A2B3"
                  selectionColor="#31F58A"
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={handleQuerySubmit}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                />
                <TouchableOpacity
                  className="h-9 w-9 items-center justify-center"
                  onPress={() => void handlePaste()}
                  activeOpacity={0.75}
                >
                  <Ionicons name="clipboard-outline" size={22} color="#98A2B3" />
                </TouchableOpacity>
              </View>
            </View>

            <View className="mt-7 flex-row items-center justify-between">
              <Text className="text-2xl font-extrabold text-white">
                Recents
              </Text>
              <TouchableOpacity
                disabled={recentQueries.length === 0}
                onPress={() => setRecentQueries([])}
                activeOpacity={0.75}
              >
                <Text className={`text-base font-bold ${recentQueries.length === 0 ? "text-[#4B5563]" : "text-white"}`}>
                  Clear
                </Text>
              </TouchableOpacity>
            </View>

            {recentQueries.length > 0 ? (
              <View className="mt-4 flex-row">
                {recentQueries.map((recentQuery) => (
                  <TouchableOpacity
                    key={recentQuery}
                    className="mr-3 rounded-full bg-[#202C43] px-5 py-3"
                    onPress={() => setQuery(recentQuery)}
                    activeOpacity={0.78}
                  >
                    <Text className="text-base font-extrabold text-white">
                      {recentQuery}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <Text className="mt-4 text-sm font-semibold text-[#8B95A7]">
                No recent searches yet.
              </Text>
            )}

            <Text className="mt-8 text-2xl font-extrabold text-white">
              Explore
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-4"
            >
              <View className="flex-row">
                {CHIPS.map((chip) => {
                  const isSelected = activeChip === chip.key;

                  return (
                    <TouchableOpacity
                      key={chip.key}
                      className={`mr-3 min-h-12 flex-row items-center rounded-full px-5 ${
                        isSelected
                          ? "bg-[#32E56D]"
                          : "bg-[#202C43]"
                      }`}
                      onPress={() => setActiveChip(chip.key)}
                      activeOpacity={0.78}
                    >
                      <Ionicons
                        name={chip.icon}
                        size={18}
                        color={isSelected ? "#031020" : chip.isReal ? "#C9D1E1" : "#7E8798"}
                      />
                      <Text
                        className={`ml-2 text-base font-extrabold ${
                          isSelected
                            ? "text-[#031020]"
                            : chip.isReal
                              ? "text-[#E5E7EB]"
                              : "text-[#7E8798]"
                        }`}
                      >
                        {chip.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            {!activeChipConfig.isReal ? (
              <View className="mt-4 rounded-[16px] border border-[#23304A] bg-[#0B1221] px-4 py-3">
                <Text className="text-sm font-semibold leading-5 text-[#98A2B3]">
                  This feed is not available yet.
                </Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          shouldShowInitialTokenLoading ? (
            <TokenRowSkeleton count={6} />
          ) : (
            <View className="items-center justify-center px-6 py-20">
              <View className="h-14 w-14 rounded-full border border-[#23304A] bg-[#0B1221] items-center justify-center">
                <Ionicons
                  name={activeChipConfig.isReal ? "search-outline" : "alert-circle-outline"}
                  size={24}
                  color="#8B95A7"
                />
              </View>
              <Text className="mt-4 text-center text-base font-extrabold text-white">
                {errorDetails && tokens.length === 0
                  ? errorDetails.title
                  : activeChipConfig.isReal
                    ? "No tokens"
                    : activeChipConfig.label}
              </Text>
              <Text className="mt-2 text-center text-sm leading-5 text-[#8B95A7]">
                {error && tokens.length === 0 ? error : renderEmptyMessage()}
              </Text>
              {errorDetails?.technicalDetails && tokens.length === 0 ? (
                <Text className="mt-2 text-center text-xs leading-4 text-[#64748B]">
                  {errorDetails.technicalDetails}
                </Text>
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

export default SearchScreen;

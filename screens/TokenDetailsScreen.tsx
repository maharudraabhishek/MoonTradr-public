/**
 * TokenDetailsScreen.tsx - MoonTradr token detail screen.
 *
 * This screen keeps the token detail view honest: real Birdeye chart data,
 * real token stats already present in the Token contract, and real market-wide
 * Birdeye token activity when available.
 */

import React, { useMemo, useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import {
  RouteProp,
  useIsFocused,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { PriceChart } from "../components/PriceChart";
import TradeModal from "../components/TradeModal";
import { TokenDetailsSkeleton } from "../components/skeletons";
import { useTokenDetails } from "../hooks/useTokenDetails";
import { useTokenMarketActivity } from "../hooks/useTokenMarketActivity";
import { RootStackParamList } from "../navigation/types";
import { getSolanaNetwork, getSolanaNetworkDisplayLabel } from "../services/solanaRpc";
import {
  TokenMarketActivity,
  TokenMarketActivityErrorCode,
} from "../types/tokenActivity";
import type { TokenPriceHistoryInterval } from "../services/birdeye";

type ChartInterval = TokenPriceHistoryInterval;

type GroupedActivities = {
  label: string;
  items: TokenMarketActivity[];
};

const CHART_INTERVALS: Array<{
  key: ChartInterval;
  label: string;
  rangeLabel: string;
}> = [
  { key: "1m", label: "1m", rangeLabel: "Past 1H" },
  { key: "5m", label: "5m", rangeLabel: "Past 6H" },
  { key: "15m", label: "15m", rangeLabel: "Past 24H" },
  { key: "1H", label: "1H", rangeLabel: "Past 3D" },
  { key: "1D", label: "1D", rangeLabel: "Past 24H" },
  { key: "1W", label: "1W", rangeLabel: "Past 7D" },
];

const showToast = (message: string): void => {
  if (Platform.OS === "android") {
    ToastAndroid.show(message, ToastAndroid.SHORT);
    return;
  }

  Alert.alert("", message);
};

const formatPrice = (price: number): string => {
  if (price >= 1) {
    return `$${price.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}`;
  }

  if (price >= 0.01) {
    return `$${price.toFixed(4)}`;
  }

  return `$${price.toFixed(8)}`;
};

const formatLargeNumber = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) {
    return "Unavailable";
  }

  if (value >= 1_000_000_000) {
    return `$${(value / 1_000_000_000).toFixed(1)}B`;
  }

  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(1)}M`;
  }

  if (value >= 1_000) {
    return `$${(value / 1_000).toFixed(1)}K`;
  }

  return `$${value.toFixed(2)}`;
};

const formatPercent = (value: number): string => {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
};

/**
 * formatLastUpdatedLabel - Converts a real refresh timestamp into honest UI copy.
 *
 * WHAT it does:
 * Shows "Updated just now" or elapsed minutes only after Birdeye returned data.
 *
 * WHY it exists:
 * TokenDetails should not show a fake live badge when the screen is still using
 * static route-param market data.
 *
 * HOW it connects to MoonTradr:
 * useTokenDetails sets lastUpdatedAt after a successful chart/price refresh.
 */
const formatLastUpdatedLabel = (lastUpdatedAt: number | null): string => {
  if (!lastUpdatedAt) {
    return "Price refresh pending";
  }

  const elapsedMs = Date.now() - lastUpdatedAt;

  if (elapsedMs < 60 * 1000) {
    return "Updated just now";
  }

  const elapsedMinutes = Math.max(1, Math.floor(elapsedMs / (60 * 1000)));
  return `Updated ${elapsedMinutes}m ago`;
};

const shortAddress = (value: string): string =>
  value.length <= 14 ? value : `${value.slice(0, 4)}...${value.slice(-4)}`;

const formatActivityUsdValue = (value: number | undefined): string | null => {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return null;
  }

  return formatLargeNumber(value);
};

const getActivityActionLabel = (
  side: TokenMarketActivity["side"],
): string => {
  if (side === "buy") {
    return "bought";
  }

  if (side === "sell") {
    return "sold";
  }

  return "traded";
};

const getActivityAmountPrefix = (
  side: TokenMarketActivity["side"],
): string => {
  if (side === "buy") {
    return "+";
  }

  if (side === "sell") {
    return "-";
  }

  return "";
};

const getActivityColorClass = (
  side: TokenMarketActivity["side"],
): string => {
  if (side === "buy") {
    return "text-[#31F58A]";
  }

  if (side === "sell") {
    return "text-[#F97316]";
  }

  return "text-white";
};

const getActivityStateMessage = (
  errorCode: TokenMarketActivityErrorCode | null,
  unavailableReason: string | null,
): string => {
  if (!errorCode) {
    return "No recent token activity available.";
  }

  if (
    errorCode === "missing_config" ||
    errorCode === "unauthorized" ||
    errorCode === "forbidden"
  ) {
    return "Token activity is unavailable with the current configuration.";
  }

  if (errorCode === "rate_limited") {
    return "Activity is rate limited. Try again shortly.";
  }

  if (errorCode === "parse") {
    return "Token activity could not be read safely.";
  }

  return unavailableReason ?? "Token activity is unavailable right now.";
};

const StatItem: React.FC<{
  label: string;
  value: string;
}> = ({ label, value }) => (
  <View className="mb-6 w-[48%]">
    <Text className="text-[15px] font-medium text-[#8B95A7]">
      {label}
    </Text>
    <Text className="mt-1 text-[18px] font-semibold text-white">
      {value}
    </Text>
  </View>
);

const TokenMarketActivityRow: React.FC<{
  activity: TokenMarketActivity;
}> = ({ activity }) => {
  const actionLabel = getActivityActionLabel(activity.side);
  const amountPrefix = getActivityAmountPrefix(activity.side);
  const amountColorClass = getActivityColorClass(activity.side);
  const secondaryAmount =
    activity.quoteAmountLabel ?? formatActivityUsdValue(activity.usdValue);
  const avatarText = activity.walletAddress
    ? activity.walletAddress.slice(0, 2).toUpperCase()
    : "?";

  const handleOpenExplorer = (): void => {
    if (!activity.explorerUrl) {
      return;
    }

    void Linking.openURL(activity.explorerUrl);
  };

  return (
    <TouchableOpacity
      className="min-h-[86px] flex-row items-center border-b border-[#111827] py-4"
      activeOpacity={activity.explorerUrl ? 0.72 : 1}
      disabled={!activity.explorerUrl}
      onPress={handleOpenExplorer}
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-[#111827]">
        <Text className="text-sm font-extrabold text-white">
          {avatarText}
        </Text>
      </View>

      <View className="ml-3 flex-1">
        <Text className="text-[15px] font-semibold text-white">
          {`${activity.walletLabel} ${actionLabel}`}
        </Text>
        <Text className="mt-1 text-[14px] font-medium text-[#8B95A7]">
          {activity.txHash
            ? `${activity.timestampLabel} | ${shortAddress(activity.txHash)}`
            : activity.timestampLabel}
        </Text>
      </View>

      <View className="items-end">
        <Text className={`text-[15px] font-semibold ${amountColorClass}`}>
          {`${amountPrefix}${activity.tokenAmountLabel}`}
        </Text>
        {secondaryAmount ? (
          <Text className="mt-1 text-[14px] font-medium text-[#8B95A7]">
            {secondaryAmount}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

const TokenActivityState: React.FC<{
  message: string;
  canRetry: boolean;
  loading: boolean;
  onRetry: () => void;
}> = ({ message, canRetry, loading, onRetry }) => (
  <View className="items-start py-6">
    <Text className="text-[15px] font-medium text-[#8B95A7]">
      {message}
    </Text>
    {canRetry ? (
      <TouchableOpacity
        className="mt-4 min-h-10 justify-center rounded-full border border-[#1F2937] px-5"
        activeOpacity={0.78}
        disabled={loading}
        onPress={onRetry}
      >
        <Text className="text-[14px] font-extrabold text-white">
          {loading ? "Retrying..." : "Retry"}
        </Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

const TokenDetailsScreen: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { token } =
    useRoute<RouteProp<RootStackParamList, "TokenDetails">>().params;
  const isFocused = useIsFocused();
  const [selectedInterval, setSelectedInterval] = useState<ChartInterval>("1D");
  const [isTradeModalVisible, setIsTradeModalVisible] = useState(false);
  const {
    priceHistory,
    latestPrice,
    loading: chartLoading,
    refreshing: chartRefreshing,
    error: chartError,
    errorDetails: chartErrorDetails,
    lastUpdatedAt,
    refresh: refreshTokenDetails,
  } = useTokenDetails(token.address, {
    enabled: isFocused,
    interval: selectedInterval,
  });
  const {
    activities: marketActivities,
    loading: activityLoading,
    refreshing: activityRefreshing,
    errorCode: activityErrorCode,
    unavailableReason: activityUnavailableReason,
    refresh: refreshMarketActivity,
  } = useTokenMarketActivity(token.address, token.symbol);

  const chartIsPositive = useMemo(() => {
    if (priceHistory.length >= 2) {
      return priceHistory[priceHistory.length - 1].price >= priceHistory[0].price;
    }

    return token.priceChange24h >= 0;
  }, [priceHistory, token.priceChange24h]);
  const chartPercentChange = useMemo(() => {
    if (priceHistory.length >= 2) {
      const firstPrice = priceHistory[0].price;
      const lastPrice = priceHistory[priceHistory.length - 1].price;

      if (Number.isFinite(firstPrice) && firstPrice > 0 && Number.isFinite(lastPrice)) {
        return ((lastPrice - firstPrice) / firstPrice) * 100;
      }
    }

    return token.priceChange24h;
  }, [priceHistory, token.priceChange24h]);

  const groupedActivities = useMemo<GroupedActivities[]>(() => {
    const groups = new Map<string, TokenMarketActivity[]>();

    marketActivities.forEach((activity) => {
      const key = activity.dateGroupLabel;
      const group = groups.get(key) ?? [];
      group.push(activity);
      groups.set(key, group);
    });

    return Array.from(groups.entries()).map(([key, items]) => ({
      label: key,
      items,
    }));
  }, [marketActivities]);

  const handleCopyTokenAddress = async (): Promise<void> => {
    await Clipboard.setStringAsync(token.address);
    showToast(`Copied ${shortAddress(token.address)}`);
  };

  const handleOpenExplorer = (): void => {
    const clusterQuery = getSolanaNetwork() === "devnet" ? "?cluster=devnet" : "";
    const explorerUrl = `https://explorer.solana.com/address/${encodeURIComponent(
      token.address,
    )}${clusterQuery}`;
    void Linking.openURL(explorerUrl);
  };

  const handleShare = async (): Promise<void> => {
    const clusterQuery = getSolanaNetwork() === "devnet" ? "?cluster=devnet" : "";
    const explorerUrl = `https://explorer.solana.com/address/${encodeURIComponent(
      token.address,
    )}${clusterQuery}`;

    await Share.share({
      message: `${token.name} (${token.symbol})\n${explorerUrl}`,
    });
  };

  const handleUnavailableAction = (label: string): void => {
    Alert.alert(label, "This feature is not available yet.");
  };

  const handleIntervalPress = (interval: ChartInterval): void => {
    setSelectedInterval(interval);
  };

  const stats = [
    { label: "24h change", value: formatPercent(token.priceChange24h) },
    { label: "Rank", value: token.rank ? `#${token.rank}` : "Unavailable" },
    { label: "Market cap", value: formatLargeNumber(token.marketCap) },
    { label: "Liquidity", value: formatLargeNumber(token.liquidity) },
    { label: "24h volume", value: formatLargeNumber(token.volume24h) },
    { label: "Network", value: `Solana ${getSolanaNetworkDisplayLabel()}` },
    { label: "Symbol", value: token.symbol.toUpperCase() },
    { label: "Mint", value: shortAddress(token.address) },
  ];
  const selectedChartInterval =
    CHART_INTERVALS.find((interval) => interval.key === selectedInterval) ??
    CHART_INTERVALS[4];
  const displayPrice = latestPrice ?? token.price;
  const lastUpdatedLabel = chartError && !lastUpdatedAt
    ? "Price refresh unavailable"
    : formatLastUpdatedLabel(lastUpdatedAt);
  const shouldShowChartLoading = chartLoading && priceHistory.length === 0;
  const shouldShowChartError = Boolean(chartError && priceHistory.length === 0);
  const isRefreshing = chartRefreshing || activityRefreshing;
  const shouldShowActivityLoading =
    activityLoading && marketActivities.length === 0;
  const activityStateMessage = getActivityStateMessage(
    activityErrorCode,
    activityUnavailableReason,
  );

  const handleRefresh = (): void => {
    /**
     * Manual refresh keeps the route/modal state intact while reloading the
     * service-owned market and activity data that TokenDetails renders.
     */
    void refreshTokenDetails();
    void refreshMarketActivity();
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
        <View className="px-5 pb-2 pt-3">
          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              className="h-10 w-10 items-center justify-center"
              activeOpacity={0.78}
            >
              <Ionicons name="chevron-back" size={30} color="#FFFFFF" />
            </TouchableOpacity>

            <View className="flex-row items-center">
              <TouchableOpacity
                className="ml-4"
                onPress={handleCopyTokenAddress}
                activeOpacity={0.78}
              >
                <Ionicons name="copy-outline" size={22} color="#8B95A7" />
              </TouchableOpacity>
              <TouchableOpacity
                className="ml-4"
                onPress={handleOpenExplorer}
                activeOpacity={0.78}
              >
                <Ionicons name="globe-outline" size={22} color="#8B95A7" />
              </TouchableOpacity>
              <TouchableOpacity
                className="ml-4"
                onPress={() => handleUnavailableAction("Signal")}
                activeOpacity={0.78}
              >
                <Ionicons name="pulse-outline" size={22} color="#8B95A7" />
              </TouchableOpacity>
              <TouchableOpacity
                className="ml-4"
                onPress={() =>
                  navigation.navigate("LaunchMemecoin", {
                    entryPoint: "tokenDetails",
                    token,
                  })
                }
                activeOpacity={0.78}
              >
                <Ionicons name="rocket-outline" size={22} color="#8B95A7" />
              </TouchableOpacity>
              <TouchableOpacity
                className="ml-4"
                onPress={() => handleUnavailableAction("Watchlist")}
                activeOpacity={0.78}
              >
                <Ionicons name="star-outline" size={22} color="#8B95A7" />
              </TouchableOpacity>
              <TouchableOpacity
                className="ml-4"
                onPress={() => void handleShare()}
                activeOpacity={0.78}
              >
                <Ionicons name="share-outline" size={22} color="#8B95A7" />
              </TouchableOpacity>
            </View>
          </View>

          <View className="mt-5 flex-row items-center">
            {token.logoURI ? (
              <Image
                source={{ uri: token.logoURI }}
                className="h-14 w-14 rounded-full bg-[#111827]"
              />
            ) : (
              <View className="h-14 w-14 items-center justify-center rounded-full bg-[#111827]">
                <Text className="text-lg font-extrabold text-white">
                  {token.symbol.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            <View className="ml-3 flex-1">
              <Text className="text-[18px] font-semibold text-white">
                {token.name}
              </Text>
              <View className="mt-0.5 flex-row items-center">
                <Text className="text-[16px] font-medium uppercase text-[#8B95A7]">
                  {token.symbol}
                </Text>
                <TouchableOpacity
                  className="ml-2"
                  onPress={handleCopyTokenAddress}
                  activeOpacity={0.78}
                >
                  <Ionicons name="copy-outline" size={14} color="#8B95A7" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <Text className="mt-3 text-[54px] font-semibold leading-[58px] text-white">
            {formatPrice(displayPrice)}
          </Text>

          <View className="mt-2 flex-row items-center">
            <Ionicons
              name={chartIsPositive ? "triangle" : "triangle"}
              size={12}
              color={chartIsPositive ? "#31F58A" : "#F97316"}
              style={{
                transform: chartIsPositive ? [{ rotate: "0deg" }] : [{ rotate: "180deg" }],
              }}
            />
            <Text
              className={`ml-1 text-[16px] font-semibold ${
                chartIsPositive ? "text-[#31F58A]" : "text-[#F97316]"
              }`}
            >
              {formatPercent(chartPercentChange)}
            </Text>
            <Text className="ml-2 text-[16px] font-medium text-[#8B95A7]">
              {selectedChartInterval.rangeLabel}
            </Text>
          </View>

          <Text className="mt-1 text-[13px] font-semibold text-[#8B95A7]">
            {lastUpdatedLabel}
          </Text>
        </View>

        <View className="mt-4 min-h-[300px] justify-center">
          {shouldShowChartLoading ? (
            <TokenDetailsSkeleton section="chart" />
          ) : shouldShowChartError ? (
            <View className="h-[300px] items-center justify-center px-8">
              <Text className="text-center text-base font-extrabold text-white">
                {chartErrorDetails?.title ?? "Chart unavailable"}
              </Text>
              <Text className="mt-2 text-center text-sm leading-5 text-[#8B95A7]">
                {chartError}
              </Text>
              {chartErrorDetails?.technicalDetails ? (
                <Text className="mt-2 text-center text-xs leading-4 text-[#64748B]">
                  {chartErrorDetails.technicalDetails}
                </Text>
              ) : null}
            </View>
          ) : (
            <View className="px-1">
              <PriceChart
                data={priceHistory}
                height={300}
                lineColor={chartIsPositive ? "#31F58A" : "#F97316"}
                showGradient={false}
              />
            </View>
          )}
        </View>

        <View className="mt-2 flex-row items-center justify-between px-7">
          {CHART_INTERVALS.map((interval) => {
            const isActive = selectedInterval === interval.key;
            return (
              <TouchableOpacity
                key={interval.key}
                className={`min-h-10 min-w-[42px] items-center justify-center rounded-[10px] px-2 ${
                  isActive ? "bg-[#F97316]" : "bg-transparent"
                }`}
                activeOpacity={0.78}
                onPress={() => handleIntervalPress(interval.key)}
              >
                <Text
                  className={`text-[15px] font-semibold ${
                    isActive
                      ? "text-black"
                      : "text-[#F97316]"
                  }`}
                >
                  {interval.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View className="mt-10 px-5">
          <View className="flex-row items-center">
            <Text className="text-[24px] font-semibold text-white">
              Stats
            </Text>
            <Ionicons
              name="chevron-forward"
              size={20}
              color="#8B95A7"
              style={{ marginLeft: 2 }}
            />
          </View>

          <View className="mt-6 flex-row flex-wrap justify-between">
            {stats.map((stat) => (
              <StatItem key={stat.label} label={stat.label} value={stat.value} />
            ))}
          </View>
        </View>

        <View className="mt-2 px-5">
          <View className="flex-row items-center">
            <Text className="text-[24px] font-semibold text-white">
              Activity
            </Text>
            <Ionicons
              name="chevron-forward"
              size={20}
              color="#8B95A7"
              style={{ marginLeft: 2 }}
            />
          </View>

          {shouldShowActivityLoading ? (
            <View className="mt-4">
              <TokenDetailsSkeleton section="activity" activityCount={5} />
            </View>
          ) : groupedActivities.length > 0 ? (
            <View className="mt-4">
              {activityErrorCode ? (
                <Text className="mb-4 text-[14px] font-medium text-[#8B95A7]">
                  {activityStateMessage}
                </Text>
              ) : null}
              {groupedActivities.map((group) => (
                <View key={group.label} className="mb-2">
                  <Text className="mb-2 text-[16px] font-semibold text-[#8B95A7]">
                    {group.label}
                  </Text>
                  {group.items.map((activity) => (
                    <TokenMarketActivityRow
                      key={activity.id}
                      activity={activity}
                    />
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <TokenActivityState
              message={activityStateMessage}
              canRetry={Boolean(activityErrorCode)}
              loading={activityRefreshing}
              onRetry={() => void refreshMarketActivity()}
            />
          )}
        </View>
      </ScrollView>

      <View className="absolute bottom-0 left-0 right-0 bg-black px-5 pb-6 pt-3">
        <View className="mb-3 flex-row items-center justify-center">
          <Text className="text-[13px] font-semibold text-[#8B95A7]">
            Need SOL for gas?
          </Text>
          <TouchableOpacity
            className="ml-2 rounded-full border border-[#33D62D]/40 px-3 py-1"
            onPress={() =>
              navigation.navigate("WalletDepositNetwork", {
                entryPoint: "tokenDetails",
              })
            }
            activeOpacity={0.82}
          >
            <Text className="text-[13px] font-extrabold text-[#33D62D]">
              Deposit
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          className="min-h-14 items-center justify-center rounded-full bg-[#33D62D]"
          onPress={() => setIsTradeModalVisible(true)}
          activeOpacity={0.82}
        >
          <Text className="text-[18px] font-extrabold text-black">
            Buy
          </Text>
        </TouchableOpacity>
      </View>

      <TradeModal
        visible={isTradeModalVisible}
        token={token}
        onClose={() => setIsTradeModalVisible(false)}
      />
    </SafeAreaView>
  );
};

export default TokenDetailsScreen;

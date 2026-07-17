/**
 * TokenDetailsSkeleton.tsx - Section placeholders for real TokenDetails loads.
 */

import React from "react";
import { View } from "react-native";
import ActivityRowSkeleton from "./ActivityRowSkeleton";
import Shimmer, { useShimmerPulse } from "./Shimmer";

type TokenDetailsSkeletonSection = "header" | "chart" | "stats" | "activity" | "all";

type TokenDetailsSkeletonProps = {
  section?: TokenDetailsSkeletonSection;
  activityCount?: number;
  statCount?: number;
};

const HeaderSkeleton: React.FC = () => {
  const pulse = useShimmerPulse();

  return (
    <View className="px-5 pb-2 pt-3">
      <View className="mt-5 flex-row items-center">
        <Shimmer width={56} height={56} radius={28} pulse={pulse} />
        <View className="ml-3 flex-1">
          <Shimmer width="52%" height={20} radius={7} pulse={pulse} />
          <Shimmer width="28%" height={16} radius={7} pulse={pulse} style={{ marginTop: 8 }} />
        </View>
      </View>
      <Shimmer width="72%" height={54} radius={12} pulse={pulse} style={{ marginTop: 16 }} />
      <Shimmer width="46%" height={18} radius={9} pulse={pulse} style={{ marginTop: 12 }} />
      <Shimmer width="38%" height={13} radius={7} pulse={pulse} style={{ marginTop: 8 }} />
    </View>
  );
};

const ChartSkeleton: React.FC = () => {
  const pulse = useShimmerPulse();

  return (
    <View className="h-[300px] justify-center px-5">
      <View className="h-[236px] justify-center overflow-hidden">
        <Shimmer width="54%" height={3} radius={2} pulse={pulse} style={{ marginLeft: 4, transform: [{ rotate: "-8deg" }] }} />
        <Shimmer width="68%" height={3} radius={2} pulse={pulse} style={{ marginLeft: 84, marginTop: 34, transform: [{ rotate: "10deg" }] }} />
        <Shimmer width="46%" height={3} radius={2} pulse={pulse} style={{ marginLeft: 24, marginTop: 36, transform: [{ rotate: "-12deg" }] }} />
        <Shimmer width="58%" height={3} radius={2} pulse={pulse} style={{ marginLeft: 128, marginTop: 32, transform: [{ rotate: "8deg" }] }} />
      </View>
      <View className="mt-5 flex-row items-center justify-between px-4">
        <Shimmer width="18%" height={10} radius={5} pulse={pulse} />
        <Shimmer width="22%" height={10} radius={5} pulse={pulse} />
        <Shimmer width="16%" height={10} radius={5} pulse={pulse} />
      </View>
    </View>
  );
};

const StatsSkeleton: React.FC<{ count: number }> = ({ count }) => {
  const pulse = useShimmerPulse();

  return (
    <View className="mt-6 flex-row flex-wrap justify-between">
      {Array.from({ length: count }, (_, index) => `stat-skeleton-${index}`).map(
        (key) => (
          <View key={key} className="mb-6 w-[48%]">
            <Shimmer width="54%" height={15} radius={7} pulse={pulse} />
            <Shimmer width="76%" height={18} radius={7} pulse={pulse} style={{ marginTop: 8 }} />
          </View>
        ),
      )}
    </View>
  );
};

const TokenDetailsSkeleton: React.FC<TokenDetailsSkeletonProps> = ({
  section = "all",
  activityCount = 5,
  statCount = 8,
}) => {
  if (section === "header") {
    return <HeaderSkeleton />;
  }

  if (section === "chart") {
    return <ChartSkeleton />;
  }

  if (section === "stats") {
    return <StatsSkeleton count={statCount} />;
  }

  if (section === "activity") {
    return <ActivityRowSkeleton count={activityCount} variant="market" />;
  }

  return (
    <>
      <HeaderSkeleton />
      <ChartSkeleton />
      <View className="px-5">
        <StatsSkeleton count={statCount} />
      </View>
      <ActivityRowSkeleton count={activityCount} variant="market" />
    </>
  );
};

export default TokenDetailsSkeleton;

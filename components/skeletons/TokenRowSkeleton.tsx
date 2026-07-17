/**
 * TokenRowSkeleton.tsx - Placeholder rows shaped like MoonTradr token rows.
 */

import React, { useMemo } from "react";
import { View } from "react-native";
import Shimmer, { useShimmerPulse } from "./Shimmer";

type TokenRowSkeletonProps = {
  count?: number;
  rowClassName?: string;
};

const TokenRowSkeleton: React.FC<TokenRowSkeletonProps> = ({
  count = 8,
  rowClassName = "bg-black",
}) => {
  const pulse = useShimmerPulse();
  const rows = useMemo(
    () => Array.from({ length: count }, (_, index) => `token-row-skeleton-${index}`),
    [count],
  );

  return (
    <View>
      {rows.map((key) => (
        <View
          key={key}
          className={`min-h-[104px] flex-row items-center border-b border-[#111827] px-4 py-4 ${rowClassName}`}
        >
          <View className="mr-3 items-center">
            <Shimmer width={16} height={16} radius={8} pulse={pulse} />
            <Shimmer width={24} height={10} radius={5} pulse={pulse} style={{ marginTop: 9 }} />
          </View>

          <Shimmer width={56} height={56} radius={28} pulse={pulse} />

          <View className="ml-3 flex-1 pr-3">
            <Shimmer width="58%" height={20} radius={6} pulse={pulse} />
            <Shimmer width="78%" height={12} radius={6} pulse={pulse} style={{ marginTop: 10 }} />
          </View>

          <View className="mr-3 w-[86px] items-center justify-center">
            <Shimmer width={86} height={36} radius={10} pulse={pulse} />
          </View>

          <View className="min-w-[88px] items-end">
            <Shimmer width={76} height={18} radius={6} pulse={pulse} />
            <Shimmer width={58} height={14} radius={7} pulse={pulse} style={{ marginTop: 9 }} />
          </View>
        </View>
      ))}
    </View>
  );
};

export default TokenRowSkeleton;

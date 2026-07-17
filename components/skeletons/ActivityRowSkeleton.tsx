/**
 * ActivityRowSkeleton.tsx - Placeholder rows shaped like wallet/feed activity.
 */

import React, { useMemo } from "react";
import { View } from "react-native";
import Shimmer, { useShimmerPulse } from "./Shimmer";

type ActivityRowSkeletonProps = {
  count?: number;
  rowClassName?: string;
  variant?: "feed" | "market";
};

const ActivityRowSkeleton: React.FC<ActivityRowSkeletonProps> = ({
  count = 5,
  rowClassName = "bg-black",
  variant = "feed",
}) => {
  const pulse = useShimmerPulse();
  const rows = useMemo(
    () =>
      Array.from(
        { length: count },
        (_, index) => `activity-row-skeleton-${index}`,
      ),
    [count],
  );

  return (
    <View>
      {rows.map((key) => (
        <View
          key={key}
          className={`min-h-[86px] flex-row items-center border-b border-[#111827] py-4 ${
            variant === "feed" ? "px-5" : ""
          } ${rowClassName}`}
        >
          <Shimmer
            width={variant === "market" ? 44 : 48}
            height={variant === "market" ? 44 : 48}
            radius={variant === "market" ? 22 : 24}
            pulse={pulse}
          />

          <View className="ml-3 flex-1 pr-3">
            {variant === "feed" ? (
              <View className="flex-row items-center">
                <Shimmer width={48} height={20} radius={10} pulse={pulse} />
                <Shimmer width={88} height={11} radius={6} pulse={pulse} style={{ marginLeft: 8 }} />
              </View>
            ) : null}
            <Shimmer
              width={variant === "market" ? "64%" : "48%"}
              height={variant === "market" ? 15 : 16}
              radius={6}
              pulse={pulse}
              style={{ marginTop: variant === "feed" ? 10 : 0 }}
            />
            <Shimmer width="68%" height={12} radius={6} pulse={pulse} style={{ marginTop: 8 }} />
          </View>

          <View className="items-end">
            <Shimmer width={64} height={16} radius={6} pulse={pulse} />
            <Shimmer width={52} height={12} radius={6} pulse={pulse} style={{ marginTop: 9 }} />
          </View>
        </View>
      ))}
    </View>
  );
};

export default ActivityRowSkeleton;

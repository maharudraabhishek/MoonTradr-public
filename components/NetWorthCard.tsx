/**
 * NetWorthCard.tsx - Portfolio net worth section with honest empty history.
 */

import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { NetWorthRange } from "../types/portfolio";

type NetWorthCardProps = {
  totalUsd: number;
  selectedRange: NetWorthRange;
  onRangeChange: (range: NetWorthRange) => void;
  hasHistory: boolean;
  historyPoints?: number[];
};

const RANGES: NetWorthRange[] = ["1D", "1W", "1M", "3M", "1Y"];

const EMPTY_WAVE_PATH =
  "M 20 58 C 42 24, 66 24, 88 58 S 134 92, 156 58 S 202 24, 224 58 S 270 92, 300 58";

const buildHistoryPath = (points: number[]): string => {
  if (points.length < 2) {
    return "";
  }

  const width = 280;
  const height = 76;
  const leftInset = 20;
  const topInset = 22;
  const minValue = Math.min(...points);
  const maxValue = Math.max(...points);
  const valueRange = maxValue - minValue;
  const normalizedRange = valueRange === 0 ? 1 : valueRange;

  const coordinates = points.map((point, index) => {
    const x =
      leftInset +
      (index * width) / Math.max(points.length - 1, 1);
    const y =
      valueRange === 0
        ? topInset + height / 2
        : topInset +
          height -
          ((point - minValue) / normalizedRange) * height;

    return { x, y };
  });

  return coordinates.reduce((path, point, index) => {
    if (index === 0) {
      return `M ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    }

    const previousPoint = coordinates[index - 1];
    const controlX = ((previousPoint.x + point.x) / 2).toFixed(2);

    return `${path} C ${controlX} ${previousPoint.y.toFixed(2)}, ${controlX} ${point.y.toFixed(2)}, ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  }, "");
};

const formatUsd = (value: number): string =>
  `$${(Number.isFinite(value) ? value : 0).toLocaleString("en-US", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`;

const NetWorthCard: React.FC<NetWorthCardProps> = ({
  totalUsd,
  selectedRange,
  onRangeChange,
  hasHistory,
  historyPoints = [],
}) => (
  <View className="bg-black px-5 pt-3">
    <Text className="text-5xl font-extrabold text-white">
      {formatUsd(totalUsd)}
    </Text>

    <View className="mt-10 items-center justify-center">
      <Svg width={320} height={120} viewBox="0 0 320 120">
        <Path
          d={hasHistory ? buildHistoryPath(historyPoints) : EMPTY_WAVE_PATH}
          stroke="#2D3140"
          strokeWidth={2}
          fill="none"
          opacity={0.85}
        />
      </Svg>
      {!hasHistory ? (
        <Text className="-mt-2 text-center text-xl font-medium text-[#8B95A7]">
          No net worth history yet
        </Text>
      ) : null}
    </View>

    <View className="mt-8 flex-row items-center justify-between px-6">
      {RANGES.map((range) => {
        const isSelected = selectedRange === range;

        return (
          <TouchableOpacity
            key={range}
            className={`min-h-10 min-w-[54px] rounded-[12px] px-4 items-center justify-center ${
              isSelected ? "bg-[#33D62D]" : "bg-transparent"
            }`}
            onPress={() => onRangeChange(range)}
            activeOpacity={0.78}
          >
            <Text
              className={`text-lg font-extrabold ${
                isSelected ? "text-black" : "text-[#33D62D]"
              }`}
            >
              {range}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  </View>
);

export default NetWorthCard;

/**
 * Sparkline.tsx - Tiny pure SVG line chart for token rows.
 *
 * The component receives already-fetched real price points. It never generates
 * random data, fetches market data, or decides token truthfulness.
 */

import React from "react";
import Svg, { Path } from "react-native-svg";

type SparklineTrend = "up" | "down" | "flat";

type SparklineProps = {
  points: number[];
  width?: number;
  height?: number;
  trend?: SparklineTrend;
};

const DEFAULT_WIDTH = 82;
const DEFAULT_HEIGHT = 34;

const getValidPoints = (points: number[]): number[] =>
  points.filter((point) => Number.isFinite(point) && point > 0);

const getTrend = (points: number[], trend?: SparklineTrend): SparklineTrend => {
  if (trend) {
    return trend;
  }

  if (points.length < 2) {
    return "flat";
  }

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];

  if (lastPoint > firstPoint) {
    return "up";
  }

  if (lastPoint < firstPoint) {
    return "down";
  }

  return "flat";
};

const getStrokeColor = (trend: SparklineTrend): string => {
  if (trend === "up") {
    return "#31F58A";
  }

  if (trend === "down") {
    return "#F97316";
  }

  return "#374151";
};

const buildPath = (
  points: number[],
  width: number,
  height: number,
): string => {
  const minValue = Math.min(...points);
  const maxValue = Math.max(...points);
  const range = maxValue - minValue;
  const xStep = points.length > 1 ? width / (points.length - 1) : width;
  const yPadding = 3;
  const usableHeight = height - yPadding * 2;
  const coordinates = points.map((point, index) => {
    const x = index * xStep;
    const normalizedY = range === 0 ? 0.5 : (point - minValue) / range;
    const y = height - yPadding - normalizedY * usableHeight;
    return { x, y };
  });

  if (coordinates.length < 2) {
    return `M ${width * 0.25} ${height / 2} L ${width * 0.75} ${height / 2}`;
  }

  const [firstCoordinate] = coordinates;
  let path = `M ${firstCoordinate.x} ${firstCoordinate.y}`;

  for (let index = 1; index < coordinates.length; index += 1) {
    const previous = coordinates[index - 1];
    const current = coordinates[index];
    const midX = (previous.x + current.x) / 2;
    const midY = (previous.y + current.y) / 2;

    path += ` Q ${previous.x} ${previous.y} ${midX} ${midY}`;
  }

  const lastCoordinate = coordinates[coordinates.length - 1];
  path += ` T ${lastCoordinate.x} ${lastCoordinate.y}`;

  return path;
};

const Sparkline: React.FC<SparklineProps> = ({
  points,
  width = DEFAULT_WIDTH,
  height = DEFAULT_HEIGHT,
  trend,
}) => {
  const validPoints = getValidPoints(points);

  if (validPoints.length < 2) {
    /**
     * Missing or single-point history is not enough to draw a real line.
     * Returning an empty SVG preserves row layout without inventing a trend.
     */
    return <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} />;
  }

  const derivedTrend = getTrend(validPoints, trend);
  const strokeColor = getStrokeColor(derivedTrend);
  const path = buildPath(validPoints, width, height);

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path
        d={path}
        stroke={strokeColor}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={1}
      />
    </Svg>
  );
};

export default Sparkline;

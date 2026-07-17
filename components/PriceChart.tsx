/**
 * PriceChart.tsx — SVG line chart for a token's 24h price history.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This component ONLY draws a chart from PricePoint[] data.
 * It does not fetch data, manage state, or know what token it's displaying.
 * All data concerns live in useTokenDetails; this is a pure renderer.
 *
 * SOLID: Open/Closed Principle (OCP)
 * Height, stroke width, and padding are all props with defaults.
 * New display options (e.g. 7-day window, candle chart) can be added
 * via new props without changing any existing call site.
 *
 * SOLID: Interface Segregation Principle (ISP)
 * Props are minimal — only what the chart needs to render.
 * The caller never passes raw OHLCVItem[] or API response objects.
 *
 * OOP: Encapsulation
 * All SVG math (normalisation, path string generation) is private to
 * the useMemo block. Callers pass PricePoint[] and get a rendered chart —
 * they never touch the coordinate calculation.
 *
 * OOP: Abstraction
 * The parent screen doesn't know whether the chart uses SVG, Canvas,
 * or a third-party library. It calls <PriceChart data={priceHistory} />
 * and gets a chart. The implementation detail is hidden here.
 *
 * CONCEPT CONNECTION (data flow for interview):
 * Birdeye OHLCV API → fetchTokenPriceHistory → useTokenDetails
 *   → TokenDetailsScreen → THIS component → SVG pixels on screen
 * This is the final step in the price-history pipeline.
 */

import React, { useMemo } from "react";
import { View, Text, useWindowDimensions } from "react-native";
import Svg, { Path, Defs, LinearGradient, Stop } from "react-native-svg";
import { PricePoint } from "../types/token";

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * VERTICAL_PADDING — breathing room at the top and bottom of the chart area.
 * Without this, the highest and lowest price points would be clipped to the
 * exact edge of the SVG viewBox.
 */
const VERTICAL_PADDING = 10;

/**
 * HORIZONTAL_MARGIN — total horizontal space subtracted from screen width.
 * 16px left + 16px right = 32px, matching the screen's horizontal padding.
 * WHY we derive width from screen width rather than accept it as a prop:
 * The chart always spans the full content width. Deriving it internally means
 * the parent never needs to measure itself before rendering the chart.
 */
const HORIZONTAL_MARGIN = 32;

/**
 * Semantic colour constants — same green/red as TokenCard's price badge.
 * These are intentionally NOT pulled from the theme because they are
 * semantically fixed: green = price up, red = price down, regardless of
 * whether the app is in dark or light mode.
 */
const COLOR_UP = "#00C087";     // Matches TokenCard green badge
const COLOR_DOWN = "#FF3B30";   // Matches TokenCard red badge
const COLOR_NEUTRAL = "#888888"; // Used for "no data" text

// ─────────────────────────────────────────────────────────────────────────────
// PROPS
// ─────────────────────────────────────────────────────────────────────────────

interface PriceChartProps {
  /**
   * Array of { timestamp, price } points from useTokenDetails.
   * Expected to be sorted oldest → newest (Birdeye returns them in this order).
   * An empty array or single-point array renders a "no data" fallback.
   */
  data: PricePoint[];

  /**
   * Chart height in pixels. Width is derived from screen width automatically.
   * Default 160 matches MoonTradr's compact chart area height.
   */
  height?: number;
  lineColor?: string;
  showGradient?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * PriceChart — Renders a 24h price history as an SVG line chart with gradient fill.
 *
 * The line is GREEN if the last price ≥ first price (token is up over 24h).
 * The line is RED if the last price < first price (token is down over 24h).
 * This keeps MoonTradr's chart interactions predictable.
 *
 * Handles edge cases:
 * - Empty data → "No price data available" text
 * - Single point → same fallback (can't draw a line with one coordinate)
 * - All prices identical → flat line at vertical midpoint (priceRange || 1 guard)
 *
 * @param data   - Array of PricePoint from useTokenDetails hook
 * @param height - Chart height in pixels (default 160)
 */
export const PriceChart: React.FC<PriceChartProps> = ({
  data,
  height = 160,
  lineColor,
  showGradient = true,
}) => {
  /**
   * useWindowDimensions — React Native hook that returns the current screen
   * dimensions and updates automatically on rotation.
   * WHY not Dimensions.get('window'): useWindowDimensions is reactive —
   * if the screen rotates, the chart redraws at the new width automatically.
   */
  const { width: screenWidth } = useWindowDimensions();
  const chartWidth = screenWidth - HORIZONTAL_MARGIN;
  const validData = useMemo(
    () =>
      data.filter(
        (point) =>
          Number.isFinite(point.timestamp) &&
          Number.isFinite(point.price) &&
          point.price > 0,
      ),
    [data],
  );

  /**
   * Path computation — the core of the chart.
   *
   * WHY useMemo with [data, chartWidth, height]:
   * SVG path string generation involves iterating every data point and doing
   * floating-point math. We don't want this running on every render cycle.
   * useMemo caches the result and only recalculates when the inputs change —
   * i.e. when new price data arrives or the screen resizes.
   *
   * OUTPUT:
   * - linePath: the M/L SVG command string that draws the price line
   * - fillPath: linePath extended to close at the bottom (for gradient fill)
   * - isPositive: true if last price ≥ first price → determines GREEN vs RED
   */
  const { linePath, fillPath, isPositive } = useMemo(() => {
    // Guard — can't draw a line with fewer than 2 points
    if (validData.length < 2) {
      return { linePath: "", fillPath: "", isPositive: true };
    }

    const prices = validData.map((p) => p.price);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    /**
     * WHY || 1:
     * If all prices are identical (flat line), maxPrice - minPrice = 0.
     * Dividing by 0 produces NaN, which breaks the SVG path entirely.
     * Falling back to 1 means every point maps to the same Y coordinate —
     * a flat horizontal line at vertical midpoint, which is correct visually.
     */
    const rawPriceRange = maxPrice - minPrice;
    const priceRange = rawPriceRange === 0 ? 1 : rawPriceRange;

    /**
     * drawHeight — the usable vertical space after padding.
     * The top VERTICAL_PADDING pixels and bottom VERTICAL_PADDING pixels
     * are reserved so the highest and lowest price points don't clip.
     */
    const drawHeight = height - VERTICAL_PADDING * 2;

    /**
     * Convert each PricePoint into SVG { x, y } coordinates.
     *
     * X axis — time: evenly spaced across chartWidth.
     *   x = (index / totalPoints - 1) × chartWidth
     *   index 0 → x = 0 (leftmost), index 95 → x = chartWidth (rightmost)
     *
     * Y axis — price: inverted because SVG y=0 is at the TOP.
     *   y = padding + ((maxPrice - price) / range) × drawHeight
     *   highest price → y near VERTICAL_PADDING (top of chart)
     *   lowest price  → y near height - VERTICAL_PADDING (bottom of chart)
     */
    const points = validData.map((point, i) => ({
      x: (i / (validData.length - 1)) * chartWidth,
      y:
        rawPriceRange === 0
          ? VERTICAL_PADDING + drawHeight / 2
          : VERTICAL_PADDING +
            ((maxPrice - point.price) / priceRange) * drawHeight,
    }));

    /**
     * Build the SVG path string for the line.
     * M = MoveTo (first point), L = LineTo (every subsequent point).
     * toFixed(1) rounds to 1 decimal place — enough precision for pixel
     * rendering, and keeps the path string short for performance.
     */
    const lineStr = points
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`
      )
      .join(" ");

    /**
     * Build the fill path by extending the line path to close at the bottom.
     * - Go to bottom-right corner
     * - Go to bottom-left corner
     * - Z closes the path back to the start (M point)
     * This creates a closed polygon that the gradient fills.
     */
    const fillStr =
      lineStr +
      ` L${chartWidth.toFixed(1)},${height}` +
      ` L0,${height} Z`;

    return {
      linePath: lineStr,
      fillPath: fillStr,
      // isPositive: compare last close price against first close price
      isPositive: prices[prices.length - 1] >= prices[0],
    };
  }, [validData, chartWidth, height]);

  // ─── Edge case: not enough data to draw a line ───────────────────────────

  if (validData.length < 2) {
    return (
      <View
        style={{
          width: chartWidth,
          height,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text style={{ color: COLOR_NEUTRAL, fontSize: 13 }}>
          No price data available
        </Text>
      </View>
    );
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  const strokeColor = lineColor ?? (isPositive ? COLOR_UP : COLOR_DOWN);

  return (
    /**
     * WHY Svg wraps Path (not View):
     * react-native-svg renders using the platform's native SVG engine (Android's
     * Canvas API, iOS's Core Graphics). It is NOT an HTML SVG in a WebView —
     * it's native GPU-accelerated drawing. Path, Defs, LinearGradient are all
     * react-native-svg components that map to native drawing calls.
     */
    <Svg width={chartWidth} height={height}>
      <Defs>
        {/**
         * LinearGradient — fades from semi-transparent line colour at the top
         * to fully transparent at the bottom. This is the "area fill" effect
         * seen across modern finance apps.
         *
         * x1/y1 = gradient start (top), x2/y2 = gradient end (bottom).
         * Values are proportional (0 = start of axis, 1 = end of axis).
         * stopOpacity 0.25 at top → 0 at bottom = subtle glow, not a solid block.
         */}
        <LinearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={strokeColor} stopOpacity={0.25} />
          <Stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
        </LinearGradient>
      </Defs>

      {/* Gradient fill area — same path as the line but closed and filled */}
      {showGradient ? <Path d={fillPath} fill="url(#priceGradient)" /> : null}

      {/**
       * The price line itself.
       * strokeLinecap="round" — rounded ends at start and finish of the line.
       * strokeLinejoin="round" — rounded corners at every price point.
       * Together these eliminate the sharp jagged appearance of raw M/L paths.
       * fill="none" — critical: without this, SVG fills the path interior black.
       */}
      <Path
        d={linePath}
        stroke={strokeColor}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

/**
 * TokenCard.tsx — Presentational component for a single trending token row.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This component does ONE thing: render a token's data as a tappable row.
 * It does not fetch data, manage state, or handle navigation logic.
 * Those concerns live in the hook and screen respectively.
 *
 * SOLID: Interface Segregation Principle (ISP)
 * TokenCardProps only exposes what this component needs: the token object
 * and an onPress callback. Nothing else is passed in.
 *
 * OOP: Encapsulation
 * Price formatting, percentage formatting, and image fallback logic are
 * all internal to this file. The screen never knows how "$0.0000023" was
 * computed — it just passes a raw number and gets a formatted string shown.
 *
 * OOP: Abstraction
 * The screen passes a Token and an onPress handler. It never knows whether
 * we're using an Image, a View fallback, or anything else internally.
 * The implementation detail is hidden behind the component interface.
 *
 * CONCEPT CONNECTION (React Native):
 * In React Native there is no HTML. Instead of <div>, <p>, <img> we use
 * View, Text, Image from 'react-native'. NativeWind lets us style these
 * with Tailwind className strings exactly like we would in web — the
 * classes get compiled to React Native StyleSheet objects under the hood.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
} from "react-native";
import { Token } from "../types/token";

// ─── Props ────────────────────────────────────────────────────────────────────

/**
 * TokenCardProps — The public interface of this component.
 *
 * WHY onPress takes the full Token object (not just address):
 * The Token Details screen (Block 2) will need name, symbol, price etc.
 * to display immediately while it fetches deeper data. Passing the full
 * object avoids a loading flash on the details screen.
 */
interface TokenCardProps {
  /** The token data to display in this row. */
  token: Token;

  /**
   * Called when the user taps the card.
   * The parent screen handles navigation — this component never imports
   * a navigation library. That's SRP: one job per file.
   */
  onPress: (token: Token) => void;
}

// ─── Pure formatting helpers ──────────────────────────────────────────────────

/**
 * formatPrice — Formats a raw USD price with adaptive decimal precision.
 *
 * WHY adaptive precision:
 * Solana meme coins range from $0.00000001 (new launches) to $200+ (SOL).
 * A fixed 2-decimal format would show $0.00 for most meme coins — useless.
 * We pick the number of decimal places based on the magnitude of the price.
 *
 * OOP: Encapsulation — callers never see this logic, just the formatted string.
 *
 * @param price - Raw price in USD (e.g. 0.00000234 or 182.5)
 * @returns Formatted price string (e.g. "$0.0000023" or "$182.50")
 */
const formatPrice = (price: number): string => {
  if (!price || price === 0) return "$0.00";
  if (price >= 1_000) {
    return "$" + price.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  if (price >= 1)     return `$${price.toFixed(2)}`;
  if (price >= 0.01)  return `$${price.toFixed(4)}`;
  if (price >= 0.0001) return `$${price.toFixed(6)}`;
  // Very small values: use toPrecision to avoid "$0.000000e-8" nonsense
  return `$${price.toPrecision(3)}`;
};

/**
 * formatPercent — Formats a 24h percentage change with explicit sign.
 *
 * WHY explicit sign:
 * "+2.34%" and "-2.34%" are immediately scannable. Without the +, positive
 * and negative values look similar at a glance — bad UX for a trading app.
 *
 * @param change - Raw percentage (e.g. 2.34 or -5.67)
 * @returns Formatted string (e.g. "+2.34%" or "-5.67%")
 */
const formatPercent = (change: number): string => {
  if (change === null || change === undefined) return "0.00%";
  const sign = change >= 0 ? "+" : "";
  return `${sign}${change.toFixed(2)}%`;
};

/**
 * formatMarketCap — Abbreviates large numbers with B/M/K suffixes.
 *
 * WHY abbreviate:
 * "$1,234,567,890" takes too much space in a compact card row.
 * "$1.23B" is instant to read — standard in crypto UIs.
 *
 * @param value - Raw market cap in USD
 * @returns Abbreviated string (e.g. "$1.23B", "$456.78M", "$12.3K")
 */
const formatMarketCap = (value: number): string => {
  if (!value || value === 0) return "N/A";
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000)     return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000)         return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
};

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * TokenCard — Renders one tappable row in the trending tokens list.
 *
 * Layout (left → right):
 *   [rank]  [logo/fallback]  [name + symbol + mcap]  [price + 24h change]
 *
 * CONCEPT CONNECTION:
 * React Native uses Flexbox by default — every View is a flex container.
 * `flex-row` makes children line up horizontally (like CSS flex-direction: row).
 * `flex-1` on the middle section makes it grow to fill available space,
 * pushing the price/change block to the right edge. This is the standard
 * React Native pattern for left-content + right-content card layouts.
 *
 * @param token - The Token object to display
 * @param onPress - Called with the token when the user taps the card
 */
const TokenCard: React.FC<TokenCardProps> = ({ token, onPress }) => {
  /**
   * imageError — tracks whether the logo URL failed to load.
   *
   * WHY local state:
   * Network images fail silently in React Native if we don't handle it.
   * We track the failure with local state and swap in a letter-avatar
   * fallback. This is standard React Native image handling.
   */
  const [imageError, setImageError] = useState(false);

  /**
   * Derive display values once, at the top of the render.
   * WHY not inline in JSX: keeps the JSX readable and the logic testable.
   */
  const isPositive = token.priceChange24h >= 0;

  /**
   * NativeWind dynamic classes:
   * We can't use template literals to build class names dynamically in
   * Tailwind (the purger won't see them). Instead we define both full
   * class strings and pick one with a ternary — Tailwind sees both strings
   * at build time and includes them in the output.
   */
  const changeTextColor = isPositive
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-red-600 dark:text-red-400";
  const changeBgColor = isPositive
    ? "bg-emerald-500/10 border-emerald-500/20"
    : "bg-red-500/10 border-red-500/20";

  return (
    /**
     * TouchableOpacity — React Native's tappable wrapper.
     *
     * WHY TouchableOpacity over Pressable:
     * TouchableOpacity gives a visual fade-to-opacity on press, which is
     * the standard mobile feedback pattern. activeOpacity={0.7} means the
     * card dims to 70% opacity when held — clear without being jarring.
     *
     * CONCEPT CONNECTION:
     * There is no onClick in React Native. Touch events use onPress.
     * The bridge between your finger and the JS thread is handled by the
     * native gesture system — React Native translates it to onPress for us.
     */
    <TouchableOpacity
      className="mx-4 mb-2.5 flex-row items-center rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-900 px-3.5 py-3 active:bg-neutral-100 dark:active:bg-neutral-800/70"
      onPress={() => onPress(token)}
      activeOpacity={0.7}
    >
      {/* ── Rank ──────────────────────────────────────────────────────────── */}
      {token.rank !== undefined && (
        <View className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 items-center justify-center mr-3">
          <Text className="text-neutral-500 dark:text-neutral-300 text-xs font-extrabold">
            {token.rank}
          </Text>
        </View>
      )}

      {/* ── Logo / letter fallback ─────────────────────────────────────── */}
      {/**
       * WHY two branches (Image vs View fallback):
       * Many Solana meme tokens have broken or missing logo URLs.
       * If we render an Image that fails, we get a blank grey box.
       * Instead: try the Image, and if onError fires, flip imageError to
       * true so React re-renders with the letter-avatar fallback.
       *
       * CONCEPT CONNECTION:
       * This is React's unidirectional data flow — state change triggers
       * re-render, which picks the fallback branch. No imperative DOM
       * manipulation needed.
       */}
      {!imageError && token.logoURI ? (
        <Image
          source={{ uri: token.logoURI }}
          className="w-12 h-12 rounded-full bg-neutral-200 dark:bg-neutral-800"
          onError={() => setImageError(true)}
        />
      ) : (
        /**
         * Letter-avatar fallback — shows first character of symbol in a
         * circle when the image is missing or broken.
         */
        <View className="w-12 h-12 rounded-full bg-neutral-200 dark:bg-neutral-800 items-center justify-center">
          <Text className="text-neutral-950 dark:text-white text-sm font-bold">
            {token.symbol?.charAt(0) ?? "?"}
          </Text>
        </View>
      )}

      {/* ── Name + symbol + market cap ────────────────────────────────── */}
      {/**
       * flex-1 here is the key layout trick:
       * This View expands to fill all remaining horizontal space between
       * the logo and the price block, pushing the price to the right edge.
       */}
      <View className="flex-1 ml-3">
        {/**
         * numberOfLines={1} + ellipsis:
         * Token names like "Jeo Boden" are short, but some are very long.
         * numberOfLines={1} clamps to one line; React Native adds "..." 
         * automatically when the text overflows. No CSS needed.
         */}
        <Text
          className="text-neutral-950 dark:text-white text-base font-extrabold"
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {token.name}
        </Text>
        <Text className="text-neutral-500 dark:text-neutral-400 text-xs mt-0.5">
          {token.symbol}
          {token.marketCap > 0 && (
            <Text className="text-neutral-400 dark:text-neutral-500">
              {" · MC "}{formatMarketCap(token.marketCap)}
            </Text>
          )}
        </Text>
      </View>

      {/* ── Price + 24h change ────────────────────────────────────────── */}
      <View className="items-end ml-3">
        <Text className="text-neutral-950 dark:text-white text-base font-extrabold">
          {formatPrice(token.price)}
        </Text>

        {/**
         * Pill badge for % change.
         * WHY a pill instead of plain text: gives instant visual weight —
         * the eye sees green/red before reading the number. Standard in
         * modern crypto UIs.
         *
         * The bg is 10% opacity of the text color so it's subtle on dark bg.
         */}
        <View className={`${changeBgColor} border px-2.5 py-1 rounded-full mt-1`}>
          <Text className={`${changeTextColor} text-xs font-extrabold`}>
            {formatPercent(token.priceChange24h)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default TokenCard;

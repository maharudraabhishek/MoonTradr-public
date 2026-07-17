/**
 * LoginHero.tsx - Branded auth hero for MoonTradr.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This component renders only the visual login hero. It does not start auth,
 * read Privy state, navigate, or call external services.
 *
 * OOP: Encapsulation
 * Logo sizing, decorative labels, and meme/trading motifs stay inside this
 * presentational component.
 */

import React from "react";
import { Image, ImageSourcePropType, Text, View } from "react-native";

type LoginHeroProps = {
  logoSource: ImageSourcePropType;
};

const HERO_LABELS = [
  { text: "Discover", className: "left-0 top-8 border-emerald-300/30 bg-emerald-400/10" },
  { text: "Trade", className: "right-2 top-24 border-yellow-300/30 bg-yellow-400/10" },
  { text: "Portfolio", className: "left-8 bottom-2 border-white/10 bg-white/5" },
] as const;

/**
 * LoginHero - Renders the logo-led first-run visual.
 *
 * WHAT it does:
 * Places the provided mascot logo in a black crypto-style hero with small
 * trading labels and token/candle motifs.
 *
 * WHY it exists:
 * MoonTradr needs confident spacing and personality without screenshot
 * pasted UI or fake auth providers.
 *
 * HOW it stays safe:
 * The component receives a static image source and renders no business logic.
 */
const LoginHero: React.FC<LoginHeroProps> = ({ logoSource }) => (
  <View className="items-center">
    <View className="relative h-72 w-full items-center justify-center">
      <View className="absolute h-48 w-48 rounded-full border border-emerald-300/10 bg-emerald-400/5" />
      <View className="absolute h-64 w-64 rounded-full border border-white/5" />

      {HERO_LABELS.map((label) => (
        <View
          key={label.text}
          className={`absolute rounded-full border px-3 py-1.5 ${label.className}`}
        >
          <Text className="text-white text-xs font-extrabold">
            {label.text}
          </Text>
        </View>
      ))}

      <View className="absolute right-10 bottom-9 h-14 w-14 rounded-full border border-emerald-300/20 bg-neutral-900 items-center justify-center">
        <Text className="text-emerald-300 text-2xl font-extrabold">$</Text>
      </View>

      <View className="absolute left-12 top-24 flex-row items-end">
        <View className="h-7 w-1.5 rounded-full bg-emerald-400/70" />
        <View className="ml-1 h-12 w-1.5 rounded-full bg-white/20" />
        <View className="ml-1 h-9 w-1.5 rounded-full bg-emerald-400/50" />
      </View>

      <Image
        source={logoSource}
        className="h-36 w-36 rounded-full"
        resizeMode="contain"
      />
    </View>

    <Text className="text-white text-5xl font-extrabold tracking-normal">
      Welcome!
    </Text>
    <Text className="text-neutral-300 text-base leading-6 text-center mt-4 px-4">
      Trade Solana memecoins with a Privy-powered wallet.
    </Text>
  </View>
);

export default LoginHero;

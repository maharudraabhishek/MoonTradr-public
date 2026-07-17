import React from "react";
import { View } from "react-native";
import Svg, { Circle, Path, Polygon, Rect } from "react-native-svg";

type WalletLogoProps = {
  size?: number;
};

export const SolanaLogo: React.FC<WalletLogoProps> = ({ size = 72 }) => (
  <Svg width={size} height={size} viewBox="0 0 72 72">
    <Path d="M17 19h40l-8 8H9l8-8Z" fill="#14F195" />
    <Path d="M9 32h40l-8 8H17l-8-8Z" fill="#9945FF" />
    <Path d="M17 45h40l-8 8H9l8-8Z" fill="#14F195" />
  </Svg>
);

export const BnbLogo: React.FC<WalletLogoProps> = ({ size = 72 }) => (
  <Svg width={size} height={size} viewBox="0 0 72 72">
    <Path d="M36 8 49 16 36 24 23 16 36 8Z" fill="#F3BA2F" />
    <Path d="M18 20 31 28 18 36 5 28 18 20Z" fill="#F3BA2F" />
    <Path d="M54 20 67 28 54 36 41 28 54 20Z" fill="#F3BA2F" />
    <Path d="M36 32 49 40 36 48 23 40 36 32Z" fill="#F3BA2F" />
    <Path d="M18 44 31 52 18 60 5 52 18 44Z" fill="#F3BA2F" />
    <Path d="M54 44 67 52 54 60 41 52 54 44Z" fill="#F3BA2F" />
    <Path d="M36 56 45 61 36 66 27 61 36 56Z" fill="#F3BA2F" />
  </Svg>
);

export const BaseLogo: React.FC<WalletLogoProps> = ({ size = 72 }) => (
  <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
    <View style={{ width: size * 0.62, height: size * 0.62, backgroundColor: "#0000FF" }} />
  </View>
);

export const EthereumLogo: React.FC<WalletLogoProps> = ({ size = 72 }) => (
  <Svg width={size} height={size} viewBox="0 0 72 72">
    <Polygon points="36,5 14,38 36,28 58,38" fill="#E8D8FF" />
    <Polygon points="36,5 36,28 58,38" fill="#A8B6FF" />
    <Polygon points="14,42 36,67 36,33" fill="#D6C8FF" />
    <Polygon points="58,42 36,67 36,33" fill="#7B8CFF" />
    <Polygon points="14,38 36,28 36,33 14,42" fill="#8EA2FF" />
    <Polygon points="58,38 36,28 36,33 58,42" fill="#4257D8" />
  </Svg>
);

export const UsdcLogo: React.FC<WalletLogoProps> = ({ size = 72 }) => (
  <Svg width={size} height={size} viewBox="0 0 72 72">
    <Circle cx="36" cy="36" r="30" fill="#2775CA" />
    <Path
      d="M26 25c0-5 4-8 10-8s10 3 10 8M26 47c0 5 4 8 10 8s10-3 10-8"
      stroke="#FFFFFF"
      strokeWidth="5"
      strokeLinecap="round"
      fill="none"
    />
    <Path d="M36 16v40" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
    <Path
      d="M44 29c-2-3-5-4-8-4-4 0-7 2-7 5 0 8 16 2 16 12 0 4-4 7-9 7-4 0-7-1-10-4"
      stroke="#FFFFFF"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
    />
    <Path
      d="M18 22a25 25 0 0 0 0 28M54 22a25 25 0 0 1 0 28"
      stroke="#FFFFFF"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
    />
    <Rect x="5" y="8" width="12" height="4" rx="1" fill="#14F195" />
    <Rect x="5" y="14" width="12" height="4" rx="1" fill="#9945FF" />
  </Svg>
);

export const UsdtLogo: React.FC<WalletLogoProps> = ({ size = 72 }) => (
  <Svg width={size} height={size} viewBox="0 0 72 72">
    <Circle cx="36" cy="36" r="30" fill="#FFFFFF" />
    <Path d="M36 7 64 36 36 65 8 36 36 7Z" fill="#26A17B" />
    <Path d="M22 25h28v7H40v6c8 1 14 3 14 6s-8 6-18 6-18-3-18-6 6-5 14-6v-6H22v-7Z" fill="#FFFFFF" />
    <Path d="M25 44c3 1 7 2 11 2s8-1 11-2c-3-1-7-2-11-2s-8 1-11 2Z" fill="#26A17B" />
    <Rect x="5" y="8" width="12" height="4" rx="1" fill="#14F195" />
    <Rect x="5" y="14" width="12" height="4" rx="1" fill="#9945FF" />
  </Svg>
);

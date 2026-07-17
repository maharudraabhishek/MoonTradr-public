/**
 * SplashScreen.tsx - MoonTradr's branded first auth screen.
 *
 * The artwork is decorative; all product copy and controls remain native so
 * they stay accessible, crisp, and easy to update.
 */

import React from "react";
import {
  ImageBackground,
  ImageSourcePropType,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { AuthStackParamList } from "../navigation/types";

type SplashNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  "Splash"
>;

const SPLASH_ART = require("../assets/moontradr-splash.png") as ImageSourcePropType;

const SplashScreen: React.FC = () => {
  const navigation = useNavigation<SplashNavigationProp>();

  return (
    <SafeAreaView className="flex-1 bg-[#02040B]" edges={["top", "bottom"]}>
      <StatusBar style="light" />

      <ImageBackground
        source={SPLASH_ART}
        className="flex-1"
        resizeMode="cover"
      >
        <View className="flex-1 justify-end px-6 pb-6">
          <View className="mb-9">
            <View className="mb-5 self-start flex-row items-center rounded-full border border-[#8E86FF]/30 bg-[#11142A]/80 px-3 py-2">
              <View className="mr-2 h-2 w-2 rounded-full bg-[#7DE8E2]" />
              <Text className="text-[11px] font-extrabold tracking-widest text-[#C9C6FF]">
                BUILT FOR SOLANA
              </Text>
            </View>

            <Text className="text-5xl font-extrabold tracking-tight text-white">
              MoonTradr
            </Text>
            <Text className="mt-3 max-w-[320px] text-base leading-6 text-[#A9AEC3]">
              Follow momentum. Trade with clarity.
            </Text>
          </View>

          <TouchableOpacity
            className="h-14 items-center justify-center rounded-full bg-[#A99BFF]"
            onPress={() => navigation.navigate("Login")}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Sign in to MoonTradr"
          >
            <Text className="text-lg font-extrabold text-[#090A12]">
              Get started
            </Text>
          </TouchableOpacity>

          <Text className="mt-4 text-center text-xs leading-5 text-[#62697E]">
            Real market data. Your Privy-powered wallet.
          </Text>
        </View>
      </ImageBackground>
    </SafeAreaView>
  );
};

export default SplashScreen;

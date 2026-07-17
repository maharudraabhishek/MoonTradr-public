/**
 * LoginScreen.tsx - Privy Google auth entry for MoonTradr.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This screen coordinates the real auth trigger and signed-out layout only.
 * It does not own app routing, wallet creation, market data, or trading logic.
 *
 * SOLID: Dependency Inversion Principle (DIP)
 * The screen depends on Privy's OAuth hook contract and dumb auth components,
 * not on lower-level browser/session implementation details.
 *
 * OOP: Encapsulation
 * Runtime support checks, readable error mapping, and mounted-state protection
 * stay private to this screen.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Image,
  ImageSourcePropType,
  Platform,
  ScrollView,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from "react-native";
import Constants from "expo-constants";
import { StatusBar } from "expo-status-bar";
import * as Linking from "expo-linking";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useLoginWithOAuth } from "@privy-io/expo";
import { AuthStackParamList } from "../navigation/types";

const GOOGLE_REDIRECT_PATH = "/";
const MOONTRADR_MARK = require("../assets/moontradr-mark.png") as ImageSourcePropType;

type LoginNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  "Login"
>;

type RuntimeSupport = {
  canUseOAuth: boolean;
  returnUrl: string;
  message: string | null;
};

/**
 * getRuntimeSupport - Detects whether native OAuth can work.
 *
 * WHAT it does:
 * Builds the app callback URL and blocks Expo Go sessions.
 *
 * WHY it exists:
 * Privy OAuth needs the MoonTradr native development build for a stable scheme.
 *
 * HOW it connects to auth:
 * The CTA disables itself when the runtime cannot complete Google OAuth.
 */
const getRuntimeSupport = (): RuntimeSupport => {
  const returnUrl = Linking.createURL(GOOGLE_REDIRECT_PATH);
  const isExpoGo =
    Constants.appOwnership === "expo" || returnUrl.startsWith("exp://");

  if (isExpoGo) {
    return {
      canUseOAuth: false,
      returnUrl,
      message:
        "Google sign-in requires the MoonTradr development build. Expo Go does not provide a stable OAuth callback URL.",
    };
  }

  return {
    canUseOAuth: true,
    returnUrl,
    message: null,
  };
};

/**
 * getReadableAuthError - Converts unknown auth failures into safe copy.
 *
 * WHAT it does:
 * Maps cancellation, network, redirect, and generic errors to user copy.
 *
 * WHY it exists:
 * Raw OAuth errors can be noisy and should not leak implementation details.
 *
 * HOW it connects to auth:
 * LoginScreen renders this message without changing Privy's actual state.
 */
const getReadableAuthError = (error: unknown, returnUrl: string): string => {
  const fallbackMessage = "Google sign-in failed. Please try again.";

  if (!(error instanceof Error)) {
    return typeof error === "string" && error.trim()
      ? error.trim()
      : fallbackMessage;
  }

  const message = error.message.trim();
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes("cancel")) {
    return "Google sign-in was cancelled.";
  }

  if (lowerMessage.includes("network") || lowerMessage.includes("fetch")) {
    return "Network error during Google sign-in. Check the emulator connection and try again.";
  }

  if (lowerMessage.includes("redirect") || lowerMessage.includes("scheme")) {
    return `Privy rejected the callback URL. Confirm this URL is allowed in the Privy mobile client: ${returnUrl}`;
  }

  return message || fallbackMessage;
};

const showGoogleOnlyMessage = (): void => {
  const message = "please use google sign in for now";

  if (Platform.OS === "android") {
    ToastAndroid.show(message, ToastAndroid.SHORT);
    return;
  }

  Alert.alert("Use Google", message);
};

const SocialButton: React.FC<{
  provider: "apple" | "google" | "x";
  disabled?: boolean;
  onPress: () => void;
}> = ({ provider, disabled = false, onPress }) => {
  const iconColor = disabled ? "#6B7280" : provider === "google" ? "#000000" : "#FFFFFF";
  const buttonClass = disabled
    ? "border-[#374151] bg-[#111827]"
    : provider === "google"
      ? "border-white bg-white"
      : "border-white bg-black";

  return (
    <TouchableOpacity
      className={`h-14 w-14 rounded-full border-2 items-center justify-center ${buttonClass}`}
      onPress={onPress}
      activeOpacity={0.78}
    >
      {provider === "apple" ? (
        <Ionicons name="logo-apple" size={28} color={iconColor} />
      ) : provider === "google" ? (
        <Ionicons name="logo-google" size={28} color={iconColor} />
      ) : (
        <Text className={`text-[28px] font-light ${disabled ? "text-[#6B7280]" : "text-white"}`}>
          X
        </Text>
      )}
    </TouchableOpacity>
  );
};

/**
 * LoginScreen - Renders the branded MoonTradr auth experience.
 *
 * WHAT it does:
 * Shows MoonTradr's branded login visuals and starts real Privy Google OAuth.
 *
 * WHY it exists:
 * First-run auth should feel like the product, not a default Expo/auth demo.
 *
 * HOW it preserves behavior:
 * The existing login call, redirect path, error handling, and auth stack
 * ownership remain unchanged.
 */
const LoginScreen: React.FC = () => {
  const navigation = useNavigation<LoginNavigationProp>();
  const { login, state } = useLoginWithOAuth();
  const runtimeSupport = useMemo(getRuntimeSupport, []);
  const mountedRef = useRef(true);

  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const sdkError =
    state.status === "error" && state.error
      ? getReadableAuthError(state.error, runtimeSupport.returnUrl)
      : null;
  const visibleError = localError ?? sdkError;
  const isLoading = isSubmitting || state.status === "loading";
  const canSubmit = runtimeSupport.canUseOAuth && !isLoading;

  const handleGooglePress = async (): Promise<void> => {
    if (!canSubmit) {
      return;
    }

    try {
      setIsSubmitting(true);
      setLocalError(null);

      const user = await login({
        provider: "google",
        redirectUri: GOOGLE_REDIRECT_PATH,
      });

      if (!user) {
        throw new Error("Google sign-in completed without a Privy user.");
      }
    } catch (error: unknown) {
      if (mountedRef.current) {
        setLocalError(getReadableAuthError(error, runtimeSupport.returnUrl));
      }
    } finally {
      if (mountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top", "bottom"]}>
      <StatusBar style="light" />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="min-h-full px-6 pb-6 pt-4">
          <View className="h-16 flex-row items-center justify-center">
            <TouchableOpacity
              className="absolute left-0 h-12 w-12 items-center justify-center"
              onPress={() => navigation.goBack()}
              activeOpacity={0.78}
            >
              <Ionicons name="chevron-back" size={38} color="#FFFFFF" />
            </TouchableOpacity>
            <Text className="text-4xl font-extrabold text-white">
              Welcome!
            </Text>
          </View>

          <View className="flex-1 items-center justify-center pb-28">
            <Image
              source={MOONTRADR_MARK}
              className="h-44 w-44"
              resizeMode="contain"
            />

            <Text className="mt-5 text-3xl font-extrabold tracking-tight text-white">
              MoonTradr
            </Text>

            <View className="mt-16 flex-row items-center justify-center gap-8">
              <SocialButton
                provider="apple"
                disabled
                onPress={showGoogleOnlyMessage}
              />
              <SocialButton
                provider="google"
                disabled={!canSubmit}
                onPress={handleGooglePress}
              />
              <SocialButton
                provider="x"
                disabled
                onPress={showGoogleOnlyMessage}
              />
            </View>

            {visibleError ? (
              <View className="mt-7 w-full rounded-[8px] border border-red-400/25 bg-red-500/10 px-4 py-3">
                <Text className="text-red-100 text-sm leading-5">
                  {visibleError}
                </Text>
              </View>
            ) : null}

            {runtimeSupport.message ? (
              <View className="mt-4 w-full rounded-[8px] border border-amber-300/25 bg-amber-400/10 px-4 py-3">
                <Text className="text-amber-100 text-xs leading-5">
                  {runtimeSupport.message}
                </Text>
                <Text className="text-amber-200/70 text-[10px] leading-4 mt-2">
                  Current callback URL: {runtimeSupport.returnUrl}
                </Text>
              </View>
            ) : null}
          </View>

          <View className="pb-5">
            <TouchableOpacity
              className={`h-14 flex-row rounded-full border-2 border-white items-center justify-center ${
                canSubmit ? "bg-white" : "bg-white/5 opacity-60"
              }`}
              disabled={!canSubmit}
              onPress={handleGooglePress}
              activeOpacity={0.86}
            >
              {isLoading ? null : (
                <Ionicons name="logo-google" size={24} color="#000000" />
              )}
              <Text className="ml-3 text-lg font-extrabold text-black">
                {isLoading ? "Opening Google..." : "Continue with Google"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default LoginScreen;

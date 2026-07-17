import "fast-text-encoding";
import "react-native-get-random-values";
import "@ethersproject/shims";
import "./global.css";

import React, { Component, ReactNode, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { PrivyProvider, usePrivy } from "@privy-io/expo";
import { Ionicons } from "@expo/vector-icons";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useTheme } from "./theme";
import SplashScreen from "./screens/SplashScreen";
import LoginScreen from "./screens/LoginScreen";
import HomeScreen from "./screens/TrendingScreen";
import FeedScreen from "./screens/FeedScreen";
import SearchScreen from "./screens/SearchScreen";
import TokenDetailsScreen from "./screens/TokenDetailsScreen";
import LaunchMemecoinScreen from "./screens/LaunchMemecoinScreen";
import PortfolioScreen from "./screens/PortfolioScreen";
import MenuScreen from "./screens/MenuScreen";
import WalletDepositAmountScreen from "./screens/WalletDepositAmountScreen";
import WalletDepositNetworkScreen from "./screens/WalletDepositNetworkScreen";
import WalletDepositTokenScreen from "./screens/WalletDepositTokenScreen";
import WalletReceiveScreen from "./screens/WalletReceiveScreen";
import WalletSendAmountScreen from "./screens/WalletSendAmountScreen";
import WalletSendTokenScreen from "./screens/WalletSendTokenScreen";
import WalletWithdrawScreen from "./screens/WalletWithdrawScreen";
import {
  AppTabParamList,
  AuthStackParamList,
  RootStackParamList,
} from "./navigation/types";

const AUTH_BOOTSTRAP_TIMEOUT_MS = 12000;

const AuthNativeStack = createNativeStackNavigator<AuthStackParamList>();
const AppNativeStack = createNativeStackNavigator<RootStackParamList>();
const AppBottomTabs = createBottomTabNavigator<AppTabParamList>();

const normalizePublicEnvValue = (value: string | undefined): string | null => {
  const trimmedValue = value?.trim();
  return trimmedValue ? trimmedValue : null;
};

const isMissingOrPlaceholder = (value: string | null): boolean =>
  !value || value.startsWith("your_") || value.endsWith("_here");

const PRIVY_APP_ID = normalizePublicEnvValue(process.env.EXPO_PUBLIC_PRIVY_APP_ID);
const PRIVY_CLIENT_ID = normalizePublicEnvValue(
  process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID,
);

const getSafeErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }

  if (typeof error === "string" && error.trim().length > 0) {
    return error.trim();
  }

  return "Unexpected app error.";
};

interface FatalErrorScreenProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const FatalErrorScreen: React.FC<FatalErrorScreenProps> = ({
  title,
  message,
  actionLabel,
  onAction,
}) => (
  <View className="flex-1 bg-white dark:bg-neutral-950 items-center justify-center px-6">
    <View className="w-full rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-5 py-5">
      <Text className="text-red-800 dark:text-red-200 text-lg font-bold text-center">
        {title}
      </Text>
      <Text className="text-red-700 dark:text-red-300 text-sm text-center leading-5 mt-3">
        {message}
      </Text>

      {actionLabel && onAction ? (
        <TouchableOpacity
          className="h-12 rounded-xl bg-neutral-950 dark:bg-white items-center justify-center mt-5"
          onPress={onAction}
          activeOpacity={0.8}
        >
          <Text className="text-white dark:text-neutral-950 text-base font-semibold">
            {actionLabel}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  </View>
);

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[MoonTradr] Unhandled render error", error);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <FatalErrorScreen
          // title="MoonTradr crashed"
          title="MoonTradr crashed"
          message={getSafeErrorMessage(this.state.error)}
          actionLabel="Try again"
          onAction={this.reset}
        />
      );
    }

    return this.props.children;
  }
}

const SetupErrorScreen: React.FC = () => (
  <SafeAreaProvider>
    <FatalErrorScreen
      title="Privy setup is incomplete"
      // message="Add EXPO_PUBLIC_PRIVY_APP_ID and EXPO_PUBLIC_PRIVY_CLIENT_ID before starting MoonTradr."
      message="Add EXPO_PUBLIC_PRIVY_APP_ID and EXPO_PUBLIC_PRIVY_CLIENT_ID before starting MoonTradr."
    />
  </SafeAreaProvider>
);

const LoadingScreen: React.FC = () => {
  const { colors } = useTheme();

  return (
    <View className="flex-1 bg-black items-center justify-center px-6">
      <StatusBar style="light" />
      <View className="h-24 w-24 rounded-full border border-emerald-300/20 bg-emerald-400/10 items-center justify-center mb-6">
        <Text className="text-emerald-300 text-3xl font-extrabold">MT</Text>
      </View>
      <ActivityIndicator size="large" color={colors.accent.positive} />
      <Text className="text-neutral-400 text-sm mt-4">
        Checking session...
      </Text>
    </View>
  );
};

interface AuthStartupErrorScreenProps {
  message: string;
  onRetry: () => void;
}

const AuthStartupErrorScreen: React.FC<AuthStartupErrorScreenProps> = ({
  message,
  onRetry,
}) => (
  <FatalErrorScreen
    title="Could not check session"
    message={message}
    actionLabel="Retry"
    onAction={onRetry}
  />
);

const AuthStack: React.FC = () => (
  <AuthNativeStack.Navigator
    initialRouteName="Splash"
    screenOptions={{ headerShown: false, animation: "slide_from_right" }}
  >
    <AuthNativeStack.Screen name="Splash" component={SplashScreen} />
    <AuthNativeStack.Screen name="Login" component={LoginScreen} />
  </AuthNativeStack.Navigator>
);

/**
 * AppTabs - Signed-in product shell for real root destinations.
 *
 * WHAT it does:
 * Presents Home, Feed, Search, and Account as bottom tabs without adding fake
 * unsupported social/payment surfaces.
 *
 * WHY it exists:
 * The product navigation preserves the existing
 * TokenDetails stack push and wallet/launch routes above tabs.
 *
 * HOW it connects to navigation:
 * AppStack mounts this tab shell at `AppTabs`, then pushes TokenDetails and
 * Menu above it.
 */
const AppTabs: React.FC = () => {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 12);
  const tabBarHeight = 68 + bottomPadding;

  return (
    <AppBottomTabs.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "#000000" },
        tabBarActiveTintColor: "#FFFFFF",
        tabBarInactiveTintColor: "#6B7280",
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "700",
          marginTop: 1,
        },
        tabBarStyle: {
          backgroundColor: "#000000",
          borderTopColor: "#111827",
          borderTopWidth: 1,
          height: tabBarHeight,
          paddingTop: 8,
          paddingBottom: bottomPadding,
        },
      }}
    >
      <AppBottomTabs.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={focused ? 29 : 27}
              color={color}
            />
          ),
        }}
      />
      <AppBottomTabs.Screen
        name="Feed"
        component={FeedScreen}
        options={{
          tabBarLabel: "Feed",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "newspaper" : "newspaper-outline"}
              size={focused ? 29 : 27}
              color={color}
            />
          ),
        }}
      />
      <AppBottomTabs.Screen
        name="Search"
        component={SearchScreen}
        options={{
          tabBarLabel: "Search",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "search" : "search-outline"}
              size={focused ? 29 : 27}
              color={color}
            />
          ),
        }}
      />
      <AppBottomTabs.Screen
        name="Account"
        component={PortfolioScreen}
        options={{
          tabBarLabel: "Account",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "person-circle" : "person-circle-outline"}
              size={focused ? 30 : 28}
              color={color}
            />
          ),
        }}
      />
    </AppBottomTabs.Navigator>
  );
};

const AppStack: React.FC = () => {
  const { isDark } = useTheme();

  return (
    <AppNativeStack.Navigator
      initialRouteName="AppTabs"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: isDark ? "#0A0A0A" : "#FFFFFF" },
        animation: "slide_from_right",
      }}
    >
      <AppNativeStack.Screen name="AppTabs" component={AppTabs} />
      <AppNativeStack.Screen name="TokenDetails" component={TokenDetailsScreen} />
      <AppNativeStack.Screen name="LaunchMemecoin" component={LaunchMemecoinScreen} />
      <AppNativeStack.Screen name="Menu" component={MenuScreen} />
      <AppNativeStack.Screen name="WalletReceive" component={WalletReceiveScreen} />
      <AppNativeStack.Screen
        name="WalletDepositNetwork"
        component={WalletDepositNetworkScreen}
      />
      <AppNativeStack.Screen
        name="WalletDepositToken"
        component={WalletDepositTokenScreen}
      />
      <AppNativeStack.Screen
        name="WalletDepositAmount"
        component={WalletDepositAmountScreen}
      />
      <AppNativeStack.Screen name="WalletSendToken" component={WalletSendTokenScreen} />
      <AppNativeStack.Screen name="WalletSendAmount" component={WalletSendAmountScreen} />
      <AppNativeStack.Screen name="WalletWithdraw" component={WalletWithdrawScreen} />
    </AppNativeStack.Navigator>
  );
};

interface AuthBootstrapGateProps {
  onRetry: () => void;
}

const AuthBootstrapGate: React.FC<AuthBootstrapGateProps> = ({ onRetry }) => {
  const { user, isReady, error } = usePrivy();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (isReady) {
      setTimedOut(false);
      return undefined;
    }

    const timeout = setTimeout(() => {
      setTimedOut(true);
    }, AUTH_BOOTSTRAP_TIMEOUT_MS);

    return () => clearTimeout(timeout);
  }, [isReady]);

  if (!isReady && timedOut) {
    return (
      <AuthStartupErrorScreen
        message="Privy did not finish restoring the saved session. Check network access and retry; the app will not keep spinning forever."
        onRetry={onRetry}
      />
    );
  }

  if (!isReady) {
    return <LoadingScreen />;
  }

  if (user) {
    return <AppStack />;
  }

  if (error) {
    return (
      <AuthStartupErrorScreen
        message={getSafeErrorMessage(error)}
        onRetry={onRetry}
      />
    );
  }

  return <AuthStack />;
};

const RootNavigator: React.FC<{ onRetryAuthBootstrap: () => void }> = ({
  onRetryAuthBootstrap,
}) => (
  <NavigationContainer>
    <AuthBootstrapGate onRetry={onRetryAuthBootstrap} />
  </NavigationContainer>
);

export default function App() {
  const [authProviderKey, setAuthProviderKey] = useState(0);

  if (
    isMissingOrPlaceholder(PRIVY_APP_ID) ||
    isMissingOrPlaceholder(PRIVY_CLIENT_ID)
  ) {
    return <SetupErrorScreen />;
  }

  const privyAppId = PRIVY_APP_ID;
  const privyClientId = PRIVY_CLIENT_ID;

  if (!privyAppId || !privyClientId) {
    return <SetupErrorScreen />;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppErrorBoundary>
          <PrivyProvider
            key={authProviderKey}
            appId={privyAppId}
            clientId={privyClientId}
            config={{
              embedded: {
                solana: {
                  /**
                   * WHAT: Creates a Solana embedded wallet during login when
                   * the authenticated user does not already have a wallet.
                   *
                   * WHY: Portfolio and Block 5 need a wallet address to load
                   * holdings, activity, and future trade state.
                   *
                   * HOW: Privy provisions the embedded Solana wallet and links
                   * it to the authenticated Privy user, so PortfolioScreen can
                   * read it from user.linkedAccounts.
                   */
                  createOnLogin: "users-without-wallets",
                },
              },
            }}
          >
            <RootNavigator
              onRetryAuthBootstrap={() =>
                setAuthProviderKey((currentKey) => currentKey + 1)
              }
            />
          </PrivyProvider>
        </AppErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

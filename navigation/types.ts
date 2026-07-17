/**
 * types.ts - Navigation param definitions only.
 *
 * SOLID: Interface Segregation Principle (ISP)
 * Auth, tab, and stack params are split so each screen imports only the route
 * contract it actually needs.
 *
 * OOP: Abstraction
 * Screens depend on these MoonTradr route contracts instead of hardcoding
 * navigator internals.
 */

import { NavigatorScreenParams } from "@react-navigation/native";
import { Token } from "../types/token";
import {
  WalletDepositNetwork,
  WalletDepositToken,
  WalletFlowEntryPoint,
  WalletSendToken,
} from "../types/walletActions";

/**
 * AuthStackParamList - Signed-out navigation routes.
 *
 * WHAT it does:
 * Defines the routes available before Privy auth is complete.
 *
 * WHY it exists:
 * Signed-out users should not be able to navigate into app screens.
 *
 * HOW it connects to navigation:
 * App.tsx mounts this stack when Privy has no authenticated user.
 */
export type AuthStackParamList = {
  Splash: undefined;
  Login: undefined;
};

/**
 * AppTabParamList - Real signed-in bottom tab destinations.
 *
 * WHAT it does:
 * Restricts the app shell to screens with real or honestly empty functionality.
 *
 * WHY it exists:
 * MoonTradr uses a four-tab app shell without
 * adding fake social, payment, or wallet-transfer surfaces.
 *
 * HOW it connects to navigation:
 * The tab navigator renders Home, Feed, Search, and Account as root app
 * surfaces. TokenDetails and Menu are pushed above this tab shell.
 */
export type AppTabParamList = {
  Home: undefined;
  Feed: undefined;
  Search: undefined;
  Account: undefined;
};

/**
 * RootStackParamList - Signed-in stack routes above the app shell.
 *
 * WHAT it does:
 * Keeps TokenDetails and Menu as pushed routes above the bottom tabs.
 *
 * WHY it exists:
 * TokenDetails pushes the launch draft route from its rocket action. Menu owns
 * sign out so root tabs do not expose logout controls.
 *
 * HOW it connects to navigation:
 * Home/Search navigate to TokenDetails with the selected token payload.
 * TokenDetails can push LaunchMemecoin. Account navigates to Menu from the
 * hamburger button.
 */
export type RootStackParamList = {
  AppTabs: NavigatorScreenParams<AppTabParamList> | undefined;
  TokenDetails: { token: Token };
  LaunchMemecoin: { entryPoint: "tokenDetails"; token: Token };
  Menu: undefined;
  WalletReceive: { entryPoint: WalletFlowEntryPoint } | undefined;
  WalletDepositNetwork: { entryPoint: WalletFlowEntryPoint } | undefined;
  WalletDepositToken: {
    entryPoint: WalletFlowEntryPoint;
    network: WalletDepositNetwork;
  };
  WalletDepositAmount: {
    entryPoint: WalletFlowEntryPoint;
    network: WalletDepositNetwork;
    token: WalletDepositToken;
  };
  WalletSendToken: { entryPoint: WalletFlowEntryPoint } | undefined;
  WalletSendAmount: {
    entryPoint: WalletFlowEntryPoint;
    token: WalletSendToken;
  };
  WalletWithdraw: { entryPoint: WalletFlowEntryPoint } | undefined;
};

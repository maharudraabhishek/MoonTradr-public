import React, { useMemo, useState } from "react";
import { Alert, Linking, Platform, Text, ToastAndroid, TouchableOpacity, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import {
  PrimaryWalletButton,
  WalletFlowLayout,
  WalletInfoCard,
  formatSolBalance,
} from "../components/wallet/WalletFlowLayout";
import { usePortfolio } from "../hooks/usePortfolio";
import { usePrivySolanaWallet } from "../hooks/usePrivySolanaWallet";
import { useWalletActions } from "../hooks/useWalletActions";
import { RootStackParamList } from "../navigation/types";
import { getSolanaNetwork } from "../services/solanaRpc";
import { getSolanaExplorerUrl } from "../services/walletActions";

type Navigation = NativeStackNavigationProp<RootStackParamList, "WalletDepositAmount">;

const FUNDING_AMOUNTS = [0.5, 1, 2];

const showToast = (message: string): void => {
  if (Platform.OS === "android") {
    ToastAndroid.show(message, ToastAndroid.SHORT);
    return;
  }

  Alert.alert("", message);
};

const WalletDepositAmountScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  useRoute<RouteProp<RootStackParamList, "WalletDepositAmount">>();
  const { walletAddress } = usePrivySolanaWallet();
  const normalizedWalletAddress = walletAddress?.trim() ?? "";
  const { holdings, refresh: refreshHoldings } = usePortfolio(normalizedWalletAddress);
  const { status, error, result, requestAirdrop, reset } =
    useWalletActions(refreshHoldings);
  const [selectedAmount, setSelectedAmount] = useState(0.5);
  const solanaNetwork = getSolanaNetwork();
  const isMainnet = solanaNetwork === "mainnet";
  const solBalance = useMemo(
    () => holdings.find((holding) => holding.symbol === "SOL")?.amount ?? 0,
    [holdings],
  );
  const isWorking =
    status === "requesting_airdrop" ||
    status === "confirming" ||
    status === "broadcasting";

  const handleCopy = async (): Promise<void> => {
    if (!normalizedWalletAddress) {
      Alert.alert("Wallet not ready", "Wallet not ready.");
      return;
    }

    await Clipboard.setStringAsync(normalizedWalletAddress);
    showToast("Wallet address copied.");
  };

  const handleExplorer = (): void => {
    if (!normalizedWalletAddress) {
      Alert.alert("Wallet not ready", "Wallet not ready.");
      return;
    }

    void Linking.openURL(
      getSolanaExplorerUrl({
        value: normalizedWalletAddress,
        type: "address",
        network: solanaNetwork,
      }),
    );
  };

  return (
    <WalletFlowLayout title="Deposit SOL" onBack={() => navigation.goBack()}>
      <WalletInfoCard
        address={normalizedWalletAddress || null}
        message={
          isMainnet
            ? "Mainnet funding requires sending real SOL to this wallet address. Devnet faucet is disabled on mainnet."
            : "Devnet faucet funding is for testing only. It is not a real payment."
        }
      />

      <View className="mx-5 mt-5 rounded-[8px] border border-white/10 bg-[#050816] px-4 py-4">
        <Text className="text-[12px] font-bold uppercase text-[#6B7280]">
          Current SOL balance
        </Text>
        <Text className="mt-1 text-[28px] font-extrabold text-white">
          {formatSolBalance(solBalance)}
        </Text>
        <Text className="mt-3 text-[13px] font-semibold leading-5 text-[#8B95A7]">
          {isMainnet
            ? "Send real SOL to the wallet address above. The devnet faucet is unavailable on mainnet."
            : "Select a devnet faucet amount. Success appears only after Solana finality confirms the airdrop."}
        </Text>
      </View>

      <View className="mx-5 mt-5 flex-row gap-3">
        {FUNDING_AMOUNTS.map((amount) => {
          const selected = selectedAmount === amount;
          return (
            <TouchableOpacity
              key={amount}
              className={`min-h-12 flex-1 items-center justify-center rounded-full border ${
                selected
                  ? "border-[#FFD386] bg-[#FFD386]"
                  : "border-white/15 bg-[#050816]"
              }`}
              disabled={isMainnet || isWorking}
              onPress={() => setSelectedAmount(amount)}
              activeOpacity={0.8}
            >
              <Text className={`text-[15px] font-extrabold ${selected ? "text-black" : "text-white"}`}>
                {amount} SOL
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View className="mx-5 mt-5 gap-3">
        <PrimaryWalletButton
          label={isMainnet ? "Devnet faucet disabled" : "Request devnet SOL"}
          loading={isWorking}
          disabled={isMainnet || !normalizedWalletAddress || isWorking}
          onPress={() => {
            if (isMainnet) {
              Alert.alert(
                "Faucet disabled",
                "Mainnet funding requires sending real SOL to this wallet address. Devnet faucet is disabled on mainnet.",
              );
              return;
            }

            reset();
            void requestAirdrop(normalizedWalletAddress, selectedAmount);
          }}
        />
        <View className="flex-row gap-3">
          <TouchableOpacity
            className="min-h-12 flex-1 flex-row items-center justify-center rounded-full border border-white/15"
            onPress={() => void handleCopy()}
            activeOpacity={0.8}
          >
            <Ionicons name="copy-outline" size={17} color="#FFFFFF" />
            <Text className="ml-2 text-[14px] font-extrabold text-white">
              Copy address
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="min-h-12 flex-1 flex-row items-center justify-center rounded-full border border-white/15"
            onPress={handleExplorer}
            activeOpacity={0.8}
          >
            <Ionicons name="open-outline" size={17} color="#FFFFFF" />
            <Text className="ml-2 text-[14px] font-extrabold text-white">
              Explorer
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View className="mx-5 mt-5 rounded-[8px] border border-white/10 bg-[#050816] px-4 py-4">
        <Text className="text-[15px] font-extrabold text-white">
          Fiat providers
        </Text>
        <Text className="mt-2 text-[13px] font-semibold leading-5 text-[#8B95A7]">
          MoonPay and Coinbase are not enabled. Fiat on-ramp is not enabled in
          this public build.
        </Text>
      </View>

      {error ? (
        <Text className="mx-5 mt-5 text-[13px] font-semibold leading-5 text-red-300">
          {error}
        </Text>
      ) : null}

      {result ? (
        <TouchableOpacity
          className="mx-5 mt-5 rounded-[8px] border border-[#31F58A]/25 bg-[#31F58A]/10 px-4 py-4"
          onPress={() => Linking.openURL(result.explorerUrl)}
          activeOpacity={0.8}
        >
          <Text className="text-[15px] font-extrabold text-[#31F58A]">
            Devnet SOL confirmed
          </Text>
          <Text className="mt-2 text-[13px] font-semibold leading-5 text-[#BFFFD9]">
            Tap to open the confirmed transaction.
          </Text>
        </TouchableOpacity>
      ) : null}
    </WalletFlowLayout>
  );
};

export default WalletDepositAmountScreen;

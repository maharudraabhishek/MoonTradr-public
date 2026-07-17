import React, { useState } from "react";
import { Alert, Linking, Platform, Text, ToastAndroid, TouchableOpacity, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  PrimaryWalletButton,
  WalletFlowLayout,
  WalletInfoCard,
} from "../components/wallet/WalletFlowLayout";
import { usePrivySolanaWallet } from "../hooks/usePrivySolanaWallet";
import { RootStackParamList } from "../navigation/types";
import { getSolanaExplorerUrl } from "../services/walletActions";

type Navigation = NativeStackNavigationProp<RootStackParamList, "WalletReceive">;

const showToast = (message: string): void => {
  if (Platform.OS === "android") {
    ToastAndroid.show(message, ToastAndroid.SHORT);
    return;
  }

  Alert.alert("", message);
};

const WalletReceiveScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { walletAddress } = usePrivySolanaWallet();
  const [copying, setCopying] = useState(false);
  const normalizedWalletAddress = walletAddress?.trim() ?? "";

  const handleCopy = async (): Promise<void> => {
    if (!normalizedWalletAddress || copying) {
      Alert.alert("Wallet not ready", "Wallet not ready. Sign in again or refresh Portfolio.");
      return;
    }

    setCopying(true);

    try {
      await Clipboard.setStringAsync(normalizedWalletAddress);
      showToast("Wallet address copied.");
    } finally {
      setCopying(false);
    }
  };

  const handleOpenExplorer = (): void => {
    if (!normalizedWalletAddress) {
      Alert.alert("Wallet not ready", "Wallet not ready. Sign in again or refresh Portfolio.");
      return;
    }

    void Linking.openURL(
      getSolanaExplorerUrl({
        value: normalizedWalletAddress,
        type: "address",
        network: "devnet",
      }),
    );
  };

  return (
    <WalletFlowLayout title="Receive SOL" onBack={() => navigation.goBack()}>
      <WalletInfoCard
        address={normalizedWalletAddress || null}
        message="Only send Solana devnet assets to this address."
      />

      <View className="mx-5 mt-5 rounded-[8px] border border-dashed border-white/15 bg-[#050816] px-5 py-8 items-center">
        <Ionicons name="qr-code-outline" size={56} color="#6B7280" />
        <Text className="mt-3 text-center text-[13px] font-semibold leading-5 text-[#8B95A7]">
          QR receive is deferred. Use the real address above for devnet SOL.
        </Text>
      </View>

      <View className="mx-5 mt-5 gap-3">
        <PrimaryWalletButton
          label={copying ? "Copying..." : "Copy"}
          disabled={!normalizedWalletAddress || copying}
          onPress={() => void handleCopy()}
        />
        <TouchableOpacity
          className="min-h-12 flex-row items-center justify-center rounded-full border border-white/15"
          disabled={!normalizedWalletAddress}
          onPress={handleOpenExplorer}
          activeOpacity={0.8}
        >
          <Ionicons name="open-outline" size={18} color="#FFFFFF" />
          <Text className="ml-2 text-[15px] font-extrabold text-white">
            Open Explorer
          </Text>
        </TouchableOpacity>
      </View>
    </WalletFlowLayout>
  );
};

export default WalletReceiveScreen;

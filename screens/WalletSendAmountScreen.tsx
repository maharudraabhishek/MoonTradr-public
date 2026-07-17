import React, { useMemo, useState } from "react";
import { Linking, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  PrimaryWalletButton,
  WalletFlowLayout,
  WalletInfoCard,
  formatSolBalance,
} from "../components/wallet/WalletFlowLayout";
import { useActivities } from "../hooks/useActivities";
import { usePortfolio } from "../hooks/usePortfolio";
import { usePrivySolanaWallet } from "../hooks/usePrivySolanaWallet";
import { useWalletActions } from "../hooks/useWalletActions";
import { RootStackParamList } from "../navigation/types";

type Navigation = NativeStackNavigationProp<RootStackParamList, "WalletSendAmount">;

const WalletSendAmountScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { walletAddress } = usePrivySolanaWallet();
  const normalizedWalletAddress = walletAddress?.trim() ?? "";
  const { holdings, refresh: refreshHoldings } = usePortfolio(normalizedWalletAddress);
  const { refresh: refreshActivities } = useActivities(normalizedWalletAddress);
  const { status, error, result, sendSol } = useWalletActions(async () => {
    await refreshHoldings();
    await refreshActivities();
  });
  const [recipientAddress, setRecipientAddress] = useState("");
  const [amountText, setAmountText] = useState("");
  const solBalance = useMemo(
    () => holdings.find((holding) => holding.symbol === "SOL")?.amount ?? 0,
    [holdings],
  );
  const isWorking =
    status === "validating" ||
    status === "awaiting_signature" ||
    status === "broadcasting" ||
    status === "confirming";

  return (
    <WalletFlowLayout title="Send SOL" onBack={() => navigation.goBack()}>
      <WalletInfoCard
        address={normalizedWalletAddress || null}
        message="Devnet transfer only. Check the recipient address carefully."
      />

      <View className="mx-5 mt-5 rounded-[8px] border border-white/10 bg-[#050816] px-4 py-4">
        <Text className="text-[12px] font-bold uppercase text-[#6B7280]">
          Current balance
        </Text>
        <Text className="mt-1 text-[26px] font-extrabold text-white">
          {formatSolBalance(solBalance)}
        </Text>
        <Text className="mt-3 text-[13px] font-semibold leading-5 text-[#8B95A7]">
          Estimated fee reserve: 0.00001 SOL.
        </Text>
      </View>

      <View className="mx-5 mt-5 gap-4">
        <View>
          <Text className="mb-2 text-[12px] font-bold uppercase text-[#6B7280]">
            Recipient address
          </Text>
          <TextInput
            className="min-h-14 rounded-[8px] border border-white/10 bg-[#050816] px-4 text-[15px] font-semibold text-white"
            placeholder="Solana devnet address"
            placeholderTextColor="#4B5563"
            autoCapitalize="none"
            autoCorrect={false}
            value={recipientAddress}
            editable={!isWorking}
            onChangeText={setRecipientAddress}
          />
        </View>
        <View>
          <Text className="mb-2 text-[12px] font-bold uppercase text-[#6B7280]">
            Amount
          </Text>
          <TextInput
            className="min-h-14 rounded-[8px] border border-white/10 bg-[#050816] px-4 text-[20px] font-extrabold text-white"
            placeholder="0.01"
            placeholderTextColor="#4B5563"
            keyboardType="decimal-pad"
            value={amountText}
            editable={!isWorking}
            onChangeText={setAmountText}
          />
        </View>
        <PrimaryWalletButton
          label={
            status === "awaiting_signature"
              ? "Awaiting signature"
              : status === "broadcasting"
                ? "Broadcasting"
                : status === "confirming"
                  ? "Confirming"
                  : "Send SOL"
          }
          disabled={isWorking || !normalizedWalletAddress}
          loading={isWorking}
          onPress={() =>
            void sendSol({
              fromAddress: normalizedWalletAddress,
              toAddress: recipientAddress,
              amountText,
            })
          }
        />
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
            SOL transfer confirmed
          </Text>
          <Text className="mt-2 text-[13px] font-semibold leading-5 text-[#BFFFD9]">
            Activity logged: {result.activityLogged ? "yes" : "no"}. Tap to
            open explorer.
          </Text>
        </TouchableOpacity>
      ) : null}
    </WalletFlowLayout>
  );
};

export default WalletSendAmountScreen;

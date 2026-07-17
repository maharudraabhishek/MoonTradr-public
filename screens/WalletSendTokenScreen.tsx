import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { WalletFlowLayout, WalletRow } from "../components/wallet/WalletFlowLayout";
import { usePortfolio } from "../hooks/usePortfolio";
import { usePrivySolanaWallet } from "../hooks/usePrivySolanaWallet";
import { RootStackParamList } from "../navigation/types";

type Navigation = NativeStackNavigationProp<RootStackParamList, "WalletSendToken">;

const SEND_FEE_RESERVE_SOL = 0.00001;

const WalletSendTokenScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, "WalletSendToken">>();
  const { walletAddress } = usePrivySolanaWallet();
  const { holdings } = usePortfolio(walletAddress);
  const solBalance = useMemo(
    () => holdings.find((holding) => holding.symbol === "SOL")?.amount ?? 0,
    [holdings],
  );
  const canSendSol = solBalance > SEND_FEE_RESERVE_SOL;

  return (
    <WalletFlowLayout title="Send" onBack={() => navigation.goBack()}>
      <View className="mt-5">
        {canSendSol ? (
          <WalletRow
            title="Solana"
            subtitle={`${solBalance.toLocaleString("en-US", {
              maximumFractionDigits: 6,
            })} SOL available on devnet`}
            icon="flash-outline"
            onPress={() =>
              navigation.navigate("WalletSendAmount", {
                entryPoint: params?.entryPoint ?? "fab",
                token: "SOL",
              })
            }
          />
        ) : (
          <Text className="mx-5 mt-5 text-[15px] font-semibold leading-6 text-[#8B95A7]">
            No sendable SOL found. Deposit devnet SOL first.
          </Text>
        )}
      </View>
    </WalletFlowLayout>
  );
};

export default WalletSendTokenScreen;

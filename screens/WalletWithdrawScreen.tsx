import React from "react";
import { Text, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  PrimaryWalletButton,
  WalletFlowLayout,
} from "../components/wallet/WalletFlowLayout";
import { RootStackParamList } from "../navigation/types";

type Navigation = NativeStackNavigationProp<RootStackParamList, "WalletWithdraw">;

const WalletWithdrawScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, "WalletWithdraw">>();
  const entryPoint = params?.entryPoint ?? "fab";

  return (
    <WalletFlowLayout title="Withdraw" onBack={() => navigation.goBack()}>
      <View className="mx-5 mt-5 rounded-[8px] border border-white/10 bg-[#050816] px-4 py-4">
        <Text className="text-[20px] font-extrabold text-white">
          Crypto withdrawal
        </Text>
        <Text className="mt-3 text-[14px] font-semibold leading-6 text-[#8B95A7]">
          Crypto withdrawal means sending SOL to another wallet. Fiat/bank
          withdrawal is not enabled in this public build.
        </Text>
      </View>

      <View className="mx-5 mt-5 gap-3">
        <PrimaryWalletButton
          label="Send SOL to another wallet"
          onPress={() =>
            navigation.navigate("WalletSendToken", {
              entryPoint,
            })
          }
        />
        <PrimaryWalletButton
          label="Copy receive address"
          onPress={() =>
            navigation.navigate("WalletReceive", {
              entryPoint,
            })
          }
        />
      </View>
    </WalletFlowLayout>
  );
};

export default WalletWithdrawScreen;

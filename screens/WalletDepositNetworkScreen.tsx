import React from "react";
import { Alert, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { WalletFlowLayout, WalletRow } from "../components/wallet/WalletFlowLayout";
import {
  BaseLogo,
  BnbLogo,
  EthereumLogo,
  SolanaLogo,
} from "../components/wallet/WalletLogos";
import { RootStackParamList } from "../navigation/types";

type Navigation = NativeStackNavigationProp<RootStackParamList, "WalletDepositNetwork">;

const WalletDepositNetworkScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { params } =
    useRoute<RouteProp<RootStackParamList, "WalletDepositNetwork">>();
  const entryPoint = params?.entryPoint ?? "fab";

  const showDisabledNetwork = (): void => {
    Alert.alert(
      "Solana only",
      // "MoonTradr currently supports Solana only.",
      "MoonTradr currently supports Solana only.",
    );
  };

  return (
    <WalletFlowLayout title="Select Network" onBack={() => navigation.goBack()}>
      <View className="mt-12">
        <WalletRow
          title="Solana"
          logo={<SolanaLogo />}
          onPress={() =>
            navigation.navigate("WalletDepositToken", {
              entryPoint,
              network: "solana",
            })
          }
        />
        <WalletRow
          title="BNB"
          logo={<BnbLogo />}
          onPress={showDisabledNetwork}
        />
        <WalletRow
          title="Base"
          logo={<BaseLogo />}
          onPress={showDisabledNetwork}
        />
        <WalletRow
          title="Ethereum"
          logo={<EthereumLogo />}
          onPress={showDisabledNetwork}
        />
      </View>
    </WalletFlowLayout>
  );
};

export default WalletDepositNetworkScreen;

import React from "react";
import { Alert, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { WalletFlowLayout, WalletRow } from "../components/wallet/WalletFlowLayout";
import { SolanaLogo, UsdcLogo, UsdtLogo } from "../components/wallet/WalletLogos";
import { RootStackParamList } from "../navigation/types";

type Navigation = NativeStackNavigationProp<RootStackParamList, "WalletDepositToken">;

const WalletDepositTokenScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { params } =
    useRoute<RouteProp<RootStackParamList, "WalletDepositToken">>();

  const showDisabledToken = (): void => {
    Alert.alert("SOL only", "Only SOL can continue for devnet funding.");
  };

  return (
    <WalletFlowLayout title="Select Token" onBack={() => navigation.goBack()}>
      <View className="mt-12">
        <WalletRow
          title="Solana"
          subtitle="SOL"
          logo={<SolanaLogo />}
          onPress={() =>
            navigation.navigate("WalletDepositAmount", {
              entryPoint: params.entryPoint,
              network: params.network,
              token: "SOL",
            })
          }
        />
        <WalletRow
          title="USD Coin"
          subtitle="USDC"
          logo={<UsdcLogo />}
          onPress={showDisabledToken}
        />
        <WalletRow
          title="Tether USD"
          subtitle="USDT"
          logo={<UsdtLogo />}
          onPress={showDisabledToken}
        />
      </View>
    </WalletFlowLayout>
  );
};

export default WalletDepositTokenScreen;

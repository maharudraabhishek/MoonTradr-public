import React, { ComponentProps } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type WalletActionButtonProps = {
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  emphasized?: boolean;
  onPress: () => void;
};

const WalletActionButton: React.FC<WalletActionButtonProps> = ({
  label,
  icon,
  emphasized = false,
  onPress,
}) => (
  <TouchableOpacity
    className={`min-h-14 w-[210px] flex-row items-center rounded-full border px-5 ${
      emphasized
        ? "border-[#FFD386] bg-[#FFD386]"
        : "border-white/80 bg-black/80"
    }`}
    onPress={onPress}
    activeOpacity={0.82}
  >
    <View
      className={`h-9 w-9 items-center justify-center rounded-full ${
        emphasized ? "bg-black" : "bg-white/10"
      }`}
    >
      <Ionicons
        name={icon}
        size={20}
        color={emphasized ? "#FFD386" : "#FFFFFF"}
      />
    </View>
    <Text
      className={`ml-3 text-[17px] font-extrabold ${
        emphasized ? "text-black" : "text-white"
      }`}
    >
      {label}
    </Text>
  </TouchableOpacity>
);

export default WalletActionButton;

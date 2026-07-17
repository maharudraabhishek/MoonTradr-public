import React from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import WalletActionButton from "./WalletActionButton";

type WalletActionOverlayProps = {
  visible: boolean;
  onClose: () => void;
  onWithdraw: () => void;
  onDeposit: () => void;
  onSend: () => void;
  onReceive: () => void;
};

const WalletActionOverlay: React.FC<WalletActionOverlayProps> = ({
  visible,
  onClose,
  onWithdraw,
  onDeposit,
  onSend,
  onReceive,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable className="flex-1 bg-black/72" onPress={onClose}>
        <View
          className="flex-1 items-end justify-end px-5"
          style={{ paddingBottom: Math.max(insets.bottom + 88, 112) }}
        >
          <Pressable className="items-end" onPress={(event) => event.stopPropagation()}>
            <View className="gap-3">
              <WalletActionButton
                label="Withdraw"
                icon="log-out-outline"
                onPress={onWithdraw}
              />
              <WalletActionButton
                label="Deposit"
                icon="arrow-down-circle-outline"
                onPress={onDeposit}
              />
              <WalletActionButton
                label="Send"
                icon="send-outline"
                onPress={onSend}
              />
              <WalletActionButton
                label="Receive"
                icon="wallet-outline"
                emphasized
                onPress={onReceive}
              />
              <WalletActionButton label="X" icon="close-circle-outline" onPress={onClose} />
            </View>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
};

export default WalletActionOverlay;

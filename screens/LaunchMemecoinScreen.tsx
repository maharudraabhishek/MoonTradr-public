/**
 * LaunchMemecoinScreen.tsx - MoonTradr memecoin launch draft.
 *
 * WHAT it does:
 * Renders the launch form that the TokenDetails rocket icon opens.
 *
 * WHY it exists:
 * The UI can provide a focused launch surface without pretending that
 * MoonTradr can mint a token or process launch payments yet.
 *
 * HOW it stays truthful:
 * The Deposit CTA routes to the existing real devnet SOL deposit flow. No token
 * is created, no payment is faked, and no activity row is inserted here.
 */

import React, { ComponentProps, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../navigation/types";
import { Token } from "../types/token";

type Navigation = NativeStackNavigationProp<RootStackParamList, "LaunchMemecoin">;

type LaunchInputProps = {
  value: string;
  placeholder: string;
  icon?: ComponentProps<typeof Ionicons>["name"];
  onChangeText: (value: string) => void;
  multiline?: boolean;
};

type TokenWithOptionalSocials = Token & {
  x?: string | null;
  twitter?: string | null;
  twitterUrl?: string | null;
  telegram?: string | null;
  telegramUrl?: string | null;
  website?: string | null;
  websiteUrl?: string | null;
  extensions?: {
    x?: string | null;
    twitter?: string | null;
    telegram?: string | null;
    website?: string | null;
  };
};

const LaunchInput: React.FC<LaunchInputProps> = ({
  value,
  placeholder,
  icon,
  onChangeText,
  multiline = false,
}) => (
  <View className={`flex-row items-center ${icon ? "mt-4" : ""}`}>
    {icon ? (
      <View className="mr-4 h-12 w-8 items-center justify-center">
        <Ionicons name={icon} size={28} color="#A5ADBA" />
      </View>
    ) : null}
    <View
      className={`flex-1 flex-row items-center rounded-[34px] bg-[#1E2026] px-6 ${
        multiline ? "min-h-[124px] items-start py-4" : "min-h-[90px]"
      }`}
    >
      <TextInput
        className={`flex-1 text-[22px] font-medium text-white ${
          multiline ? "min-h-[92px] text-[18px]" : ""
        }`}
        placeholder={placeholder}
        placeholderTextColor="#8B95A7"
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {value.trim().length > 0 ? (
        <TouchableOpacity
          className="ml-3 h-10 w-10 items-center justify-center"
          onPress={() => onChangeText("")}
          activeOpacity={0.78}
        >
          <Ionicons name="trash-outline" size={27} color="#A5ADBA" />
        </TouchableOpacity>
      ) : null}
    </View>
  </View>
);

const isValidOptionalUrl = (value: string): boolean => {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return true;
  }

  try {
    const url = new URL(trimmedValue);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

const firstString = (...values: Array<string | null | undefined>): string => {
  const match = values.find((value) => typeof value === "string" && value.trim());
  return match?.trim() ?? "";
};

const LaunchMemecoinScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { token } =
    useRoute<RouteProp<RootStackParamList, "LaunchMemecoin">>().params;
  const tokenWithSocials = token as TokenWithOptionalSocials;
  const initialName = token.name;
  const initialTicker = token.symbol.toUpperCase();
  const initialXLink = firstString(
    tokenWithSocials.x,
    tokenWithSocials.twitterUrl,
    tokenWithSocials.twitter,
    tokenWithSocials.extensions?.x,
    tokenWithSocials.extensions?.twitter,
  );
  const initialTelegramLink = firstString(
    tokenWithSocials.telegramUrl,
    tokenWithSocials.telegram,
    tokenWithSocials.extensions?.telegram,
  );
  const initialWebsiteLink = firstString(
    tokenWithSocials.websiteUrl,
    tokenWithSocials.website,
    tokenWithSocials.extensions?.website,
  );
  const [name, setName] = useState(initialName);
  const [ticker, setTicker] = useState(initialTicker);
  const [xLink, setXLink] = useState(initialXLink);
  const [telegramLink, setTelegramLink] = useState(initialTelegramLink);
  const [websiteLink, setWebsiteLink] = useState(initialWebsiteLink);
  const [description, setDescription] = useState("");

  const clearDraft = (): void => {
    setName(initialName);
    setTicker(initialTicker);
    setXLink(initialXLink);
    setTelegramLink(initialTelegramLink);
    setWebsiteLink(initialWebsiteLink);
    setDescription("");
  };

  const handleImagePress = (): void => {
    Alert.alert("Image", "Image upload is not enabled yet.");
  };

  const handleDeposit = (): void => {
    const normalizedName = name.trim();
    const normalizedTicker = ticker.trim();

    if (!normalizedName) {
      Alert.alert("Name required", "Add a memecoin name before continuing.");
      return;
    }

    if (!/^[A-Z0-9]{2,12}$/.test(normalizedTicker)) {
      Alert.alert(
        "Ticker required",
        "Use 2 to 12 uppercase letters or numbers for the ticker.",
      );
      return;
    }

    if (
      !isValidOptionalUrl(xLink) ||
      !isValidOptionalUrl(telegramLink) ||
      !isValidOptionalUrl(websiteLink)
    ) {
      Alert.alert("Invalid link", "Optional social links must start with http:// or https://.");
      return;
    }

    navigation.navigate("WalletDepositNetwork", {
      entryPoint: "tokenDetails",
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top", "bottom"]}>
      <StatusBar style="light" />

      <View className="h-16 flex-row items-center justify-center px-5">
        <TouchableOpacity
          className="absolute left-5 h-11 w-11 items-center justify-center"
          onPress={() => navigation.goBack()}
          activeOpacity={0.78}
        >
          <Ionicons name="chevron-back" size={34} color="#FFFFFF" />
        </TouchableOpacity>

        <Text className="text-[22px] font-extrabold text-white">
          Launch memecoin
        </Text>

        <TouchableOpacity
          className="absolute right-5 h-11 w-11 items-center justify-center"
          onPress={clearDraft}
          activeOpacity={0.78}
        >
          <Ionicons name="trash-outline" size={30} color="#A5ADBA" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 28 }}
      >
        <TouchableOpacity
          className="mx-5 mt-7 aspect-square items-center justify-center rounded-[30px] border border-dashed border-[#2B3442] bg-[#111318]"
          onPress={handleImagePress}
          activeOpacity={0.82}
        >
          <View className="absolute right-4 top-4 h-16 w-16 items-center justify-center rounded-full bg-[#283143]">
            <Ionicons name="trash-outline" size={30} color="#D1D5DB" />
          </View>
          {token.logoURI ? (
            <Image
              source={{ uri: token.logoURI }}
              className="h-full w-full rounded-[30px]"
              resizeMode="cover"
            />
          ) : (
            <>
              <Ionicons name="image-outline" size={58} color="#8B95A7" />
              <Text className="mt-3 text-[18px] font-semibold text-[#8B95A7]">
                Add image
              </Text>
            </>
          )}
        </TouchableOpacity>

        <View className="px-5">
          <Text className="mt-7 text-[25px] font-extrabold text-white">
            Name
          </Text>
          <View className="mt-3">
            <LaunchInput
              value={name}
              placeholder="Add name..."
              onChangeText={setName}
            />
          </View>

          <Text className="mt-7 text-[25px] font-extrabold text-white">
            Ticker
          </Text>
          <View className="mt-3">
            <LaunchInput
              value={ticker}
              placeholder="Add ticker..."
              onChangeText={(value) => setTicker(value.toUpperCase())}
            />
          </View>

          <View className="mt-8 flex-row items-baseline">
            <Text className="text-[25px] font-extrabold text-white">
              Social Links
            </Text>
            <Text className="ml-2 text-[20px] font-semibold text-[#8B95A7]">
              (optional)
            </Text>
          </View>

          <LaunchInput
            icon="logo-twitter"
            value={xLink}
            placeholder="Add X..."
            onChangeText={setXLink}
          />
          <LaunchInput
            icon="send-outline"
            value={telegramLink}
            placeholder="Add telegram..."
            onChangeText={setTelegramLink}
          />
          <LaunchInput
            icon="globe-outline"
            value={websiteLink}
            placeholder="Add website..."
            onChangeText={setWebsiteLink}
          />

          <View className="mt-9 flex-row items-baseline">
            <Text className="text-[25px] font-extrabold text-white">
              Description
            </Text>
            <Text className="ml-2 text-[20px] font-semibold text-[#8B95A7]">
              (optional)
            </Text>
          </View>
          <View className="mt-4">
            <LaunchInput
              value={description}
              placeholder=""
              multiline
              onChangeText={setDescription}
            />
          </View>

          <TouchableOpacity
            className="mt-12 min-h-20 items-center justify-center rounded-full bg-[#33D62D]"
            onPress={handleDeposit}
            activeOpacity={0.82}
          >
            <Text className="text-[24px] font-extrabold text-black">
              Deposit
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default LaunchMemecoinScreen;

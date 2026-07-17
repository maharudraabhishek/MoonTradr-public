/**
 * usePrivySolanaWallet.ts - Shared Privy Solana wallet address extraction.
 *
 * Screens use this hook for wallet identity only. Portfolio holdings,
 * activities, copy actions, and explorer links still live in their own layers.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useEmbeddedSolanaWallet, usePrivy } from "@privy-io/expo";

type UnknownRecord = Record<string, unknown>;

type WalletExtractionResult = {
  walletAddress: string | null;
  missingReason: string | null;
};

type UsePrivySolanaWalletState = {
  walletAddress: string | null;
  walletMissingReason: string | null;
  refreshWalletAddress: () => void;
  embeddedWalletStatus: string;
};

const isRecord = (value: unknown): value is UnknownRecord =>
  Boolean(value) && typeof value === "object";

const getStringField = (
  record: UnknownRecord,
  fieldName: string,
): string | null => {
  const value = record[fieldName];
  return typeof value === "string" && value.trim() ? value.trim() : null;
};

const getAccountAddress = (account: UnknownRecord): string | null => {
  const directAddress =
    getStringField(account, "address") ??
    getStringField(account, "walletAddress") ??
    getStringField(account, "wallet_address") ??
    getStringField(account, "publicKey") ??
    getStringField(account, "walletPublicKey");

  if (directAddress) {
    return directAddress;
  }

  const nestedAccount = account.account;
  if (isRecord(nestedAccount)) {
    return (
      getStringField(nestedAccount, "address") ??
      getStringField(nestedAccount, "walletAddress") ??
      getStringField(nestedAccount, "wallet_address") ??
      getStringField(nestedAccount, "publicKey") ??
      getStringField(nestedAccount, "walletPublicKey")
    );
  }

  return null;
};

const includesSolana = (account: UnknownRecord): boolean => {
  const chainHints = [
    getStringField(account, "chainType"),
    getStringField(account, "chain"),
    getStringField(account, "network"),
    getStringField(account, "blockchain"),
    getStringField(account, "chainId"),
  ].filter((hint): hint is string => Boolean(hint));

  return chainHints.some((hint) => hint.toLowerCase().includes("solana"));
};

const isLinkedWallet = (account: UnknownRecord): boolean => {
  const type = getStringField(account, "type")?.toLowerCase();
  return (
    type === "wallet" ||
    type === "embedded_wallet" ||
    Boolean(getAccountAddress(account))
  );
};

const isPrivyWallet = (account: UnknownRecord): boolean =>
  getStringField(account, "walletClientType")?.toLowerCase() === "privy" ||
  getStringField(account, "connectorType")?.toLowerCase() === "privy";

const extractWalletFromPrivyUser = (user: unknown): WalletExtractionResult => {
  if (!isRecord(user)) {
    return {
      walletAddress: null,
      missingReason: "Privy user is not ready yet.",
    };
  }

  const linkedAccountsValue = user.linkedAccounts;
  const linkedAccounts = Array.isArray(linkedAccountsValue)
    ? linkedAccountsValue.filter(isRecord)
    : [];

  if (linkedAccounts.length === 0) {
    return {
      walletAddress: null,
      missingReason: "Privy returned no linked accounts for this session.",
    };
  }

  const wallets = linkedAccounts.filter(isLinkedWallet);

  if (wallets.length === 0) {
    return {
      walletAddress: null,
      missingReason:
        "Privy linked accounts are present, but none expose a wallet address MoonTradr recognizes.",
    };
  }

  const preferredWallet =
    wallets.find((account) => isPrivyWallet(account) && includesSolana(account)) ??
    wallets[0];
  const walletAddress = getAccountAddress(preferredWallet);

  return {
    walletAddress,
    missingReason: walletAddress
      ? null
      : "Wallet account was found, but its address field was empty.",
  };
};

const getEmbeddedSolanaWalletAddress = (
  solanaWallet: ReturnType<typeof useEmbeddedSolanaWallet>,
): string | null => {
  const wallets = "wallets" in solanaWallet ? solanaWallet.wallets : undefined;
  return Array.isArray(wallets) ? wallets[0]?.address ?? null : null;
};

const getEmbeddedSolanaWalletCount = (
  solanaWallet: ReturnType<typeof useEmbeddedSolanaWallet>,
): number => {
  const wallets = "wallets" in solanaWallet ? solanaWallet.wallets : undefined;
  return Array.isArray(wallets) ? wallets.length : 0;
};

const getSafeErrorMessage = (value: unknown): string =>
  value instanceof Error && value.message.trim()
    ? value.message.trim()
    : typeof value === "string" && value.trim()
      ? value.trim()
      : "Unknown embedded wallet error.";

/**
 * usePrivySolanaWallet - Returns the active embedded Solana wallet address.
 *
 * The hook preserves the restored-session fallback from PortfolioScreen:
 * when linkedAccounts is empty, it reads Privy's embedded Solana wallet hook
 * and creates the wallet once if Privy reports `not-created`.
 */
export const usePrivySolanaWallet = (): UsePrivySolanaWalletState => {
  const { user } = usePrivy();
  const solanaWallet = useEmbeddedSolanaWallet();
  const walletCreationAttemptedRef = useRef(false);
  const [walletCheckNonce, setWalletCheckNonce] = useState(0);
  const walletExtraction = useMemo(
    () => extractWalletFromPrivyUser(user),
    [user, walletCheckNonce],
  );
  const embeddedSolanaWalletAddress =
    getEmbeddedSolanaWalletAddress(solanaWallet);
  const walletAddress =
    walletExtraction.walletAddress ?? embeddedSolanaWalletAddress;
  const walletMissingReason =
    walletAddress !== null
      ? null
      : solanaWallet.status === "creating"
        ? "Privy is creating the embedded Solana wallet."
        : solanaWallet.status === "error"
          ? `Privy embedded wallet error: ${getSafeErrorMessage(
              solanaWallet.error,
            )}`
          : walletExtraction.missingReason;

  useEffect(() => {
    if (!__DEV__ || !isRecord(user)) {
      return;
    }

    const linkedAccountsValue = user.linkedAccounts;
    const linkedAccounts = Array.isArray(linkedAccountsValue)
      ? linkedAccountsValue.filter(isRecord)
      : [];

    console.log("[usePrivySolanaWallet] Wallet state", {
      linkedAccountCount: linkedAccounts.length,
      embeddedStatus: solanaWallet.status,
      embeddedWalletCount: getEmbeddedSolanaWalletCount(solanaWallet),
      selectedWalletPresent: Boolean(walletAddress),
      missingReason: walletMissingReason,
    });
  }, [solanaWallet, user, walletAddress, walletMissingReason]);

  useEffect(() => {
    if (!user || walletAddress || walletCreationAttemptedRef.current) {
      return;
    }

    if (solanaWallet.status !== "not-created" || !solanaWallet.create) {
      return;
    }

    walletCreationAttemptedRef.current = true;

    void solanaWallet.create({ recoveryMethod: "privy" }).catch((error: unknown) => {
      walletCreationAttemptedRef.current = false;

      if (__DEV__) {
        console.warn("[usePrivySolanaWallet] Solana wallet creation failed.", error);
      }
    });
  }, [solanaWallet, user, walletAddress]);

  return {
    walletAddress,
    walletMissingReason,
    refreshWalletAddress: () =>
      setWalletCheckNonce((currentNonce) => currentNonce + 1),
    embeddedWalletStatus: solanaWallet.status,
  };
};

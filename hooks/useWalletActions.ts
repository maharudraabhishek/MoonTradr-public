/**
 * useWalletActions.ts - Wallet action orchestration for Block 5.8.
 *
 * WHAT it does:
 * Coordinates devnet airdrops and native SOL sends with Privy signing.
 *
 * WHY it exists:
 * Screens should render wallet flows while hooks own validation, signing,
 * confirmation, and post-confirmation activity writes.
 */

import { useCallback, useMemo, useState } from "react";
import { useEmbeddedSolanaWallet } from "@privy-io/expo";
import { LAMPORTS_PER_SOL, Transaction } from "@solana/web3.js";
import { insertActivity } from "../services/supabase";
import {
  getDevnetSolBalance,
  getSolanaExplorerUrl,
  requestDevnetSolAirdrop,
  sendDevnetSol,
  validateSolanaAddress,
} from "../services/walletActions";
import { WalletActionResult, WalletActionStatus } from "../types/walletActions";

type PrivySolanaTransactionProvider = {
  request: <TTransaction extends Transaction>(request: {
    method: "signTransaction";
    params: { transaction: TTransaction };
  }) => Promise<{ signedTransaction: TTransaction }>;
};

type MoonTradrEmbeddedSolanaWallet = {
  address: string;
  getProvider: () => Promise<PrivySolanaTransactionProvider>;
};

type UseWalletActionsState = {
  status: WalletActionStatus;
  error: string | null;
  result: WalletActionResult | null;
  requestAirdrop: (walletAddress: string, solAmount: number) => Promise<void>;
  sendSol: (params: {
    fromAddress: string;
    toAddress: string;
    amountText: string;
  }) => Promise<void>;
  reset: () => void;
};

const SOL_AMOUNT_PATTERN = /^\d+(\.\d{0,9})?$/;
const SEND_FEE_RESERVE_SOL = 0.00001;
const NATIVE_SOL_ADDRESS = "So11111111111111111111111111111111111111112";

const getSafeErrorMessage = (error: unknown): string => {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";

  if (message.toLowerCase().includes("airdrop") || message.toLowerCase().includes("429")) {
    return "Devnet faucet is rate limited. Try again later.";
  }

  return message.trim() || "Wallet action failed.";
};

const getEmbeddedSolanaWallets = (
  solanaWallet: ReturnType<typeof useEmbeddedSolanaWallet>,
): MoonTradrEmbeddedSolanaWallet[] => {
  const wallets = "wallets" in solanaWallet ? solanaWallet.wallets : undefined;

  if (!Array.isArray(wallets)) {
    return [];
  }

  return wallets.filter(
    (wallet) =>
      Boolean(wallet?.address) && typeof wallet?.getProvider === "function",
  ) as unknown as MoonTradrEmbeddedSolanaWallet[];
};

const parseSolAmount = (amountText: string): number | null => {
  const normalizedAmount = amountText.trim();

  if (!SOL_AMOUNT_PATTERN.test(normalizedAmount)) {
    return null;
  }

  const amount = Number(normalizedAmount);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
};

export const useWalletActions = (
  onConfirmed?: () => Promise<void> | void,
): UseWalletActionsState => {
  const solanaWallet = useEmbeddedSolanaWallet();
  const signingWallets = getEmbeddedSolanaWallets(solanaWallet);
  const [status, setStatus] = useState<WalletActionStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WalletActionResult | null>(null);

  const reset = useCallback(() => {
    setStatus("idle");
    setError(null);
    setResult(null);
  }, []);

  const getSigningWallet = useCallback(
    (walletAddress: string): MoonTradrEmbeddedSolanaWallet | null =>
      signingWallets.find((wallet) => wallet.address === walletAddress) ??
      signingWallets[0] ??
      null,
    [signingWallets],
  );

  const requestAirdrop = useCallback(
    async (walletAddress: string, solAmount: number): Promise<void> => {
      setStatus("requesting_airdrop");
      setError(null);
      setResult(null);

      try {
        const { signature } = await requestDevnetSolAirdrop({
          address: walletAddress,
          solAmount,
        });

        await onConfirmed?.();
        setResult({
          signature,
          explorerUrl: getSolanaExplorerUrl({
            value: signature,
            type: "tx",
            network: "devnet",
          }),
        });
        setStatus("success");
      } catch (caughtError: unknown) {
        setError(getSafeErrorMessage(caughtError));
        setStatus("error");
      }
    },
    [onConfirmed],
  );

  const sendSol = useCallback(
    async ({
      fromAddress,
      toAddress,
      amountText,
    }: {
      fromAddress: string;
      toAddress: string;
      amountText: string;
    }): Promise<void> => {
      setStatus("validating");
      setError(null);
      setResult(null);

      const amount = parseSolAmount(amountText);

      if (!validateSolanaAddress(fromAddress)) {
        setError("Wallet not ready. Sign in again or refresh Portfolio.");
        setStatus("error");
        return;
      }

      if (!validateSolanaAddress(toAddress)) {
        setError("Enter a valid Solana recipient address.");
        setStatus("error");
        return;
      }

      if (fromAddress.trim() === toAddress.trim()) {
        setError("Recipient cannot be your own wallet.");
        setStatus("error");
        return;
      }

      if (!amount) {
        setError("Enter a SOL amount greater than 0 with up to 9 decimals.");
        setStatus("error");
        return;
      }

      try {
        const balance = await getDevnetSolBalance(fromAddress);

        if (amount + SEND_FEE_RESERVE_SOL >= balance) {
          setError("Amount exceeds available SOL after the devnet fee reserve.");
          setStatus("error");
          return;
        }

        const signingWallet = getSigningWallet(fromAddress);

        if (!signingWallet) {
          setError("Real SOL send signing is not enabled yet. No transaction was sent.");
          setStatus("error");
          return;
        }

        setStatus("awaiting_signature");
        const provider = await signingWallet.getProvider();

        if (!provider || typeof provider.request !== "function") {
          setError("Real SOL send signing is not enabled yet. No transaction was sent.");
          setStatus("error");
          return;
        }

        setStatus("broadcasting");
        const { signature } = await sendDevnetSol({
          fromAddress,
          toAddress,
          solAmount: amount,
          signTransaction: async (transaction) => {
            const { signedTransaction } = await provider.request({
              method: "signTransaction",
              params: { transaction },
            });
            return signedTransaction;
          },
        });

        setStatus("confirming");
        let activityLogged = true;

        try {
          await insertActivity({
            walletAddress: fromAddress,
            type: "transfer",
            tokenAddress: NATIVE_SOL_ADDRESS,
            tokenSymbol: "SOL",
            tokenLogoURI: null,
            amount,
            priceUsd: null,
            valueUsd: null,
            txSignature: signature,
          });
        } catch {
          activityLogged = false;
        }

        await onConfirmed?.();
        setResult({
          signature,
          explorerUrl: getSolanaExplorerUrl({
            value: signature,
            type: "tx",
            network: "devnet",
          }),
          activityLogged,
        });
        setStatus("success");
      } catch (caughtError: unknown) {
        setError(getSafeErrorMessage(caughtError));
        setStatus("error");
      }
    },
    [getSigningWallet, onConfirmed],
  );

  return useMemo(
    () => ({
      status,
      error,
      result,
      requestAirdrop,
      sendSol,
      reset,
    }),
    [error, requestAirdrop, reset, result, sendSol, status],
  );
};

export const lamportsToSol = (lamports: number): number => lamports / LAMPORTS_PER_SOL;

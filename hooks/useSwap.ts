/**
 * useSwap.ts - Block 5 swap orchestration hook.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This hook owns the trade state machine. UI renders state, services perform
 * external IO, and this hook coordinates validation, quote, signing, submit,
 * confirmation, and post-confirmation activity logging.
 *
 * OOP: Encapsulation
 * Privy wallet extraction, amount parsing, transaction serialization, and
 * activity payload construction are hidden behind a small hook interface.
 */

import { useCallback, useState } from "react";
import { useEmbeddedSolanaWallet, usePrivy } from "@privy-io/expo";
import { LAMPORTS_PER_SOL, Transaction, VersionedTransaction } from "@solana/web3.js";
import { Buffer } from "buffer";
import { getSwapOrder, executeSignedOrder, normalizeJupiterError } from "../services/jupiter";
import {
  getExplorerUrl,
  getSolanaNetwork,
  waitForFinalizedSignature,
} from "../services/solanaRpc";
import { insertActivity } from "../services/supabase";
import {
  SwapResult,
  TradeError,
  TradeErrorCode,
  TradeQuote,
  TradeQuoteRequest,
  TradeStatus,
} from "../types/trade";
import { Token } from "../types/token";

const WRAPPED_SOL_MINT = "So11111111111111111111111111111111111111112";
const DEFAULT_SLIPPAGE_BPS = 100;
const SOL_AMOUNT_PATTERN = /^\d+(\.\d{0,9})?$/;

type UnknownRecord = Record<string, unknown>;
type SolanaWalletHookState = ReturnType<typeof useEmbeddedSolanaWallet>;
type MoonTradrEmbeddedSolanaWallet = {
  address: string;
  publicKey: string;
  walletIndex: number;
  getProvider: () => Promise<PrivySolanaTransactionProvider>;
};
type PrivySolanaTransactionProvider = {
  request: <TTransaction extends Transaction | VersionedTransaction>(request: {
    method: "signTransaction";
    params: {
      transaction: TTransaction;
    };
  }) => Promise<{
    signedTransaction: TTransaction;
  }>;
};

type UseSwapState = {
  status: TradeStatus;
  quote: TradeQuote | null;
  result: SwapResult | null;
  error: TradeError | null;
  warning: string | null;
  walletAddress: string | null;
  network: "devnet" | "mainnet";
  fetchQuote: (amountText: string) => Promise<void>;
  executeSwap: () => Promise<void>;
  reset: () => void;
};

const createTradeError = (
  code: TradeErrorCode,
  message: string,
  retryable = true,
): TradeError => ({
  code,
  message,
  retryable,
});

const isTradeError = (error: unknown): error is TradeError => {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as Partial<TradeError>;
  return typeof candidate.code === "string" && typeof candidate.message === "string";
};

const getRecordValue = (value: unknown, key: string): unknown => {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  return (value as UnknownRecord)[key];
};

const getStringField = (value: unknown, key: string): string | null => {
  const fieldValue = getRecordValue(value, key);
  return typeof fieldValue === "string" && fieldValue.trim()
    ? fieldValue
    : null;
};

/**
 * getAccountAddress - Reads likely wallet address fields from Privy metadata.
 *
 * WHAT it does:
 * Matches PortfolioScreen's defensive address extraction fields.
 *
 * WHY it exists:
 * Privy linked account shapes can differ across SDK versions and wallet types.
 *
 * HOW it connects to trading:
 * The swap must use the same wallet address Portfolio uses for holdings.
 */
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

  const nestedAccount = getRecordValue(account, "account");

  if (nestedAccount && typeof nestedAccount === "object") {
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
    getStringField(account, "chain"),
    getStringField(account, "chainType"),
    getStringField(account, "walletClientType"),
  ].filter((value): value is string => Boolean(value));

  return chainHints.some((hint) => hint.toLowerCase().includes("solana"));
};

const isPrivyWallet = (account: UnknownRecord): boolean =>
  getStringField(account, "walletClientType")?.toLowerCase() === "privy" ||
  getStringField(account, "connectorType")?.toLowerCase() === "embedded";

const isLinkedWallet = (account: UnknownRecord): boolean => {
  const type = getStringField(account, "type")?.toLowerCase();
  return type === "wallet" || type === "embedded_wallet" || Boolean(getAccountAddress(account));
};

/**
 * extractWalletFromPrivyUser - Selects the best Solana wallet address.
 *
 * WHAT it does:
 * Searches Privy linked accounts for an embedded Solana wallet first, then a
 * Solana wallet, then the first wallet-like account.
 *
 * WHY it exists:
 * Trade and Portfolio must agree on wallet identity without relying on one
 * brittle linked account shape.
 *
 * HOW it connects to trading:
 * This address helps identify the wallet; the embedded signing wallet becomes
 * Jupiter `taker` and Supabase `wallet_address` after confirmation.
 */
const extractWalletFromPrivyUser = (user: unknown): string | null => {
  const linkedAccounts = getRecordValue(user, "linkedAccounts");

  if (!Array.isArray(linkedAccounts)) {
    return null;
  }

  const wallets = linkedAccounts.filter(
    (account): account is UnknownRecord =>
      Boolean(account) && typeof account === "object" && isLinkedWallet(account as UnknownRecord),
  );
  const preferredWallet =
    wallets.find((account) => isPrivyWallet(account) && includesSolana(account)) ??
    wallets.find(includesSolana) ??
    wallets.find(isPrivyWallet) ??
    wallets[0];

  return preferredWallet ? getAccountAddress(preferredWallet) : null;
};

const getEmbeddedSolanaWallets = (
  solanaWallet: SolanaWalletHookState,
): MoonTradrEmbeddedSolanaWallet[] => {
  const wallets = "wallets" in solanaWallet ? solanaWallet.wallets : undefined;

  if (!Array.isArray(wallets)) {
    return [];
  }

  return wallets.filter(
    (wallet) =>
      Boolean(wallet?.address) &&
      Boolean(wallet?.publicKey) &&
      typeof wallet?.walletIndex === "number" &&
      typeof wallet?.getProvider === "function",
  ) as unknown as MoonTradrEmbeddedSolanaWallet[];
};

const getEmbeddedWalletAddress = (
  solanaWallet: SolanaWalletHookState,
): string | null => getEmbeddedSolanaWallets(solanaWallet)[0]?.address ?? null;

const getSigningWallet = (
  solanaWallet: SolanaWalletHookState,
  walletAddress: string | null,
): MoonTradrEmbeddedSolanaWallet | null => {
  const wallets = getEmbeddedSolanaWallets(solanaWallet);

  if (wallets.length === 0) {
    return null;
  }

  if (walletAddress) {
    return wallets.find((wallet) => wallet.address === walletAddress) ?? null;
  }

  return wallets[0] ?? null;
};

/**
 * parseSolToLamports - Converts human SOL input into integer lamports.
 *
 * WHAT it does:
 * Accepts a decimal SOL string with at most 9 fractional digits.
 *
 * WHY it exists:
 * Solana transactions require integer lamports; floating point math must not
 * silently round a user's input.
 *
 * HOW it connects to trading:
 * The parsed lamports become the Jupiter order amount.
 */
const parseSolToLamports = (amountText: string): number | null => {
  const normalizedAmount = amountText.trim();

  if (!SOL_AMOUNT_PATTERN.test(normalizedAmount)) {
    return null;
  }

  const [wholeSolText, fractionalSolText = ""] = normalizedAmount.split(".");
  const wholeSol = Number(wholeSolText);
  const fractionalLamports = Number(fractionalSolText.padEnd(9, "0"));

  if (!Number.isFinite(wholeSol) || !Number.isFinite(fractionalLamports)) {
    return null;
  }

  const lamports = wholeSol * LAMPORTS_PER_SOL + fractionalLamports;

  if (!Number.isSafeInteger(lamports) || lamports <= 0) {
    return null;
  }

  return lamports;
};

const deserializeTransaction = (transactionBase64: string): VersionedTransaction =>
  VersionedTransaction.deserialize(Buffer.from(transactionBase64, "base64"));

const serializeTransactionBase64 = (
  transaction: Transaction | VersionedTransaction,
): string => Buffer.from(transaction.serialize()).toString("base64");

const isSignatureRejected = (error: unknown): boolean => {
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === "string"
        ? error.toLowerCase()
        : "";

  return (
    message.includes("reject") ||
    message.includes("denied") ||
    message.includes("cancel")
  );
};

const toTradeError = (
  error: unknown,
  fallbackCode: TradeErrorCode,
  fallbackMessage: string,
): TradeError => {
  if (isTradeError(error)) {
    return error;
  }

  if (fallbackCode === "jupiter_unavailable" || fallbackCode === "quote_unavailable") {
    return normalizeJupiterError(error);
  }

  if (error instanceof Error && error.message.trim()) {
    return createTradeError(fallbackCode, fallbackMessage);
  }

  return createTradeError(fallbackCode, fallbackMessage);
};

/**
 * useSwap - Coordinates no-money-safe Jupiter swap attempts.
 *
 * WHAT it does:
 * Validates wallet/network/amount, requests a Jupiter order, signs with Privy
 * only when a real transaction exists, submits the signed transaction, waits
 * for finality, and logs Supabase activity only after confirmation.
 *
 * WHY it exists:
 * UI components must not own trading business logic or accidentally mark a
 * trade successful before the chain confirms it.
 *
 * HOW it connects to trading:
 * TradeModal calls fetchQuote and executeSwap while rendering this hook's
 * status, quote, result, error, and warning state.
 */
export const useSwap = (token: Token): UseSwapState => {
  const { user } = usePrivy();
  const solanaWallet = useEmbeddedSolanaWallet();
  const linkedWalletAddress = extractWalletFromPrivyUser(user);
  const embeddedWalletAddress = getEmbeddedWalletAddress(solanaWallet);
  const walletAddress = linkedWalletAddress ?? embeddedWalletAddress;
  const network = getSolanaNetwork();
  const [status, setStatus] = useState<TradeStatus>("idle");
  const [quote, setQuote] = useState<TradeQuote | null>(null);
  const [result, setResult] = useState<SwapResult | null>(null);
  const [error, setError] = useState<TradeError | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const reset = useCallback(() => {
    setStatus("idle");
    setQuote(null);
    setResult(null);
    setError(null);
    setWarning(null);
  }, []);

  const validateQuoteRequest = useCallback(
    (amountText: string): TradeQuoteRequest | TradeError => {
      setStatus("validating_wallet");

      if (!walletAddress) {
        return createTradeError(
          "wallet_missing",
          "Privy Solana wallet missing.",
        );
      }

      const signingWallet = getSigningWallet(solanaWallet, embeddedWalletAddress);

      if (!signingWallet) {
        return createTradeError(
          "wallet_missing",
          "Privy Solana wallet is not ready to sign.",
        );
      }

      if (!token.address.trim()) {
        return createTradeError(
          "quote_unavailable",
          "Token mint missing.",
          false,
        );
      }

      const inputAmountLamports = parseSolToLamports(amountText);

      if (!inputAmountLamports) {
        return createTradeError(
          "invalid_amount",
          "Enter a SOL amount greater than 0 with up to 9 decimals.",
        );
      }

      return {
        side: "buy",
        walletAddress: signingWallet.address,
        inputMint: WRAPPED_SOL_MINT,
        outputMint: token.address.trim(),
        inputAmountLamports,
        slippageBps: DEFAULT_SLIPPAGE_BPS,
        outputTokenSymbol: token.symbol,
        outputTokenLogoURI: token.logoURI,
        outputTokenDecimals: null,
      };
    },
    [
      embeddedWalletAddress,
      solanaWallet,
      token.address,
      token.logoURI,
      token.symbol,
      walletAddress,
    ],
  );

  const fetchQuote = useCallback(
    async (amountText: string): Promise<void> => {
      setError(null);
      setWarning(null);
      setResult(null);

      const request = validateQuoteRequest(amountText);

      if ("code" in request) {
        setQuote(null);
        setError(request);
        setStatus("error");
        return;
      }

      setStatus("fetching_quote");

      try {
        const nextQuote = await getSwapOrder(request);
        setQuote(nextQuote);
        setStatus("quote_ready");
      } catch (caughtError: unknown) {
        setQuote(null);
        setError(toTradeError(caughtError, "quote_unavailable", "Quote unavailable."));
        setStatus("error");
      }
    },
    [validateQuoteRequest],
  );

  const executeSwap = useCallback(async (): Promise<void> => {
    if (!quote) {
      setError(
        createTradeError(
          "quote_unavailable",
          "Get a quote before confirming the trade.",
        ),
      );
      setStatus("error");
      return;
    }

    const unsignedTransactionBase64 =
      quote.builtTransaction.unsignedTransactionBase64.trim();
    const requestId = quote.builtTransaction.requestId?.trim() ?? "";

    if (!unsignedTransactionBase64) {
      setError(
        createTradeError(
          "transaction_build_failed",
          "Jupiter could not build a trade transaction for this wallet/token.",
        ),
      );
      setStatus("error");
      return;
    }

    if (!requestId) {
      setError(
        createTradeError(
          "transaction_build_failed",
          "Jupiter could not build an executable trade order for this wallet/token.",
        ),
      );
      setStatus("error");
      return;
    }

    const signingWallet = getSigningWallet(
      solanaWallet,
      quote.request.walletAddress,
    );

    if (!walletAddress || !signingWallet) {
      setError(
        createTradeError(
          "wallet_missing",
          "Privy Solana wallet is not ready to sign.",
        ),
      );
      setStatus("error");
      return;
    }

    setError(null);
    setWarning(null);
    setResult(null);

    let failureContext: {
      code: TradeErrorCode;
      message: string;
    } = {
      code: "unknown",
      message: "Could not complete trade.",
    };

    try {
      setStatus("awaiting_signature");
      failureContext = {
        code: "signature_rejected",
        message: "Privy wallet could not sign the transaction.",
      };

      let signedTransactionBase64: string;

      try {
        const provider = await signingWallet.getProvider();
        const transaction = deserializeTransaction(unsignedTransactionBase64);
        const { signedTransaction } = await provider.request({
          method: "signTransaction",
          params: {
            transaction,
          },
        });
        signedTransactionBase64 = serializeTransactionBase64(signedTransaction);
      } catch (caughtSignatureError: unknown) {
        throw createTradeError(
          isSignatureRejected(caughtSignatureError)
            ? "signature_rejected"
            : "signature_rejected",
          isSignatureRejected(caughtSignatureError)
            ? "Signature rejected."
            : "Privy wallet could not sign the transaction.",
        );
      }

      setStatus("broadcasting");
      failureContext = {
        code: "broadcast_failed",
        message: "Could not submit the signed transaction.",
      };

      const signature = await executeSignedOrder({
        signedTransactionBase64,
        requestId,
        lastValidBlockHeight: quote.builtTransaction.lastValidBlockHeight,
      });

      setStatus("confirming");
      failureContext = {
        code: "confirmation_failed",
        message: "Transaction confirmation failed.",
      };
      await waitForFinalizedSignature(signature);

      let activityLogged = true;
      let activityWarning: string | null = null;

      try {
        await insertActivity({
          walletAddress: quote.request.walletAddress,
          type: "buy",
          tokenAddress: quote.request.outputMint,
          tokenSymbol: quote.outputTokenSymbol,
          tokenLogoURI: quote.request.outputTokenLogoURI ?? null,
          amount: quote.outputAmount ?? quote.inputAmountSol,
          priceUsd: null,
          valueUsd: null,
          txSignature: signature,
        });
      } catch {
        activityLogged = false;
        activityWarning = "Trade confirmed, but activity logging failed.";
      }

      setResult({
        signature,
        explorerUrl: getExplorerUrl(signature),
        inputAmountSol: quote.inputAmountSol,
        outputAmount: quote.outputAmount,
        outputTokenSymbol: quote.outputTokenSymbol,
        activityLogged,
      });
      setWarning(activityWarning);
      setStatus("success");
    } catch (caughtError: unknown) {
      const nextError = isTradeError(caughtError)
        ? caughtError
        : toTradeError(caughtError, failureContext.code, failureContext.message);
      setError(nextError);
      setStatus("error");
    }
  }, [quote, solanaWallet, walletAddress]);

  return {
    status,
    quote,
    result,
    error,
    warning,
    walletAddress,
    network,
    fetchQuote,
    executeSwap,
    reset,
  };
};

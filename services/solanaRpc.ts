/**
 * solanaRpc.ts - Solana RPC boundary for MoonTradr trading.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This service only talks to Solana RPC. It does not call Jupiter, Privy,
 * Supabase, or React state.
 *
 * OOP: Encapsulation
 * Network env parsing, Buffer polyfill, Connection setup, transaction
 * broadcasting, and confirmation polling stay behind a small service API.
 */

import { Commitment, Connection } from "@solana/web3.js";
import { Buffer } from "buffer";

type GlobalWithBuffer = typeof globalThis & { Buffer?: typeof Buffer };
type SolanaNetwork = "devnet" | "mainnet";

const DEFAULT_SOLANA_NETWORK = "devnet";
const DEFAULT_DEVNET_RPC_URL = "https://api.devnet.solana.com";
const SOLANA_NETWORK_ENV =
  process.env.EXPO_PUBLIC_SOLANA_NETWORK?.trim() || DEFAULT_SOLANA_NETWORK;
const ALCHEMY_RPC_URL = process.env.EXPO_PUBLIC_ALCHEMY_RPC_URL?.trim() ?? "";
const FINALITY_COMMITMENT: Commitment = "finalized";
const SEND_COMMITMENT: Commitment = "confirmed";
const FINALITY_POLL_ATTEMPTS = 36;
const FINALITY_POLL_INTERVAL_MS = 2500;

let rpcConnection: Connection | null = null;

const globalWithBuffer = globalThis as GlobalWithBuffer;

if (!globalWithBuffer.Buffer) {
  globalWithBuffer.Buffer = Buffer;
}

/**
 * getSolanaNetwork - Reads the configured Solana network.
 *
 * WHAT it does:
 * Converts EXPO_PUBLIC_SOLANA_NETWORK into MoonTradr's supported network union.
 *
 * WHY it exists:
 * Block 5 must enforce devnet first instead of silently switching clusters.
 *
 * HOW it connects to trading:
 * useSwap checks this before requesting a Jupiter order or signing anything.
 */
export const getSolanaNetwork = (): SolanaNetwork => {
  const normalizedNetwork = SOLANA_NETWORK_ENV.toLowerCase();

  if (normalizedNetwork === "mainnet" || normalizedNetwork === "mainnet-beta") {
    return "mainnet";
  }

  if (normalizedNetwork === "devnet") {
    return "devnet";
  }

  throw new Error(
    `[SolanaRpcService] Unsupported EXPO_PUBLIC_SOLANA_NETWORK "${SOLANA_NETWORK_ENV}". Use devnet for Block 5.`,
  );
};

export const getSolanaNetworkDisplayLabel = (): "DEVNET" | "MAINNET" => {
  const normalizedNetwork = SOLANA_NETWORK_ENV.toLowerCase();

  if (normalizedNetwork === "mainnet" || normalizedNetwork === "mainnet-beta") {
    return "MAINNET";
  }

  return "DEVNET";
};

/**
 * getExplorerUrl - Builds a Solana Explorer transaction URL.
 *
 * WHAT it does:
 * Adds the devnet cluster query when the configured network is devnet.
 *
 * WHY it exists:
 * UI should not duplicate explorer URL rules or guess cluster params.
 *
 * HOW it connects to trading:
 * TradeModal opens this URL only after a real confirmed signature exists.
 */
export const getExplorerUrl = (signature: string): string => {
  const clusterQuery = getSolanaNetwork() === "devnet" ? "?cluster=devnet" : "";
  return `https://explorer.solana.com/tx/${encodeURIComponent(signature)}${clusterQuery}`;
};

/**
 * getRpcUrl - Chooses the safe RPC URL for the configured network.
 *
 * WHAT it does:
 * Uses the configured Alchemy/current RPC URL or a public devnet fallback.
 *
 * WHY it exists:
 * Devnet can tolerate public fallback during local development. Mainnet must not
 * silently fall back to a public RPC because that would hide production config
 * mistakes.
 *
 * HOW it connects to trading:
 * Broadcast and finality checks use this URL after Privy signs a transaction.
 */
const getRpcUrl = (): string => {
  const network = getSolanaNetwork();

  if (ALCHEMY_RPC_URL) {
    return ALCHEMY_RPC_URL;
  }

  if (network === "devnet") {
    /**
     * Visible devnet-only fallback warning:
     * This is acceptable for Block 5 testing because no real money is used.
     * Do not mirror this fallback for mainnet.
     */
    return DEFAULT_DEVNET_RPC_URL;
  }

  throw new Error(
    "[SolanaRpcService] EXPO_PUBLIC_ALCHEMY_RPC_URL is required for mainnet RPC.",
  );
};

/**
 * getRpcConnection - Returns the Solana RPC connection.
 *
 * WHAT it does:
 * Lazily creates one Connection instance with confirmed commitment.
 *
 * WHY it exists:
 * Keeping connection setup centralized prevents hooks from duplicating env and
 * network rules.
 *
 * HOW it connects to trading:
 * Privy sign-and-send and manual broadcast paths share this same connection.
 */
export const getRpcConnection = (): Connection => {
  if (!rpcConnection) {
    rpcConnection = new Connection(getRpcUrl(), SEND_COMMITMENT);
  }

  return rpcConnection;
};

/**
 * broadcastSignedTransaction - Submits a signed transaction to Solana RPC.
 *
 * WHAT it does:
 * Decodes a base64 signed transaction and sends raw bytes to the configured RPC.
 *
 * WHY it exists:
 * `sendRawTransaction` only means the cluster accepted the packet; confirmation
 * is handled separately by waitForFinalizedSignature.
 *
 * HOW it connects to trading:
 * useSwap calls this after Privy returns signed transaction bytes.
 */
export const broadcastSignedTransaction = async (
  signedTransactionBase64: string,
): Promise<string> => {
  const transactionBytes = Buffer.from(signedTransactionBase64, "base64");

  return getRpcConnection().sendRawTransaction(transactionBytes, {
    skipPreflight: false,
    preflightCommitment: SEND_COMMITMENT,
  });
};

const wait = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/**
 * waitForFinalizedSignature - Waits for real Solana finality.
 *
 * WHAT it does:
 * Polls getSignatureStatuses until the signature is finalized or fails.
 *
 * WHY it exists:
 * Activity rows must only be inserted after confirmed on-chain success, not
 * after a best-effort RPC submit.
 *
 * HOW it connects to trading:
 * useSwap calls this before writing a Supabase `user_activities` row.
 */
export const waitForFinalizedSignature = async (
  signature: string,
): Promise<void> => {
  for (let attempt = 0; attempt < FINALITY_POLL_ATTEMPTS; attempt += 1) {
    const statusResponse = await getRpcConnection().getSignatureStatuses(
      [signature],
      {
        searchTransactionHistory: true,
      },
    );
    const status = statusResponse.value[0];

    if (status?.err) {
      throw new Error("[SolanaRpcService] Transaction failed on-chain.");
    }

    if (status?.confirmationStatus === FINALITY_COMMITMENT) {
      return;
    }

    await wait(FINALITY_POLL_INTERVAL_MS);
  }

  throw new Error("[SolanaRpcService] Transaction confirmation timed out.");
};
